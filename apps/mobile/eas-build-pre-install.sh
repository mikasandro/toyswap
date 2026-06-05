#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
SHARED="$ROOT/packages/shared"

if [[ ! -f "$SHARED/package.json" ]]; then
  echo "EAS pre-install: packages/shared manquant dans l'archive uploadée."
  exit 1
fi

if [[ ! -f "$SHARED/src/index.ts" ]]; then
  echo "EAS pre-install: packages/shared/src/index.ts manquant."
  exit 1
fi

echo "EAS pre-install OK — packages/shared présent ($SHARED)"
