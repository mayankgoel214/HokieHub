import "server-only";
import { Pool } from "pg";
import { createAuth } from "./auth-config";
import { sendCode, sendsRealEmail } from "./send-code";

function need(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set (web/env.neon.example)`);
  return value;
}

function openPool() {
  const pool = new Pool({ connectionString: need("AUTH_DATABASE_URL"), max: 5 });
  // Neon closes idle connections when it sleeps. Without a listener that would stop the website.
  pool.on("error", (e) => console.warn("Idle sign-in database connection closed:", e.message));
  return pool;
}

/** Real emails are never sent without it, so a missing key stops sign-in instead of dropping the check. */
function botCheck() {
  if (!sendsRealEmail() && !process.env.TURNSTILE_SECRET_KEY) return undefined;
  need("NEXT_PUBLIC_TURNSTILE_SITE_KEY");
  return { secretKey: need("TURNSTILE_SECRET_KEY") };
}

let instance: ReturnType<typeof createAuth> | undefined;

/** Made on first use, so a build does not need the database. */
export function auth() {
  return (instance ??= createAuth({
    pool: openPool(),
    secret: need("BETTER_AUTH_SECRET"),
    baseURL: need("BETTER_AUTH_URL"),
    sendCode,
    botCheck: botCheck(),
  }));
}
