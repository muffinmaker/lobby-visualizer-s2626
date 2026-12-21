#!/usr/bin/env bash
# Install the libraries and start the visualizer on this computer. Runs the branch you have open.
set -euo pipefail
cd "$(dirname "$0")"
echo "Running branch: $(git rev-parse --abbrev-ref HEAD)"
npm install
npm run dev
