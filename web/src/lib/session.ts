import "server-only";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";

export type Member = { id: string; email: string };

/**
 * Who is signed in, from the session in our own database. Used to decide what to show, never to
 * authorise: the API re-checks every request.
 */
export async function currentMember(): Promise<Member | null> {
  const requestHeaders = await headers(); // first: it marks the page per request, never prerendered
  const session = await auth().api.getSession({ headers: requestHeaders });
  return session ? { id: session.user.id, email: session.user.email } : null;
}

/**
 * The signed-in member's access token, to forward to the API from the server. Null when nobody is
 * signed in, and the API then answers 401.
 */
export async function accessToken(): Promise<string | null> {
  const requestHeaders = await headers();
  if (!(await auth().api.getSession({ headers: requestHeaders }))) return null;
  return (await auth().api.getToken({ headers: requestHeaders })).token;
}
