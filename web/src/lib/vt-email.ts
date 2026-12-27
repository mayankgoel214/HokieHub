/** The same rule as the API: exactly local@vt.edu. No +tag, because one inbox is one member. */
export function isVtEmail(email: string): boolean {
  return /^[a-z0-9][a-z0-9._-]*@vt\.edu$/.test(email.trim().toLowerCase());
}

/**
 * Where to go after signing in: only a path on this same site. Parsed the way the browser will
 * parse it, because browsers drop tabs and newlines, so "/\t/evil.example" is really
 * "//evil.example" (security review, 28 Nov 2026). A string check alone let that through.
 */
export function safeNext(next: string | undefined | null, origin: string): string {
  if (!next || !next.startsWith("/")) return "/";
  try {
    const url = new URL(next, origin);
    if (url.origin !== new URL(origin).origin) return "/";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/";
  }
}
