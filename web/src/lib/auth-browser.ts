async function post(path: string, body: unknown): Promise<string | null> {
  try {
    const res = await fetch(`/api/auth${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) return null;
    if (res.status === 429) return "Too many tries. Wait a minute, then try again.";
    const data = (await res.json().catch(() => null)) as { message?: string } | null;
    return data?.message || "Something went wrong. Try again in a minute.";
  } catch {
    return "You seem to be offline. Check your connection and try again.";
  }
}

/** Each returns null when it worked, or a message for the student. */
export const requestCode = (email: string) => post("/email-otp/send-verification-otp", { email, type: "sign-in" });
export const signInWithCode = (email: string, otp: string) => post("/sign-in/email-otp", { email, otp });

/** A fresh API token for the chat socket, null when signed out. Throws when the server is unreachable. */
export async function chatToken(): Promise<{ token: string; expiresAt: number } | null> {
  const res = await fetch("/api/auth/token", { cache: "no-store" });
  if (res.status === 401) return null;
  if (!res.ok) throw new Error(`token ${res.status}`);
  const { token } = (await res.json()) as { token: string };
  const claims = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))) as { exp: number };
  return { token, expiresAt: claims.exp * 1000 };
}
