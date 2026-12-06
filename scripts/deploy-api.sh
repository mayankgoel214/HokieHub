#!/usr/bin/env bash
# Builds api/Dockerfile with Cloud Build and runs it on Cloud Run (decision 19, docs/hosting.md).
# Plain settings come from deploy/production.env (committed, nothing secret in it); passwords and
# keys come from Secret Manager by name (scripts/put-secret.sh puts them there).
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
# shellcheck source=/dev/null
source "$root/deploy/production.env"
project="${HOKIEHUB_GCP_PROJECT:-gen-lang-client-0269860989}"
region="${HOKIEHUB_REGION:-us-east1}"

for v in DATABASE_URL DATABASE_USER SUPABASE_URL REDIS_HOST PHOTOS_S3_ENDPOINT PHOTOS_PUBLIC_BASE_URL CORS_ALLOWED_ORIGINS; do
  if [ -z "${!v:-}" ]; then echo "deploy/production.env is missing $v" >&2; exit 1; fi
done

env_vars="DATABASE_URL=$DATABASE_URL@DATABASE_USER=$DATABASE_USER@SUPABASE_URL=$SUPABASE_URL"
env_vars+="@REDIS_HOST=$REDIS_HOST@REDIS_PORT=${REDIS_PORT:-6379}@REDIS_SSL=true"
env_vars+="@PHOTOS_S3_ENDPOINT=$PHOTOS_S3_ENDPOINT@PHOTOS_S3_REGION=${PHOTOS_S3_REGION:-us-east-1}"
env_vars+="@PHOTOS_PUBLIC_BASE_URL=$PHOTOS_PUBLIC_BASE_URL@CORS_ALLOWED_ORIGINS=$CORS_ALLOWED_ORIGINS"
env_vars+="@FLYWAY_BASELINE_ON_MIGRATE=true"

secrets="DATABASE_PASSWORD=DATABASE_PASSWORD:latest,REDIS_PASSWORD=REDIS_PASSWORD:latest"
secrets+=",PHOTOS_S3_ACCESS_KEY=PHOTOS_S3_ACCESS_KEY:latest,PHOTOS_S3_SECRET_KEY=PHOTOS_S3_SECRET_KEY:latest"
secrets+=",GEMINI_API_KEY=GEMINI_API_KEY:latest"

# min 0: free while idle, about 11 s for the first visitor after a quiet spell (docs/hosting.md).
# timeout 3600: chat sockets may stay open up to an hour, then the page reconnects.
# max 2: caps the bill; Redis carries chat between the two.
gcloud run deploy hokiehub-api \
  --project "$project" --region "$region" --source "$root/api" \
  --allow-unauthenticated --port 8080 --cpu 1 --memory 1Gi \
  --min-instances "${MIN_INSTANCES:-0}" --max-instances 2 --timeout 3600 --session-affinity \
  --set-env-vars "^@^$env_vars" --set-secrets "$secrets"
