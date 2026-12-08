#!/bin/bash
# QAP backend — Prisma engine setup for this VM.
# Node's fetch through the VM egress proxy resets connections to
# binaries.prisma.sh, so `prisma generate` / `prisma migrate` cannot
# download engines directly. This script serves the already-downloaded
# official Prisma 6.19.3 engine binaries from a local mirror and points
# Prisma at it. Run once after a fresh `npm install` (or if a prisma
# command fails with ECONNRESET / socket hang up):
#   bash scripts/setup-engines.sh
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CACHE="$ROOT/prisma-mirror-cache"
PORT="${PRISMA_MIRROR_PORT:-8901}"
if [ ! -d "$CACHE/all_commits" ]; then
  echo "Engine cache missing at $CACHE — cannot set up the mirror." >&2
  exit 1
fi
if curl -s -o /dev/null --max-time 3 "http://127.0.0.1:$PORT/all_commits/" 2>/dev/null; then
  echo "Mirror already running on 127.0.0.1:$PORT"
else
  nohup python3 -m http.server "$PORT" --bind 127.0.0.1 --directory "$CACHE" > /tmp/prisma-mirror.log 2>&1 &
  sleep 1
  echo "Mirror started on 127.0.0.1:$PORT (serving $CACHE)"
fi
export PRISMA_ENGINES_MIRROR="http://127.0.0.1:$PORT"
cd "$ROOT"
npx prisma generate
echo "Prisma engines OK (PRISMA_ENGINES_MIRROR=$PRISMA_ENGINES_MIRROR)"
