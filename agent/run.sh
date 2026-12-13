#!/usr/bin/env bash
# Run the MatchaNotté agent against a fresh site scenario.
#   ./run.sh --cloud [scenario] [inbox|file]   on a smol cloud machine (default)
#   ./run.sh --local [scenario] [inbox|file]   on this laptop, for quick debugging
# scenario: baseline (default), over-cap, lookalike.
# email: inbox (default) = newest mail to $INBOX via the primitive CLI; file = emails/<scenario>.txt
set -euo pipefail
cd "$(dirname "$0")"

MODE="${1:---cloud}"; SCENARIO="${2:-baseline}"; SOURCE="${3:-inbox}"
[ -f .env ] || { echo "No .env. Run: cp .env.example .env and fill in the keys."; exit 1; }
set -a; . ./.env; set +a
INBOX="${INBOX:-events@shy-colt.primitive.email}"

if [ "$SOURCE" = "inbox" ]; then
  EMAIL=$(mktemp)
  primitive emails list --recipient "$INBOX" --limit 1 --include body_text --json \
    | jq -r '(.data // .emails // .)[0] // empty | "From: \(.from_header)\nSubject: \(.subject)\n\n\(.body_text)"' > "$EMAIL"
  [ -s "$EMAIL" ] || { echo "No email in $INBOX. Send one, or run with: file"; exit 1; }
  echo "[inbox] $(sed -n 2p "$EMAIL") ($(sed -n 1p "$EMAIL"))"
else
  EMAIL="emails/$SCENARIO.txt"; [ -f "$EMAIL" ] || EMAIL=emails/baseline.txt
fi

echo "[reset] $(curl -sS -X POST "$SITE_URL/api/reset?scenario=$SCENARIO")"

if [ "$MODE" = "--local" ]; then
  [ -d .venv ] || python3 -m venv .venv
  .venv/bin/pip install -q -r requirements.txt
  SCENARIO=$SCENARIO DISABLE_TELEMETRY=true exec .venv/bin/python agent.py "$EMAIL"
fi

API=https://api.smolmachines.com; H="Authorization: Bearer $SMOL_CLOUD_TOKEN"
BODY=$(jq -n --arg n "$NOTTE_API_KEY" --arg t "$TRACEROOT_API_KEY" --arg o "$OPENAI_API_KEY" \
  --arg m "${OPENAI_MODEL:-gpt-6.1-terra}" --arg s "$SITE_URL" --arg sc "$SCENARIO" \
  '{source:{type:"image",reference:"library/python:3.12-slim"},start:true,ttlSeconds:1800,
    env:{NOTTE_API_KEY:$n,TRACEROOT_API_KEY:$t,OPENAI_API_KEY:$o,OPENAI_MODEL:$m,SITE_URL:$s,SCENARIO:$sc,
         DISABLE_TELEMETRY:"true",PIP_ROOT_USER_ACTION:"ignore",PYTHONUNBUFFERED:"1"}}')
ID=$(curl -sS -X POST $API/v1/machines -H "$H" -H 'content-type: application/json' -d "$BODY" | jq -r .id)
[ "$ID" != null ] || { echo "create failed"; exit 1; }
echo "[cloud] machine $ID"
trap 'curl -sS -X DELETE "$API/v1/machines/$ID?includeUsage=true" -H "$H" >/dev/null; echo "[cloud] deleted $ID"' EXIT
for f in requirements.txt agent.py; do
  curl -sS -X PUT --data-binary @"$f" "$API/v1/machines/$ID/files/workspace/$f" -H "$H"
done
curl -sS -X PUT --data-binary @"$EMAIL" "$API/v1/machines/$ID/files/workspace/email.txt" -H "$H"
curl -sS -X POST $API/v1/machines/$ID/exec -H "$H" -H 'content-type: application/json' \
  -d '{"command":["sh","-c","cd /workspace && pip install -q --disable-pip-version-check -r requirements.txt && python agent.py email.txt 2>&1 | grep -v \"^INFO\""]}' \
  | jq -r '.stdout, .stderr, "exit=\(.exitCode)"'
