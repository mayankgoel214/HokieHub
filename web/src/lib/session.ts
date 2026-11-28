import "server-only";
import { supabaseServer } from "@/lib/supabase/server";

export type Member = { id: string; email: string };

/**
 * Who is signed in, from a token whose signature Supabase's client has checked against the
 * project's public keys (getClaims). Used to decide what to show, never to authorise: the API
 * re-checks every request.
 */
export async function currentMember(): Promise<Member | null> {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub || typeof claims.email !== "string") return null;
  return { id: claims.sub, email: claims.email };
}

/**
 * The signed-in member's access token, to forward to the API from the server. It never reaches
 * browser code. Null when nobody is signed in, and the API then answers 401.
 */
export async function accessToken(): Promise<string | null> {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}
