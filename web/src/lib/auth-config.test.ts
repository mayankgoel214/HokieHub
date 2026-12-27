import { createLocalJWKSet, decodeProtectedHeader, jwtVerify } from "jose";
import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { getMigrations } from "better-auth/db/migration";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { createAuth } from "./auth-config";
import { BOT_CHECK_ACTION } from "./bot-check";
import { CODES_PER_HOUR } from "./code-limit";

// Needs a throwaway Postgres: AUTH_TEST_DATABASE_URL=postgresql://... pnpm test. It drops tables.
const url = process.env.AUTH_TEST_DATABASE_URL;
const BASE = "http://localhost:3200";

describe.skipIf(!url)("sign-in", () => {
  const pool = new Pool({ connectionString: url });
  const codes = new Map<string, string>();
  const settings = {
    pool,
    secret: "test-secret-that-is-at-least-32-characters",
    baseURL: BASE,
    sendCode: async (email: string, code: string) => void codes.set(email, code),
  };
  const auth = createAuth(settings);
  let ip = 0;

  const request = (path: string, body?: unknown, extraHeaders: Record<string, string> = {}) =>
    new Request(`${BASE}/api/auth${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: { origin: BASE, "content-type": "application/json", "x-forwarded-for": `10.0.0.${ip}`, ...extraHeaders },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const call = (path: string, body?: unknown, cookie?: string) =>
    auth.handler(request(path, body, cookie ? { cookie } : {}));
  const send = (email: string) => call("/email-otp/send-verification-otp", { email, type: "sign-in" });
  const signIn = async (email: string) => {
    expect((await send(email)).status).toBe(200);
    const res = await call("/sign-in/email-otp", { email, otp: codes.get(email.toLowerCase()) });
    expect(res.status).toBe(200);
    return res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  };
  const users = async () => Number((await pool.query('select count(*) from "user"')).rows[0].count);

  beforeAll(async () => {
    await pool.query('drop table if exists "session", "account", "verification", "jwks", "rateLimit", "codeLimit", "user" cascade');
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

  it.each(["x@gmail.com", "x@cs.vt.edu", "x@vt.edu.evil.com", "x+second@vt.edu"])("sends no code and makes no account for %s", async (email) => {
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

  it("counts guesses across networks, even all at the same moment", async () => {
    await send("swarm@vt.edu");
    const right = codes.get("swarm@vt.edu")!;
    const wrong = Array.from({ length: 30 }, (_, i) => String(100000 + i)).filter((c) => c !== right);
    const guess = (otp: string) => {
      ip++;
      return call("/sign-in/email-otp", { email: "swarm@vt.edu", otp });
    };
    expect((await Promise.all(wrong.map(guess))).some((r) => r.ok)).toBe(false);
    for (const c of wrong.slice(0, 3)) await guess(c); // whatever the swarm left unspent
    expect((await guess(right)).ok).toBe(false);
  });

  it("slows down one network address entering many codes", async () => {
    const statuses = [];
    for (let i = 0; i < 22; i++) statuses.push((await call("/sign-in/email-otp", { email: `door${i}@vt.edu`, otp: "123456" })).status);
    expect(statuses[21]).toBe(429);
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

  it("slows down one network address asking for many codes", async () => {
    const statuses = [];
    for (let i = 0; i < 22; i++) statuses.push((await send(`crowd${i}@vt.edu`)).status);
    expect(statuses.slice(0, 20).every((s) => s === 200)).toBe(true);
    expect(statuses[21]).toBe(429);
  });

  it("sends one inbox at most 5 codes an hour, from any address, all at once", async () => {
    const forms = ["pid@vt.edu", "PID@vt.edu"];
    const all = await Promise.all(
      Array.from({ length: 12 }, (_, i) => {
        ip++;
        return send(forms[i % forms.length]);
      }),
    );
    expect(all.filter((r) => r.status === 200)).toHaveLength(CODES_PER_HOUR);
    const refused = all.filter((r) => r.status === 429);
    expect(refused).toHaveLength(12 - CODES_PER_HOUR);
    expect(await refused[0].json()).toMatchObject({ code: "CODE_LIMIT" });
    expect((await send("someone-else@vt.edu")).status).toBe(200);

    await pool.query(`update "codeLimit" set "startedAt" = "startedAt" - 3600000 where inbox = 'pid@vt.edu'`);
    ip++;
    expect((await send("pid@vt.edu")).status).toBe(200);
  });

  it("counts nothing for an email that is not VT", async () => {
    await send("x@gmail.com");
    expect((await pool.query(`select 1 from "codeLimit" where inbox = 'x@gmail.com'`)).rowCount).toBe(0);
  });

  it("says so when the email could not be sent", async () => {
    const broken = createAuth({ ...settings, sendCode: () => Promise.reject(new Error("refused")) });
    const res = await broken.handler(request("/email-otp/send-verification-otp", { email: "nomail@vt.edu", type: "sign-in" }));
    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({ code: "NOT_SENT" });
  });

  describe("with the bot check on", () => {
    let answer: Record<string, unknown> = {};
    const asked: Record<string, unknown>[] = [];
    // Stands in for Cloudflare's siteverify.
    const cloudflare = createServer((req, res) => {
      let body = "";
      req.on("data", (d) => (body += d));
      req.on("end", () => {
        asked.push(JSON.parse(body));
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify(answer));
      });
    });
    let checked: ReturnType<typeof createAuth>;
    const ask = (email: string, pass?: string) =>
      checked.handler(
        request("/email-otp/send-verification-otp", { email, type: "sign-in" }, pass ? { "x-captcha-response": pass } : {}),
      );
    const good = { success: true, hostname: "localhost", action: BOT_CHECK_ACTION };

    beforeAll(async () => {
      await new Promise<void>((done) => cloudflare.listen(0, "127.0.0.1", done));
      const siteVerifyURLOverride = `http://127.0.0.1:${(cloudflare.address() as AddressInfo).port}`;
      checked = createAuth({ ...settings, botCheck: { secretKey: "s3cret", siteVerifyURLOverride } });
    });
    afterAll(() => void cloudflare.close());

    it("sends a code only with a pass Cloudflare accepts for this page of this site", async () => {
      answer = good;
      expect((await ask("human@vt.edu", "pass-1")).status).toBe(200);
      expect(asked.at(-1)).toMatchObject({ secret: "s3cret", response: "pass-1" });
      expect(codes.has("human@vt.edu")).toBe(true);
    });

    it.each([
      ["no pass", good, undefined, 400],
      ["a refused pass", { success: false, "error-codes": ["timeout-or-duplicate"] }, "p", 403],
      ["a pass from another site", { ...good, hostname: "evil.example" }, "p", 403],
      ["a pass for another action", { ...good, action: "other" }, "p", 403],
    ])("refuses %s, and it uses up none of the student's codes", async (_name, cloudflareSays, pass, status) => {
      answer = cloudflareSays;
      expect((await ask("target@vt.edu", pass)).status).toBe(status);
      expect(codes.has("target@vt.edu")).toBe(false);
      expect((await pool.query(`select 1 from "codeLimit" where inbox = 'target@vt.edu'`)).rowCount).toBe(0);
    });

    it("does not ask for a pass to enter the code", async () => {
      answer = good;
      await ask("enter@vt.edu", "p");
      const res = await checked.handler(request("/sign-in/email-otp", { email: "enter@vt.edu", otp: codes.get("enter@vt.edu") }));
      expect(res.status).toBe(200);
    });
  });
});
