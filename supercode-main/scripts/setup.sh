#!/usr/bin/env bash
# SuperCode setup. npm 12 blocks dependency install scripts, so node-pty's
# native module has to be built explicitly in two steps.
set -euo pipefail
cd "$(dirname "$0")/.."

echo "→ installing packages"
npm install

echo "→ building node-pty native module"
npm install-scripts approve node-pty || true
npm rebuild node-pty

if [ -f node_modules/node-pty/build/Release/pty.node ]; then
  echo "✓ node-pty built"
else
  echo "✗ node-pty did not build — terminals will not work"
  exit 1
fi

echo "✓ done — run: npm start"
