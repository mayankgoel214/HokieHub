import type { NextConfig } from "next";

/**
 * No other site may show HokieHub in a frame (a hidden "Delete" or "Message" button under a decoy),
 * pages cannot be re-pointed or post forms elsewhere, and links out do not say which listing.
 */
const headers = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  headers: async () => [{ source: "/:path*", headers }],
  cacheComponents: true,
  // Photos reach the API through a server action. The phone shrinks them to a few hundred KB;
  // the API refuses anything over 5 MB itself (decision 16).
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
