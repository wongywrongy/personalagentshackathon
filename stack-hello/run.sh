#!/usr/bin/env bash
# Run the hello-world agent inside a smol machine (microVM).
#   ./run.sh          run inside smolvm (the real demo)
#   ./run.sh --local  run on the host with a local venv, to debug without the VM
set -euo pipefail
cd "$(dirname "$0")"

[ -f .env ] || { echo "No .env. Run: cp .env.example .env and fill in the keys."; exit 1; }
set -a; . ./.env; set +a
: "${NOTTE_API_KEY:?NOTTE_API_KEY is empty in .env}"
: "${TRACEROOT_API_KEY:?TRACEROOT_API_KEY is empty in .env}"
: "${OPENAI_API_KEY:?OPENAI_API_KEY is empty in .env}"

if [ "${1:-}" = "--local" ]; then
  [ -d .venv ] || python3 -m venv .venv
  .venv/bin/pip install -q -r requirements.txt
  DISABLE_TELEMETRY=true IN_SMOLVM=0 exec .venv/bin/python agent/hello_agent.py
fi

if [ "${1:-}" = "--cloud" ]; then
  : "${SMOL_CLOUD_TOKEN:?SMOL_CLOUD_TOKEN is empty in .env}"
  API=https://api.smolmachines.com; H="Authorization: Bearer $SMOL_CLOUD_TOKEN"
  BODY=$(jq -n --arg n "$NOTTE_API_KEY" --arg t "$TRACEROOT_API_KEY" --arg o "$OPENAI_API_KEY" --arg m "${OPENAI_MODEL:-gpt-6-luna}" \
    '{source:{type:"image",reference:"library/python:3.12-slim"},start:true,ttlSeconds:900,
      env:{NOTTE_API_KEY:$n,TRACEROOT_API_KEY:$t,OPENAI_API_KEY:$o,OPENAI_MODEL:$m,DISABLE_TELEMETRY:"true",IN_SMOLVM:"1",PIP_ROOT_USER_ACTION:"ignore"}}')
  ID=$(curl -sS -X POST $API/v1/machines -H "$H" -H 'content-type: application/json' -d "$BODY" | jq -r .id)
  [ "$ID" != null ] || { echo "create failed"; exit 1; }
  echo "[cloud] machine $ID"
  trap 'curl -sS -X DELETE "$API/v1/machines/$ID?includeUsage=true" -H "$H" >/dev/null; echo "[cloud] deleted $ID"' EXIT
  for f in requirements.txt agent/hello_agent.py; do
    curl -sS -X PUT --data-binary @"$f" "$API/v1/machines/$ID/files/workspace/$f" -H "$H"
  done
  curl -sS -X POST $API/v1/machines/$ID/exec -H "$H" -H 'content-type: application/json' \
    -d '{"command":["sh","-c","cd /workspace && pip install -q --disable-pip-version-check -r requirements.txt && python agent/hello_agent.py 2>&1"]}' \
    | jq -r '.stdout, .stderr, "exit=\(.exitCode)"'
  exit
fi

command -v smolvm >/dev/null || { echo "smolvm not installed: brew install smol-machines/tap/smolvm"; exit 1; }

# The VM can reach only PyPI (to install deps), Notte, OpenAI and traceroot. Nothing else.
exec smolvm machine run --image python:3.12-slim \
  --allow-host pypi.org --allow-host files.pythonhosted.org \
  --allow-host api.notte.cc --allow-host api.openai.com --allow-host app.traceroot.ai \
  -v "$PWD:/app:ro" -w /app \
  -e NOTTE_API_KEY="$NOTTE_API_KEY" \
  -e TRACEROOT_API_KEY="$TRACEROOT_API_KEY" \
  -e OPENAI_API_KEY="$OPENAI_API_KEY" -e OPENAI_MODEL="${OPENAI_MODEL:-gpt-6-luna}" \
  -e DISABLE_TELEMETRY=true -e IN_SMOLVM=1 -e PIP_ROOT_USER_ACTION=ignore \
  -- sh -c 'pip install -q --disable-pip-version-check -r requirements.txt && python agent/hello_agent.py'
