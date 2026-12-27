import type { BetterAuthPlugin } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import type { Pool } from "pg";

export const CODES_PER_HOUR = 5;
const HOUR = 60 * 60 * 1000;

/** pid+anything@vt.edu lands in the same inbox as pid@vt.edu, so it shares the same limit. */
const inbox = (email: string) => email.trim().toLowerCase().replace(/\+[^@]*(?=@)/, "");

/**
 * At most 5 codes an hour to one inbox, from anywhere. Better Auth only limits by network address,
 * which stops neither a crowd of machines filling one student's inbox nor someone guessing codes
 * from many addresses.
 *
 * One statement counts and decides, so requests at the same moment cannot slip past. Better Auth
 * creates the table with its own (scripts/auth-db.mts).
 */
export function codeLimit(pool: Pool, path: string) {
  return {
    id: "code-limit",
    schema: {
      codeLimit: {
        fields: {
          inbox: { type: "string", required: true, unique: true },
          count: { type: "number", required: true },
          startedAt: { type: "number", required: true, bigint: true },
        },
      },
    },
    hooks: {
      before: [
        {
          matcher: (ctx) => ctx.path === path,
          handler: createAuthMiddleware(async (ctx) => {
            const now = Date.now();
            await pool.query('delete from "codeLimit" where "startedAt" <= $1', [now - HOUR]);
            const { rows } = await pool.query(
              `insert into "codeLimit" (id, inbox, count, "startedAt") values (gen_random_uuid(), $1, 1, $2)
               on conflict (inbox) do update set count = "codeLimit".count + 1
               returning count`,
              [inbox(String(ctx.body?.email ?? "")), now],
            );
            if (rows[0].count > CODES_PER_HOUR) {
              throw new APIError("TOO_MANY_REQUESTS", {
                code: "CODE_LIMIT",
                message: `That is ${CODES_PER_HOUR} codes in an hour, the most we send to one email. Use the newest one, or try again in an hour.`,
              });
            }
          }),
        },
      ],
    },
  } satisfies BetterAuthPlugin;
}
