#!/usr/bin/env bash
# Saves a secret into Google Secret Manager without ever printing it (decision 19).
#   scripts/put-secret.sh NAME              takes the value from the clipboard
#   scripts/put-secret.sh NAME --from-env   takes NAME=... from the repo's .env
# Mayank runs this; the value goes straight from the clipboard or .env into Secret Manager.
set -euo pipefail
name="${1:?usage: scripts/put-secret.sh NAME [--from-env]}"
project="${HOKIEHUB_GCP_PROJECT:-gen-lang-client-0269860989}"
root="$(cd "$(dirname "$0")/.." && pwd)"

if [ "${2:-}" = "--from-env" ]; then
  value="$(grep -E "^${name}=" "$root/.env" | tail -1 | cut -d= -f2- | tr -d '\r\n')"
else
  value="$(pbpaste | tr -d '\r\n')"
fi
if [ -z "$value" ]; then
  echo "Nothing to save for $name (empty clipboard or no $name in .env)." >&2
  exit 1
fi

if gcloud secrets describe "$name" --project "$project" >/dev/null 2>&1; then
  printf %s "$value" | gcloud secrets versions add "$name" --project "$project" --data-file=- >/dev/null
else
  printf %s "$value" | gcloud secrets create "$name" --project "$project" --replication-policy=automatic --data-file=- >/dev/null
fi
echo "Saved $name in Secret Manager (${#value} characters)."
