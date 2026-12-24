#!/usr/bin/env bash
# Everything that must pass before a phase is done. The three static checks do not depend on each
# other, so they run side by side. The last two need the local Supabase: `bun run supabase`.
set -uo pipefail
cd "$(dirname "$0")/.."

logs=$(mktemp -d)
trap 'rm -rf "$logs"' EXIT

steps=(lint typecheck test build)
pids=()
for step in "${steps[@]}"; do
  bun run "$step" >"$logs/$step" 2>&1 &
  pids+=($!)
done

failed=0
for i in "${!steps[@]}"; do
  if wait "${pids[$i]}"; then result=ok; else result=FAILED; failed=1; fi
  echo "=== ${steps[$i]}: $result"
  cat "$logs/${steps[$i]}"
done
[ "$failed" -eq 0 ] || exit 1

echo "=== test:sync"
bun run test:sync || exit 1

echo "=== test:e2e"
bun run test:e2e
