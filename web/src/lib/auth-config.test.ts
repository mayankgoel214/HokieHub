import { createLocalJWKSet, decodeProtectedHeader, jwtVerify } from "jose";
import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { getMigrations } from "better-auth/db/migration";
import { createAuth } from "./auth-config";

// Needs a throwaway Postgres: AUTH_TEST_DATABASE_URL=postgresql://... pnpm test. It drops tables.
const url = process.env.AUTH_TEST_DATABASE_URL;
const BASE = "http://localhost:3200";

describe.skipIf(!url)("sign-in", () => {
  const pool = new Pool({ connectionString: url });
  const codes = new Map<string, string>();
  const auth = createAuth({
    pool,
    secret: "test-secret-that-is-at-least-32-characters",
    baseURL: BASE,
    sendCode: async (email, code) => void codes.set(email, code),
  });
  let ip = 0;

  const call = (path: string, body?: unknown, cookie?: string) =>
    auth.handler(
      new Request(`${BASE}/api/auth${path}`, {
        method: body === undefined ? "GET" : "POST",
        headers: {
          origin: BASE,
          "content-type": "application/json",
          "x-forwarded-for": `10.0.0.${ip}`,
          ...(cookie ? { cookie } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    );
  const send = (email: string) => call("/email-otp/send-verification-otp", { email, type: "sign-in" });
  const signIn = async (email: string) => {
    expect((await send(email)).status).toBe(200);
    const res = await call("/sign-in/email-otp", { email, otp: codes.get(email.toLowerCase()) });
    expect(res.status).toBe(200);
    return res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  };
  const users = async () => Number((await pool.query('select count(*) from "user"')).rows[0].count);

  beforeAll(async () => {
    await pool.query('drop table if exists "session", "account", "verification", "jwks", "rateLimit", "user" cascade');
    await (await getMigrations(auth.options)).runMigrations();
  });
  beforeEach(() => void ip++);
  afterAll(() => pool.end());

  it("signs a student in and issues exactly the token the API requires", async () => {
    const cookie = await signIn("hokie@vt.edu");
    const { token } = await (await call("/token", undefined, cookie)).json();
    const jwks = await (await call("/jwks")).json();
    expect(decodeProtectedHeader(token).alg).toBe("ES256");
    const { payload } = await jwtVerify(token, createLocalJWKSet(jwks), { issuer: BASE, audience: "authenticated" });
    expect(payload).toMatchObject({
      email: "hokie@vt.edu",
      is_anonymous: false,
      hh_email_confirmed: true,
      amr: [{ method: "otp" }],
    });
    expect(payload.sub).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-/);
    expect(JSON.stringify(jwks)).not.toContain('"d"');
  });

  it.each(["x@gmail.com", "x@cs.vt.edu", "x@vt.edu.evil.com"])("sends no code and makes no account for %s", async (email) => {
    const before = await users();
    expect((await send(email)).status).toBe(403);
    expect((await call("/sign-in/email-otp", { email, otp: "123456" })).status).toBe(403);
    expect(codes.has(email)).toBe(false);
    expect(await users()).toBe(before);
  });

  it("refuses a wrong code, and the right one after three wrong tries", async () => {
    await send("guess@vt.edu");
    const right = codes.get("guess@vt.edu")!;
    const wrong = right === "000000" ? "111111" : "000000";
    for (let i = 0; i < 3; i++) expect((await call("/sign-in/email-otp", { email: "guess@vt.edu", otp: wrong })).ok).toBe(false);
    expect((await call("/sign-in/email-otp", { email: "guess@vt.edu", otp: right })).ok).toBe(false);
  });

  it("a code works once, and is not stored readable", async () => {
    await send("once@vt.edu");
    const otp = codes.get("once@vt.edu")!;
    const stored = await pool.query("select value from verification");
    expect(stored.rows.length).toBeGreaterThan(0);
    expect(stored.rows.some((r) => r.value.includes(otp))).toBe(false);
    expect((await call("/sign-in/email-otp", { email: "once@vt.edu", otp })).ok).toBe(true);
    expect((await call("/sign-in/email-otp", { email: "once@vt.edu", otp })).ok).toBe(false);
  });

  it("keeps the same id for someone who already has an account", async () => {
    const id = "11111111-2222-4333-8444-555555555555";
    await pool.query(
      `insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") values ($1, '', 'moved@vt.edu', true, now(), now())`,
      [id],
    );
    const session = await (await call("/get-session", undefined, await signIn("moved@vt.edu"))).json();
    expect(session.user.id).toBe(id);
  });

  it("gives no token without a session, or after signing out", async () => {
    expect((await call("/token")).status).toBe(401);
    const cookie = await signIn("bye@vt.edu");
    expect((await call("/sign-out", {}, cookie)).ok).toBe(true);
    expect((await call("/token", undefined, cookie)).status).toBe(401);
  });

  it.each(["/sign-up/email", "/sign-in/email", "/change-email", "/update-user", "/email-otp/verify-email", "/email-otp/reset-password"])(
    "keeps %s closed",
    async (path) => {
      const res = await call(path, { email: "a@vt.edu", password: "longenough1", name: "a", otp: "123456", newEmail: "b@gmail.com" });
      expect(res.status).toBe(404);
    },
  );

  it("slows down someone asking for many codes", async () => {
    const statuses = [];
    for (let i = 0; i < 7; i++) statuses.push((await send("many@vt.edu")).status);
    expect(statuses).toContain(429);
  });
});
