# Onboarding Phase 2B

Phase 2B keeps the existing onboarding UI and demo flow while adding a secure
Supabase-backed production path.

## How the app selects a backend

`isSupabaseConfigured()` validates `NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_ANON_KEY`. The URL may be a full `https://` origin or a
bare project ref, which is normalized to `https://<project-ref>.supabase.co`.
Public keys must be publishable or legacy anon keys; service-role keys are
rejected client-side.

- Valid public config: onboarding, candidate offer pages, and login use Supabase.
- Missing or invalid: the app falls back to the original localStorage demo workspace.
- Server operations additionally require a valid `SUPABASE_SERVICE_ROLE_KEY`.
  `/api/health` reports non-secret config status.

The fallback is intentional. It keeps local UI work and demos available without
production credentials.

## Environment

Copy `.env.example` to `.env.local` and fill in real values locally:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=<project-ref-or-https-url>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<sb_publishable-or-legacy-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
NEXT_PUBLIC_APP_URL=http://localhost:3000
RESEND_API_KEY=<resend-api-key>
ONBOARDING_EMAIL_FROM=Orbit People <people@example.com>
NEXT_PUBLIC_ENABLE_DEMO_CREDENTIALS=false
```

Rules:

- Never expose `SUPABASE_SERVICE_ROLE_KEY` in client code or `NEXT_PUBLIC_*`.
- `NEXT_PUBLIC_APP_URL` must be the public origin used in offer links.
- Without `RESEND_API_KEY`, email is recorded as `preview` and no email is sent.
- `ONBOARDING_EMAIL_FROM` must be a verified Resend sender/domain.
- `NEXT_PUBLIC_ENABLE_DEMO_CREDENTIALS=true` prefills login credentials only in
  demo mode. Keep it `false` in production.

## Database setup

Apply both migrations in order:

```text
supabase/migrations/202611150001_onboarding.sql
supabase/migrations/202611150002_employee_id_sequence.sql
```

Use the Supabase SQL editor, or initialize and link the CLI first:

```powershell
supabase init
supabase link --project-ref <project-ref>
supabase db push
```

The migration creates:

- `departments`
- `profiles`
- `onboarding_records`
- `onboarding_offer_tokens`
- `onboarding_events`
- `email_logs`

It also enables RLS, creates the auth-user profile trigger, seeds the initial
departments, and adds the public `accept_onboarding_offer` and
`decline_onboarding_offer` RPCs.

The second migration creates `onboarding_employee_id_seq`, the
`next_onboarding_employee_id()` and `reserve_onboarding_employee_id()` RPCs, and
sets the `employee_id` default so concurrent creates cannot reuse IDs. Apply it
before the first live onboarding record is created.

Admins have read-only RLS access to onboarding records, tokens, events, and
email logs. All writes go through service-role server routes so status
transitions and token issuance cannot be bypassed by a browser client.

## First Admin

No production users or passwords are seeded. Create the first auth user
manually, then promote the profile created by `handle_new_user()`:

```sql
update public.profiles
set role = 'admin',
    designation = 'People Experience Lead',
    department = 'People'
where id = '<auth-user-id>';
```

`admin` is the highest-privilege role. Only profiles with `role = 'admin'` can
access onboarding APIs or `/admin/onboarding` pages. Unauthenticated page
requests redirect to `/login`; non-admin users redirect to
`/workspace?error=admin_required`. Demo mode skips these guards because it has
no real accounts.

## Supabase Auth

Set the project Site URL and redirect URLs:

```text
http://localhost:3000/auth/callback
http://localhost:3000/auth/callback?next=/auth/set-password
http://localhost:3000/auth/set-password
https://your-domain.example/auth/callback
https://your-domain.example/auth/callback?next=/auth/set-password
https://your-domain.example/auth/set-password
```

The app includes:

- Email/password login through `signInWithPassword`.
- Password reset emails through `resetPasswordForEmail`.
- Google OAuth when the provider is enabled in Supabase.
- `/auth/callback` support for PKCE `code` and `token_hash` links.
- `/auth/set-password` for invited users.

For reliable invite and recovery links, update the Supabase email templates to
use `token_hash`:

```html
<a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=invite&next=/auth/set-password">
  Accept your invitation
</a>
```

Use `type=recovery` for password recovery and `type=email` for signup
confirmation. Keep the default PKCE `code` flow as a fallback.

For Google OAuth, enable the Google provider in Supabase Auth and add the
Supabase callback URL to the Google console.

## Offer token security

- Tokens are generated with `randomBytes(32).toString("base64url")`.
- Only the SHA-256 hash is stored in `onboarding_offer_tokens`.
- Tokens expire after 7 days.
- Generating a new link revokes all unused active tokens for that record.
- Accept/decline actions use security-definer RPCs and validate the hash,
  expiry, revocation, and used state.
- Live onboarding records never expose a raw token through the list API.
- The public token endpoint returns a `PublicOfferEmployee` DTO with only
  candidate-visible fields; private emails, employee IDs, manager IDs, and
  account state stay server-side.
- The admin UI requests a fresh link only when copying it. Opening a live
  preview uses the admin-only `/admin/onboarding/[id]/preview` route and does
  not revoke the candidate's emailed link.

## Invite redirects

Invite redirection is validated on the server with `resolveInviteRedirect()`.
Only same-origin `/auth/set-password` and
`/auth/callback?next=/auth/set-password` are accepted. External origins,
non-HTTP(S) schemes, credentials, hashes, extra callback parameters, and other
paths return HTTP 400.

## Email behavior

Email delivery is tracked in `email_logs` with `sent`, `failed`, or `preview`.

- Offer and welcome state changes are not rolled back when delivery fails.
- The UI shows a warning and keeps the secure link available for manual sharing.
- Invite emails are sent by Supabase Auth; success and failure are logged.
- Offer and welcome templates resolve the reporting manager from the live
  `profiles` row when a `manager_id` exists, falling back to the stored
  `manager_name`.
- Server logs are structured JSON with sensitive values redacted. Audit metadata
  excludes tokens, passwords, emails, phone numbers, and recipients.
- Resend provider message IDs are stored in `email_logs.provider_message_id`.

## Status transitions

Server-side transitions are enforced in `updateOnboardingStatus`:

```text
OFFER_DECLINED -> DRAFT
WELCOME_SENT -> PROFILE_SETUP
ACCOUNT_PENDING -> PROFILE_SETUP
PROFILE_SETUP -> DIGITAL_ID_READY
DIGITAL_ID_READY -> ACTIVE
```

Offer sending, acceptance, decline, and welcome sending are handled by their
dedicated server operations rather than generic status updates.

## API routes

Admin-only:

- `GET /api/onboarding`
- `POST /api/onboarding`
- `PATCH /api/onboarding/[id]`
- `POST /api/onboarding/[id]/offer`
- `POST /api/onboarding/[id]/offer-link`
- `POST /api/onboarding/[id]/welcome`
- `POST /api/onboarding/[id]/status`
- `POST /api/onboarding/[id]/invite`
- `GET /api/onboarding/options`

Public, token-scoped:

- `GET /api/onboarding/offer/[token]`
- `POST /api/onboarding/offer/[token]/accept`
- `POST /api/onboarding/offer/[token]/decline`

Public, non-secret status:

- `GET /api/health`

## Verification

Run:

```powershell
npm run lint
npm run typecheck
npm run build
```

Manual smoke test with Supabase configured:

1. Sign in as an admin.
2. Create a draft and confirm autosave creates one record.
3. Send an offer and verify `OFFER_SENT`, token hash, and email log.
4. Open the candidate link in a private window and accept the offer.
5. Send the welcome email.
6. Invite the candidate account and complete `/auth/set-password`.
7. Move the candidate through profile setup to active.
8. Confirm a revoked or expired link returns an unavailable state.
9. Confirm `/admin/onboarding` redirects anonymous and non-admin users.
10. Confirm `/api/health` reports config status without exposing secrets.
11. Create two records quickly and confirm `employee_id` values do not collide.

Also verify the unconfigured app still runs in demo mode and that demo
credentials are not prefilled unless `NEXT_PUBLIC_ENABLE_DEMO_CREDENTIALS=true`.

## PDF next steps

PDF generation is intentionally deferred. The next phase should:

1. Keep offer letter content in `onboarding_records.offer_letter_content`.
2. Render a print-safe letter template from `OnboardingOffer`.
3. Generate the PDF server-side after the offer is finalized.
4. Store the file in a private Supabase Storage bucket.
5. Record the generated file path and checksum on `onboarding_records`.
6. Use short-lived signed URLs for admin download and candidate access.
