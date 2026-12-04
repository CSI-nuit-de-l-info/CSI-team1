#!/usr/bin/env bash
# Build Horizon 2046 (CSI-team1) on the VPS, as user csi. Needs no sudo.
#   deploy/deploy.sh            update code, backend and frontend build (does not touch the live site)
#   deploy/deploy.sh --publish  same, then copy the build to the live frontend folder
# After a backend change, restart the API: sudo systemctl restart csi-team1
set -euo pipefail

ROOT=/home/csi/CSI-team1
WEB=/var/www/csi.nuit2026.com/frontend
BACKUPS=/home/csi/backups
export PATH="$HOME/.local/node/bin:$PATH"

command -v node >/dev/null || { echo "Node.js 22.12+ is required (expected in ~/.local/node/bin)." >&2; exit 1; }
[ -f "$ROOT/backend/.env" ] || { echo "Missing $ROOT/backend/.env (copy backend/.env.example)." >&2; exit 1; }

cd "$ROOT"

if [ -n "${DEPLOY_COMMIT:-}" ]; then
  echo "Deploying tested commit: $DEPLOY_COMMIT"
  git fetch origin main
  git cat-file -e "$DEPLOY_COMMIT^{commit}"
  git checkout --detach "$DEPLOY_COMMIT"
else
  git checkout main
  git pull --ff-only
fi

# Backend
cd "$ROOT/backend"
[ -x venv/bin/python ] || python3 -m venv venv
venv/bin/pip install -q --upgrade pip
venv/bin/pip install -q -r requirements-prod.txt
set -a; . ./.env; set +a
mkdir -p "$(dirname "$DJANGO_DB_PATH")"
if [ -f "$DJANGO_DB_PATH" ]; then
  mkdir -p "$BACKUPS"
  venv/bin/python - "$DJANGO_DB_PATH" "$BACKUPS/csi-team1-db-$(date +%Y%m%d-%H%M%S).sqlite3" <<'PY'
import sqlite3, sys
src, dst = sqlite3.connect(sys.argv[1]), sqlite3.connect(sys.argv[2])
src.backup(dst)
PY
fi
venv/bin/python -B manage.py migrate --noinput
venv/bin/python -B manage.py check --deploy

# Frontend (the build embeds backend/museum_api/*.json for the offline demo)
cd "$ROOT/frontend"
npm ci --no-audit --no-fund
npm run build

if [ "${1:-}" = "--publish" ]; then
  rsync -a --delete "$ROOT/frontend/dist/" "$WEB/"
  echo "Frontend published to $WEB"
else
  echo "Build ready in $ROOT/frontend/dist (live site unchanged; use --publish to publish)."
fi
