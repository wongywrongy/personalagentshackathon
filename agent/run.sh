#!/usr/bin/env bash
# Run the MatchaNotté agent against a fresh site scenario.
#   ./run.sh --cloud [scenario] [inbox|file]   on a smol cloud machine (default)
#   ./run.sh --local [scenario] [inbox|file]   on this laptop, for quick debugging
#   ./run.sh --cloud --request REQ-1001        resume a run that was waiting on the client's form (no reset)
# scenario: baseline (default), over-cap, lookalike, missing-time, decline-first, stock-covered, live, vague.
# email: inbox (default) = newest mail to $INBOX via the primitive CLI; file = emails/<scenario>.txt
# If the email leaves client facts out, the agent posts a short form; this script replies in the same
# Primitive thread with its link. Env: FORM_WAIT (s, default 600; 0 = send and stop), AUTOFILL=1 (demo).
set -euo pipefail
cd "$(dirname "$0")"

MODE="${1:---cloud}"; SCENARIO="${2:-baseline}"; SOURCE="${3:-inbox}"; REQUEST_ID=""; EMAIL_ID=""
if [ "$SCENARIO" = "--request" ]; then REQUEST_ID="${3:?usage: ./run.sh --cloud --request REQ-1001}"; SCENARIO=resume; SOURCE=resume; fi
[ -f .env ] || { echo "No .env. Run: cp .env.example .env and fill in the keys."; exit 1; }
set -a; . ./.env; set +a
INBOX="${INBOX:-events@shy-colt.primitive.email}"

if [ "$SOURCE" = "inbox" ]; then
  EMAIL=$(mktemp); LATEST=$(mktemp)
  primitive emails list --recipient "$INBOX" --limit 1 --include body_text --json | jq '(.data // .emails // .)[0] // empty' > "$LATEST"
  jq -r '"From: \(.from_header)\nSubject: \(.subject)\n\n\(.body_text)"' "$LATEST" > "$EMAIL"
  EMAIL_ID=$(jq -r '.id // empty' "$LATEST")
  [ -s "$EMAIL" ] && [ -n "$EMAIL_ID" ] || { echo "No email in $INBOX. Send one, or run with: file"; exit 1; }
  echo "[inbox] $(sed -n 2p "$EMAIL") ($(sed -n 1p "$EMAIL"))"
elif [ "$SOURCE" = "resume" ]; then
  EMAIL=$(mktemp)  # the agent reloads the email from the saved request
else
  EMAIL="emails/$SCENARIO.txt"; [ -f "$EMAIL" ] || EMAIL=emails/baseline.txt
fi

if [ -z "$REQUEST_ID" ]; then
  echo "[reset] $(curl -sS -X POST "$SITE_URL/api/reset?scenario=$SCENARIO")"
fi

# In-thread reply: when the agent posts a form for this email, send the client its link from the host
# (the primitive CLI and its login stay on this laptop, never in the VM).
WATCHER=""
if [ -n "$EMAIL_ID" ]; then
  (
    T0=$(date -u +%Y-%m-%dT%H:%M:%S)
    for _ in $(seq 1 200); do
      REQ=$(curl -sS "$SITE_URL/api/requests" 2>/dev/null | jq -c --arg t "$T0" '[.[]? | select(.createdAt > $t)] | last // empty' 2>/dev/null)
      if [ -n "$REQ" ]; then
        RID=$(echo "$REQ" | jq -r .id); FIRST=$(echo "$REQ" | jq -r '(.clientName // "") | split(" ")[0] | if . == "" then "there" else . end')
        BODY_FILE=$(mktemp)
        printf 'Hi %s, thanks for reaching out! To lock in your matcha bar, a few quick details: %s\n\nMatchaNotte, for Steep Studio\n' "$FIRST" "$SITE_URL/request/$RID" > "$BODY_FILE"
        if primitive reply --id "$EMAIL_ID" --body-file "$BODY_FILE" --json >/dev/null 2>&1; then
          curl -sS -X POST "$SITE_URL/api/run" -H 'content-type: application/json' -d '{"step":"form_sent","state":"done"}' >/dev/null
          echo "[reply] sent $RID link in the same thread"
        else
          echo "[reply] primitive reply failed for $RID"
        fi
        exit 0
      fi
      sleep 3
    done
  ) &
  WATCHER=$!
fi
stop_watcher() { [ -n "$WATCHER" ] && kill "$WATCHER" 2>/dev/null || true; }

if [ "$MODE" = "--local" ]; then
  [ -d .venv ] || python3 -m venv .venv
  .venv/bin/pip install -q -r requirements.txt
  SCENARIO=$SCENARIO RUN_LABEL=${RUN_LABEL:-dev} GUARD=${GUARD:-on} FORM_WAIT=${FORM_WAIT:-600} AUTOFILL=${AUTOFILL:-} \
    REQUEST_ID=$REQUEST_ID EMAIL_ID=$EMAIL_ID DISABLE_TELEMETRY=true .venv/bin/python agent.py "$EMAIL" || true
  stop_watcher; exit 0
fi

API=https://api.smolmachines.com; H="Authorization: Bearer $SMOL_CLOUD_TOKEN"
# Egress allowlist: the VM can reach only these hosts (image registry + pip, then the stack's APIs).
SITE_HOST=$(echo "$SITE_URL" | sed -E 's#https?://([^/]+).*#\1#')
ALLOW="registry.smolmachines.com pypi.org files.pythonhosted.org api.openai.com api.notte.cc app.traceroot.ai api.primitive.dev $SITE_HOST"
IMAGE=library/python:3.12-slim; TTL=1800
BODY=$(jq -n --arg n "$NOTTE_API_KEY" --arg t "$TRACEROOT_API_KEY" --arg o "$OPENAI_API_KEY" \
  --arg m "${OPENAI_MODEL:-gpt-6.1-terra}" --arg s "$SITE_URL" --arg sc "$SCENARIO" --arg rl "${RUN_LABEL:-dev}" --arg g "${GUARD:-on}" --arg allow "$ALLOW" \
  --arg fw "${FORM_WAIT:-600}" --arg af "${AUTOFILL:-}" --arg rq "$REQUEST_ID" --arg em "$EMAIL_ID" --arg img "$IMAGE" --argjson ttl $TTL \
  '{source:{type:"image",reference:$img},start:true,ttlSeconds:$ttl,
    network:{mode:"allowCidrs",cidrs:[],hosts:($allow|split(" "))},
    env:{NOTTE_API_KEY:$n,TRACEROOT_API_KEY:$t,OPENAI_API_KEY:$o,OPENAI_MODEL:$m,SITE_URL:$s,SCENARIO:$sc,RUN_LABEL:$rl,GUARD:$g,
         FORM_WAIT:$fw,AUTOFILL:$af,REQUEST_ID:$rq,EMAIL_ID:$em,SMOL_IMAGE:$img,SMOL_TTL:($ttl|tostring),
         SMOL_NETWORK:"allowlist, \($allow|split(" ")|length) hosts",
         DISABLE_TELEMETRY:"true",PIP_ROOT_USER_ACTION:"ignore",PYTHONUNBUFFERED:"1"}}')
CREATED=$(curl -sS -X POST $API/v1/machines -H "$H" -H 'content-type: application/json' -d "$BODY")
ID=$(echo "$CREATED" | jq -r .id)
[ "$ID" != null ] || { echo "create failed: $CREATED"; exit 1; }
echo "[cloud] machine $ID, egress allowlist: $(echo "$CREATED" | jq -c '.network.hosts // .network')"
trap 'curl -sS -X DELETE "$API/v1/machines/$ID" -H "$H" >/dev/null 2>&1; stop_watcher' EXIT   # safety net
for f in requirements.txt agent.py; do
  curl -sS -X PUT --data-binary @"$f" "$API/v1/machines/$ID/files/workspace/$f" -H "$H"
done
curl -sS -X PUT --data-binary @"$EMAIL" "$API/v1/machines/$ID/files/workspace/email.txt" -H "$H"
OUT=$(curl -sS -X POST $API/v1/machines/$ID/exec -H "$H" -H 'content-type: application/json' \
  -d "{\"command\":[\"sh\",\"-c\",\"cd /workspace && pip install -q --disable-pip-version-check -r requirements.txt && SMOL_MACHINE_ID=$ID python agent.py email.txt 2>&1 | grep -v '^INFO'\"]}" \
  | jq -r '.stdout, .stderr, "exit=\(.exitCode)"')
echo "$OUT" | grep -v '^SANDBOX_JSON '

# Destroy the VM, prove it is gone, and record that in the same trace.
USAGE=$(curl -sS -X DELETE "$API/v1/machines/$ID?includeUsage=true" -H "$H")
GONE=$(curl -sS -o /dev/null -w '%{http_code}' "$API/v1/machines/$ID" -H "$H")
trap - EXIT
stop_watcher
SB=$(echo "$OUT" | sed -n 's/^SANDBOX_JSON //p' | tail -1); [ -n "$SB" ] || SB='{}'
MICROS=$(echo "$USAGE" | jq -r '[.. | .totalMicros? // .settledMicros? // .micros? // empty][0] // "?"' 2>/dev/null || echo "?")
TRACE=$(echo "$SB" | jq -r '.trace_id // empty')
if [ -n "$TRACE" ]; then
  [ -d .venv ] || { python3 -m venv .venv && .venv/bin/pip install -q -r requirements.txt; }
  .venv/bin/python teardown.py "$TRACE" "$(echo "$SB" | jq -r '.root_span_id // empty')" \
    "$(jq -nc --arg id "$ID" --arg gone "$GONE" --arg micros "$MICROS" '{machine:$id, destroyed:($gone=="404"), get_after_delete:$gone, billed_micros:$micros}')" >/dev/null 2>&1 \
    && TD="recorded in trace as vm_destroyed" || TD="(trace span not recorded)"
fi
echo
echo "===== Sandbox report ====="
echo "$SB" | jq -r --arg id "$ID" '"VM:       \($id) · \(.hostname // "?") · kernel \(.kernel // "?") · fresh=\(.fresh_vm // "?") (up \(.uptime_s // "?")s) · API keys on disk: \(if (.api_keys_on_disk // []) == [] then "none" else (.api_keys_on_disk|join(", ")) end)"'
echo "$SB" | jq -r --arg allow "$ALLOW" '"Egress:   allowlist of \($allow|split(" ")|length) hosts · example.org \(.egress["example.org"] // "?") · api.openai.com \(.egress["api.openai.com (needed)"] // "?")"'
echo "Teardown: VM destroyed (GET after delete -> $GONE) · billed ${MICROS} micros · ${TD:-}"
