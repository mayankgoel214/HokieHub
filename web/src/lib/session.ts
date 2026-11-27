import "server-only";

/**
 * The signed-in member's Supabase access token, read from the session cookie on the server.
 * Sign-in arrives with Plan 2 (it needs the Supabase project), so for now there is never a
 * token and the API answers 401, which the post flow turns into "sign in to post".
 */
export async function accessToken(): Promise<string | null> {
  return null;
}
