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
