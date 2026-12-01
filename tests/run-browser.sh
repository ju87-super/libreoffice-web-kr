#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
variant=${1:-original}
case "$variant" in
  original) flags=() ;;
  qt) flags=(--qt-font-probe) ;;
  *) printf 'Usage: bash tests/run-browser.sh [original|qt]\n' >&2; exit 2 ;;
esac

port=${WRITER_PORT:-8765}
export WRITER_URL="http://127.0.0.1:$port/"
output=".phase2/evidence/phase4-$variant"
mkdir -p "$output"
if curl -qfsS "$WRITER_URL" -o /dev/null 2>/dev/null; then
  printf 'Port %s already serves a page. Set WRITER_PORT to a free port.\n' "$port" >&2
  exit 1
fi
python3 tools/writer/validate.py serve --port "$port" "${flags[@]}" > "$output/server.log" 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
until curl -qfsS "$WRITER_URL" -o /dev/null 2>/dev/null; do
  if ! kill -0 "$server_pid" 2>/dev/null; then
    cat "$output/server.log" >&2
    exit 1
  fi
  sleep 1
done
npm test -- tests/fixtures/korean-writer.odt "$output"
python3 tests/check_odt.py "$output/saved.odt" --marker WebWriter-
python3 tests/external_fixture.py tests/fixtures/korean-writer.odt "$output/external.odt"
WRITER_EXTERNAL_FIXTURE="$output/external.odt" node tests/writer-ime.cjs "$output"
python3 tests/check-ime.py "$output/ime-saved.odt"
python3 tests/macro_fixture.py tests/fixtures/korean-writer.odt "$output/macro.odt"
node tests/writer-foundation.cjs "$output"
python3 tests/check-inline.py "$output/inline-saved.odt"
if [[ "$variant" == qt ]]; then
  node tests/qt-font-probe.cjs "$output"
fi
