#!/bin/sh
# Starts the API. With LOCAL_REDIS=true (Fly, fly.toml) it also keeps a small Redis in the same
# machine, reachable only from inside it. Redis holds nothing worth saving: rate limit counters and
# chat fan-out. If it stops it is started again, and until then the API does what it always does
# without Redis (chat works, photo drafts refuse).
set -eu
if [ "${LOCAL_REDIS:-false}" = "true" ]; then
  export REDIS_HOST=127.0.0.1 REDIS_PORT=6379 REDIS_PASSWORD= REDIS_SSL=false
  while :; do
    redis-server --bind 127.0.0.1 --port 6379 --save "" --appendonly no --maxmemory 32mb || true
    echo "redis stopped, starting it again" >&2
    sleep 1
  done &
fi
exec java -XX:MaxRAMPercentage="${JAVA_HEAP_PERCENT:-75}" -jar app.jar
