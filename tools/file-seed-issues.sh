#!/usr/bin/env bash
# Create labels and file every seed-issues/*.md as a GitHub issue. Usage: tools/file-seed-issues.sh owner/repo
# Run node scripts/create-labels.mjs first, for the component:<id> and maturity:N labels.
set -euo pipefail
repo="$1"
for l in "identity-gap:d73a4a" "sample-app:0e8a16" "tier-1:1d76db" "tier-2:5319e7" "tier-3:b60205" "cross-realm:fbca04"; do
  gh api "repos/$repo/labels" -f name="${l%%:*}" -f color="${l##*:}" >/dev/null 2>&1 || true
done
for f in seed-issues/[0-9]*.md; do
  title=$(sed -n 's/^title: "\(.*\)"$/\1/p' "$f")
  labels=$(sed -n 's/^labels: \[\(.*\)\]$/\1/p' "$f" | tr -d ' ')
  body=$(awk 'n>=2{print} /^---$/{n++}' "$f")
  args=(-f title="$title" -f body="$body")
  IFS=, read -ra ls <<<"$labels"; for x in "${ls[@]}"; do args+=(-f "labels[]=$x"); done
  gh api "repos/$repo/issues" "${args[@]}" --jq '"#\(.number) \(.title)"'
done
