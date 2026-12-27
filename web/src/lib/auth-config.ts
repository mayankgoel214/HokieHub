import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { emailOTP, jwt } from "better-auth/plugins";
import type { Pool } from "pg";
import { isVtEmail } from "./vt-email.ts";

const VT_ONLY = "HokieHub is only for Virginia Tech students. Use your @vt.edu email.";

/**
 * The only sign-in endpoints that exist here. Better Auth ships many more (passwords, email change,
 * account linking); anything not on this list is refused, so an upgrade cannot quietly add a way in.
 */
const OPEN_PATHS = new Set([
  "/email-otp/send-verification-otp",
  "/sign-in/email-otp",
  "/get-session",
  "/sign-out",
  "/token",
  "/jwks",
]);

export type AuthSettings = {
  pool: Pool;
  secret: string;
  baseURL: string;
  sendCode: (email: string, code: string) => Promise<void>;
};

/**
 * Sign-in for HokieHub: a 6 digit code to a @vt.edu inbox, accounts kept in our own Postgres.
 *
 * The API accepts a token only with the same claims it always required (VtMemberTokenValidator):
 * a @vt.edu email, `amr` naming a method that proves the inbox, and `hh_email_confirmed`. `amr` is
 * always "otp" because the emailed code is the only way to sign in (OPEN_PATHS).
 */
export function createAuth({ pool, secret, baseURL, sendCode }: AuthSettings) {
  return betterAuth({
    appName: "HokieHub",
    database: pool,
    secret,
    baseURL,
    advanced: { database: { generateId: "uuid" } }, // members.id in the API is this id
    session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
    // In the database, because serverless instances do not share memory.
    rateLimit: { enabled: true, storage: "database" },
    telemetry: { enabled: false },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (!OPEN_PATHS.has(ctx.path)) throw new APIError("NOT_FOUND");
        if (ctx.path !== "/email-otp/send-verification-otp" && ctx.path !== "/sign-in/email-otp") return;
        if (!isVtEmail(String(ctx.body?.email ?? ""))) throw new APIError("FORBIDDEN", { message: VT_ONLY });
        if (ctx.path === "/email-otp/send-verification-otp" && ctx.body?.type !== "sign-in") {
          throw new APIError("BAD_REQUEST");
        }
      }),
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            if (!isVtEmail(user.email)) throw new APIError("FORBIDDEN", { message: VT_ONLY });
          },
        },
      },
    },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: 600,
        allowedAttempts: 3,
        storeOTP: "hashed",
        rateLimit: { window: 60, max: 5 },
        sendVerificationOTP: ({ email, otp }) => sendCode(email, otp),
      }),
      jwt({
        jwks: { keyPairConfig: { alg: "ES256" } },
        jwt: {
          issuer: baseURL,
          audience: "authenticated",
          expirationTime: "1h",
          definePayload: ({ user }) => ({
            email: user.email,
            is_anonymous: false,
            amr: [{ method: "otp" }],
            hh_email_confirmed: user.emailVerified && isVtEmail(user.email),
          }),
        },
      }),
      nextCookies(), // must be last
    ],
  });
}
