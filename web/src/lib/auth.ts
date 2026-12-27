import "server-only";
import { Pool } from "pg";
import { createAuth } from "./auth-config";
import { sendCode } from "./send-code";

function need(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set (web/env.neon.example)`);
  return value;
}

let instance: ReturnType<typeof createAuth> | undefined;

/** Made on first use, so a build does not need the database. */
export function auth() {
  return (instance ??= createAuth({
    pool: new Pool({ connectionString: need("AUTH_DATABASE_URL"), max: 5 }),
    secret: need("BETTER_AUTH_SECRET"),
    baseURL: need("BETTER_AUTH_URL"),
    sendCode,
  }));
}
