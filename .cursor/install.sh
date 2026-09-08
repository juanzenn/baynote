#!/usr/bin/env bash
# Durable, idempotent setup for the Baynote dev environment. In build-backed
# environments this runs once to create the base snapshot, so it installs system
# tooling, project dependencies, and pre-pulls the Supabase Docker images.
set -euo pipefail
cd "$(dirname "$0")/.."

echo "== Baynote install: system dependencies =="

if ! command -v fuse-overlayfs >/dev/null 2>&1; then
  sudo apt-get update -qq
  sudo apt-get install -y -qq fuse-overlayfs
fi

if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sudo sh
fi

if ! command -v supabase >/dev/null 2>&1; then
  tmp="$(mktemp -d)"
  curl -fsSL https://github.com/supabase/cli/releases/latest/download/supabase_linux_amd64.tar.gz \
    -o "$tmp/supabase.tar.gz"
  tar -xzf "$tmp/supabase.tar.gz" -C "$tmp"
  sudo mv "$tmp/supabase" /usr/local/bin/supabase
  rm -rf "$tmp"
fi

echo "== Baynote install: node dependencies =="
if [ -f package-lock.json ]; then
  npm ci
else
  npm install
fi

# Pre-pull and validate the Supabase stack so its images are cached in the base
# snapshot and boots are fast. Best-effort: a failure here only means images are
# pulled on first boot instead.
echo "== Baynote install: pre-pull Supabase images =="
if bash .cursor/docker-up.sh; then
  supabase start && supabase stop --no-backup || true
fi

echo "== Baynote install complete =="
