const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
const rawKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";

function normalizeSupabaseUrl(value: string) {
  if (!value || /\s/.test(value)) return "";

  if (/^[a-z0-9]{20,}$/i.test(value)) {
    return `https://${value}.supabase.co`;
  }

  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol)) return "";
    return url.origin;
  } catch {
    return "";
  }
}

function isValidPublicKey(value: string) {
  if (!value || /\s/.test(value) || value.startsWith("sb_secret_")) return false;
  return (
    value.startsWith("sb_publishable_") ||
    /^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(value) ||
    value.length >= 40
  );
}

export const supabaseConfig = {
  url: normalizeSupabaseUrl(rawUrl),
  anonKey: isValidPublicKey(rawKey) ? rawKey : "",
} as const;

export function isSupabaseConfigured() {
  return Boolean(supabaseConfig.url && supabaseConfig.anonKey);
}

export function getSupabaseConfig() {
  if (!isSupabaseConfigured()) {
    throw new Error(
      "Supabase public configuration is missing or invalid. Add a valid NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    );
  }

  return supabaseConfig;
}
