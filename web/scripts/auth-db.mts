// Sets up sign-in tables: `node --env-file=.env.neon.local scripts/auth-db.mts [users.json]`
// They live in their own `auth` schema behind their own login, so the website can never read
// marketplace tables. Run again after upgrading better-auth. users.json carries accounts over from
// Supabase as [{id, email, created_at}], keeping each id so listings and chats stay theirs.
import { randomBytes } from "node:crypto";
import { appendFileSync, readFileSync } from "node:fs";
import { Pool } from "pg";
import { getMigrations } from "better-auth/db/migration";
import { createAuth } from "../src/lib/auth-config.ts";

const ownerUrl = process.env.DATABASE_URL_UNPOOLED!;
const owner = new Pool({ connectionString: ownerUrl, max: 1 });
let url = process.env.AUTH_DATABASE_URL;
if (!url) {
  const password = randomBytes(24).toString("hex");
  await owner.query(`create role hokiehub_auth login password '${password}'`);
  await owner.query(`grant hokiehub_auth to current_user`);
  await owner.query(`create schema auth authorization hokiehub_auth`);
  await owner.query(`alter role hokiehub_auth set search_path = auth`);
  await owner.query(`revoke all on schema public from public`);
  const u = new URL(process.env.DATABASE_URL!);
  u.username = "hokiehub_auth";
  u.password = password;
  url = u.toString();
  appendFileSync(".env.neon.local", `AUTH_DATABASE_URL=${url}\n`);
}
const pool = new Pool({ connectionString: url, max: 1 });
const auth = createAuth({ pool, secret: process.env.BETTER_AUTH_SECRET!, baseURL: process.env.BETTER_AUTH_URL!, sendCode: async () => {} });
await (await getMigrations(auth.options)).runMigrations();

const file = process.argv[2];
if (file) {
  let added = 0;
  for (const u of JSON.parse(readFileSync(file, "utf8")) as { id: string; email: string; created_at: string }[]) {
    const r = await pool.query(
      `insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt")
       values ($1, '', lower($2), true, $3, now()) on conflict do nothing`,
      [u.id, u.email, u.created_at],
    );
    added += r.rowCount ?? 0;
  }
  console.log(`accounts carried over: ${added}`);
}
console.log("tables:", (await pool.query(`select string_agg(tablename, ', ' order by 1) t from (select tablename from pg_tables where schemaname = 'auth') x`)).rows[0].t);
await pool.end();
await owner.end();
