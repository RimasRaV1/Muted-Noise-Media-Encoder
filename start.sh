#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
echo "===================================================="
echo "  Muted Noise Media Encoder - Local Launcher"
echo "===================================================="
if [ ! -x "node_modules/.bin/tsx" ]; then
  echo "Installing dependencies..."
  npm install --no-audit --no-fund || npm install --legacy-peer-deps --no-audit --no-fund
fi
echo "Starting local server on http://localhost:3000 ..."
npm run dev
