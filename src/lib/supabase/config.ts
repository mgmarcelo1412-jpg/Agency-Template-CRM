export const isSupabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
);

export function usernameAuthEmail(username: string): string {
  return username.trim().toLowerCase() + "@staff.northlight.invalid";
}
