export const PROFILE_SELF_SERVICE_FIELDS = [
  "first_name",
  "last_name",
  "phone",
  "avatar_url",
  "bio",
  "location",
] as const;
export type ProfileSelfServiceField = (typeof PROFILE_SELF_SERVICE_FIELDS)[number];

export function sanitizeProfileSelfServiceUpdate(input: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const key of PROFILE_SELF_SERVICE_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(input, key)) {
      const value = input[key];
      if (typeof value === "string") out[key] = value.trim();
    }
  }
  return out;
}

export function hasProtectedProfileFields(input: Record<string, unknown>) {
  return Object.keys(input).some(
    (key) => !PROFILE_SELF_SERVICE_FIELDS.includes(key as ProfileSelfServiceField),
  );
}
