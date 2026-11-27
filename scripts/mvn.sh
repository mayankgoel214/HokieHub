#!/usr/bin/env bash
# Runs Maven inside a Java 25 container, so nothing Java is installed on the host.
# The Docker socket is shared so Testcontainers can start Postgres and Redis next to it.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
exec docker run --rm \
  -v "$root/api":/app -w /app \
  -v "$HOME/.m2":/root/.m2 \
  -v /var/run/docker.sock:/var/run/docker.sock \
  -e TESTCONTAINERS_HOST_OVERRIDE=host.docker.internal \
  -e TESTCONTAINERS_RYUK_DISABLED=true \
  maven:3.9-eclipse-temurin-25 mvn -q -B "$@"
