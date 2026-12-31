#!/bin/bash
# Test one site.
#   ./run.sh example local     browser tests on a throwaway local copy
#   ./run.sh example live      browser tests, load test and Lighthouse on the real site
#   ./run.sh example security  gitleaks, npm audit and semgrep on the site's source
# Results: reports/<site>/. Only test sites you own or have permission to test.
set -uo pipefail
cd "$(dirname "$0")"
SITE="${1:?site name, e.g. example}"
WHAT="${2:-local}"
CONF="./sites/$SITE/site.mjs"
[ -f "$CONF" ] || { echo "no $CONF"; exit 2; }
get() { node -e "import('$CONF').then((m) => console.log($1))"; }
OUT="reports/$SITE"; mkdir -p "$OUT"
fail=0

case "$WHAT" in
  local)
    SITE=$SITE TARGET=local npx playwright test || fail=1 ;;
  live)
    LIVE=$(get m.LIVE_URL)
    SITE=$SITE TARGET=live npx playwright test || fail=1
    k6 run -q -e BASE="$LIVE" -e PATHS="$(get 'm.ROUTES.join(",")')" load/browse.js | tee "$OUT/load.log" || fail=1
    mkdir -p "$OUT/lighthouse"
    for p in $(get '(m.LIGHTHOUSE || ["/"]).join(" ")'); do
      name=$(echo "$p" | tr -c 'a-zA-Z0-9\n' '_')
      npx --yes lighthouse "$LIVE$p" --quiet --chrome-flags="--headless=new" --output=html --output-path="$OUT/lighthouse/$name.html" || fail=1
    done ;;
  security)
    REPO=$(get m.REPO)
    gitleaks dir "$REPO" --no-banner --redact || fail=1
    if [ -f "$REPO/package-lock.json" ]; then (cd "$REPO" && npm audit) || fail=1; fi
    semgrep scan --metrics=off --error --config p/javascript --config p/secrets "$REPO" || fail=1 ;;
  *) echo "unknown: $WHAT (use local, live or security)"; exit 2 ;;
esac
exit $fail
