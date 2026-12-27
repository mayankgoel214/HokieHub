async function post(path: string, body: unknown, extraHeaders?: Record<string, string>): Promise<string | null> {
  try {
    const res = await fetch(`/api/auth${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...extraHeaders },
      body: JSON.stringify(body),
    });
    if (res.ok) return null;
    const data = (await res.json().catch(() => null)) as { code?: string; message?: string } | null;
    if (res.status === 429 && data?.code !== "CODE_LIMIT") return "Too many tries. Wait a minute, then try again.";
    if (data?.code === "VERIFICATION_FAILED" || data?.code === "MISSING_RESPONSE") {
      return "The bot check did not pass. Reload the page, then try again.";
    }
    return data?.message || "Something went wrong. Try again in a minute.";
  } catch {
    return "You seem to be offline. Check your connection and try again.";
  }
}

/** Each returns null when it worked, or a message for the student. */
export const requestCode = (email: string, botPass?: string) =>
  post("/email-otp/send-verification-otp", { email, type: "sign-in" }, botPass ? { "x-captcha-response": botPass } : undefined);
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
