#!/usr/bin/env bash
# Run the MatchaNotté agent against a fresh site scenario.
#   ./run.sh --cloud [scenario] [inbox|file]   on a smol cloud machine (default)
#   ./run.sh --local [scenario] [inbox|file]   on this laptop, for quick debugging
#   ./run.sh --cloud --request REQ-1001        resume a run that was waiting on the client's form (no reset)
#   ./run.sh --cloud --email <email id>        run on one inbox email (no reset; watch.sh uses this)
# scenario: baseline (default), over-cap, lookalike, missing-time, decline-first, stock-covered, live, vague.
# email: inbox (default) = newest mail to $INBOX via the primitive CLI; file = emails/<scenario>.txt
# If the email leaves client facts out, the agent posts a short form; this script replies in the same
# Primitive thread with its link, but only to senders on ALLOWED_SENDERS (comma-separated; empty = reply to no one).
# After staffing the agent bills the client; this script emails the pay link in the same thread (same rule).
# Env: FORM_WAIT / INVOICE_WAIT (s, default 600; 0 = send and stop), AUTOFILL=1 (demo), RUN_SOURCE (trace tag, default cli).
set -euo pipefail
cd "$(dirname "$0")"

MODE="${1:---cloud}"; SCENARIO="${2:-baseline}"; SOURCE="${3:-inbox}"; REQUEST_ID=""; EMAIL_ID=""; PICK=""; FROM_EMAIL=""
RUN_SOURCE="${RUN_SOURCE:-cli}"
if [ "$SCENARIO" = "--request" ]; then REQUEST_ID="${3:?usage: ./run.sh --cloud --request REQ-1001}"; SCENARIO=resume; SOURCE=resume; RUN_SOURCE=resume; fi
if [ "$SCENARIO" = "--email" ]; then PICK="${3:?usage: ./run.sh --cloud --email <email id>}"; SCENARIO=live; SOURCE=inbox; fi
[ -f .env ] || { echo "No .env. Run: cp .env.example .env and fill in the keys."; exit 1; }
set -a; . ./.env; set +a
INBOX="${INBOX:-events@shy-colt.primitive.email}"

if [ "$SOURCE" = "inbox" ]; then
  EMAIL=$(mktemp); LATEST=$(mktemp)
  if [ -n "$PICK" ]; then
    primitive emails list --recipient "$INBOX" --limit 50 --include body_text --json | jq --arg id "$PICK" '[(.data // .emails // .)[] | select(.id == $id)][0] // empty' > "$LATEST"
  else
    primitive emails list --recipient "$INBOX" --limit 1 --include body_text --json | jq '(.data // .emails // .)[0] // empty' > "$LATEST"
  fi
  jq -r '"From: \(.from_header)\nSubject: \(.subject)\n\n\(.body_text)"' "$LATEST" > "$EMAIL"
  EMAIL_ID=$(jq -r '.id // empty' "$LATEST"); FROM_EMAIL=$(jq -r '.from_email // empty' "$LATEST" | tr 'A-Z' 'a-z')
  MSG_ID=$(jq -r '.message_id // empty' "$LATEST"); SUBJ=$(jq -r '.subject // empty' "$LATEST")
  [ -s "$EMAIL" ] && [ -n "$EMAIL_ID" ] || { echo "No email in $INBOX. Send one, or run with: file"; exit 1; }
  echo "[inbox] $(sed -n 2p "$EMAIL") ($(sed -n 1p "$EMAIL"))"
elif [ "$SOURCE" = "resume" ]; then
  EMAIL=$(mktemp)  # the agent reloads the email from the saved request
else
  EMAIL="${EMAIL_FILE:-emails/$SCENARIO.txt}"; [ -f "$EMAIL" ] || EMAIL=emails/baseline.txt
fi

if [ -z "$REQUEST_ID" ] && [ -z "$PICK" ]; then
  echo "[reset] $(curl -sS -X POST "$SITE_URL/api/reset?scenario=$SCENARIO")"
fi

# One thread per inbound email (the site keys runs by it). A resumed run keeps the thread its form was made in.
if [ -n "$REQUEST_ID" ]; then
  THREAD_ID=$(curl -sS "$SITE_URL/api/requests/$REQUEST_ID" | jq -r '.context.threadId // empty')
fi
THREAD_ID="${THREAD_ID:-${EMAIL_ID:-$SCENARIO-$(date +%s)}}"
# Which inbound email to reply to. A resumed run replies in the thread its form came from (the thread id is that email's id).
REPLY_ID="$EMAIL_ID"
if [ -n "$REQUEST_ID" ] && [[ "$THREAD_ID" =~ ^[0-9a-f]{8}-[0-9a-f]{4}- ]]; then
  REPLY_ID="$THREAD_ID"
  ORIG=$(primitive emails list --recipient "$INBOX" --limit 50 --json 2>/dev/null | jq -c --arg id "$REPLY_ID" '[(if type == "array" then . else (.data // .emails) end)[] | select(.id == $id)][0] // {}')
  FROM_EMAIL=$(echo "$ORIG" | jq -r '.from_email // empty' | tr 'A-Z' 'a-z')
  MSG_ID=$(echo "$ORIG" | jq -r '.message_id // empty'); SUBJ=$(echo "$ORIG" | jq -r '.subject // empty')
fi
post() { curl -sS -X POST "$SITE_URL/api/run" -H 'content-type: application/json' -d "$1" >/dev/null 2>&1 || true; }
note() { post "$(jq -nc --arg t "$THREAD_ID" --arg k "$1" --arg x "$2" '{threadId:$t, log:{kind:$k, text:$x}}')"; }  # one activity row
allowed() {  # is $1 on ALLOWED_SENDERS?
  [ -n "$1" ] && echo ",${ALLOWED_SENDERS:-}," | tr 'A-Z' 'a-z' | tr -d ' ' | grep -qF ",$1,"
}
echo "[thread] $THREAD_ID ($RUN_SOURCE)"

# In-thread replies: when the agent makes a form, and later an invoice, for this thread, send the client
# the link from the host (the primitive CLI and its login stay on this laptop, never in the VM). Only to ALLOWED_SENDERS.
WATCHER=""
if [ -n "$REPLY_ID" ]; then
  (
    FORM_DONE=""; INV_DONE=""
    [ -n "$REQUEST_ID" ] && FORM_DONE=1  # resumed: the form was already sent and answered
    # Ledger on this laptop: an inbound message id gets at most one `primitive reply`, and each kind of email
    # (form, invoice) goes out at most once per thread. A later email after the one reply (the invoice after a form)
    # is a new message threaded under it (`primitive send --in-reply-to`), never a second reply.
    LEDGER=.replied.json; [ -f "$LEDGER" ] || echo '[]' > "$LEDGER"
    seen() { jq -e --arg k "$1" 'index($k)' "$LEDGER" >/dev/null 2>&1; }
    mark() { jq -c --arg k "$1" '. + [$k] | unique' "$LEDGER" > "$LEDGER.tmp.$$" && mv "$LEDGER.tmp.$$" "$LEDGER"; }
    reply() {  # reply <body file> <kind>: 0 if sent
      if ! allowed "$FROM_EMAIL"; then echo "[reply] skipped $2: $FROM_EMAIL is not on ALLOWED_SENDERS"; WHY="$FROM_EMAIL is not on the allowed senders list"; return 1; fi
      if seen "$REPLY_ID:$2"; then echo "[reply] $2 already emailed for $REPLY_ID; not sending again"; WHY="it was already emailed earlier"; return 1; fi
      if ! seen "$REPLY_ID"; then
        if primitive reply --id "$REPLY_ID" --idempotency-key "reply-$REPLY_ID" --from "MatchaNotté <$INBOX>" --body-file "$1" --json >/dev/null 2>&1; then
          mark "$REPLY_ID"; mark "$REPLY_ID:$2"; echo "[reply] sent the $2 link to $FROM_EMAIL in the same thread"; return 0
        fi
      elif [ -n "$MSG_ID" ] && primitive send --from "MatchaNotté <$INBOX>" --to "$FROM_EMAIL" --subject "Re: ${SUBJ:-your matcha bar}" \
             --in-reply-to "$MSG_ID" --body-file "$1" --json >/dev/null 2>&1; then
        mark "$REPLY_ID:$2"; echo "[reply] sent the $2 link to $FROM_EMAIL, threaded under the same email"; return 0
      fi
      echo "[reply] email failed ($2)"; WHY="the email could not be sent"; return 1
    }
    for _ in $(seq 1 600); do
      RUNJ=$(curl -sS "$SITE_URL/api/run/$THREAD_ID" 2>/dev/null || true)
      FIRST=$(echo "$RUNJ" | jq -r '(.run.clientName // "") | split(" ")[0] | if . == "" then "there" else . end' 2>/dev/null || echo there)
      URL=$(echo "$RUNJ" | jq -r '.run.email.formUrl // empty' 2>/dev/null || true)
      if [ -z "$FORM_DONE" ] && [ -n "$URL" ]; then
        FORM_DONE=1; BODY_FILE=$(mktemp)
        printf 'Hi %s, thanks for reaching out! To lock in your matcha bar, a few quick details: %s\n\nMatchaNotté\n' "$FIRST" "$URL" > "$BODY_FILE"
        if reply "$BODY_FILE" form; then
          post "$(jq -nc --arg t "$THREAD_ID" '{threadId:$t, step:"form_sent", state:"done"}')"
          post "$(jq -nc --arg t "$THREAD_ID" --rawfile b "$BODY_FILE" '{threadId:$t, status:"waiting on form", email:{ourReply:$b}}')"
          note email "Emailed the form link to $FROM_EMAIL"
        else
          post "$(jq -nc --arg t "$THREAD_ID" '{threadId:$t, step:"form_sent", state:"failed"}')"
          post "$(jq -nc --arg t "$THREAD_ID" '{threadId:$t, status:"waiting on form"}')"
          note email "Form link NOT emailed: $WHY. Send $URL to the client yourself."
        fi
      fi
      PAY=$(echo "$RUNJ" | jq -r '.run.invoice.url // empty' 2>/dev/null || true)
      if [ -z "$INV_DONE" ] && [ -n "$PAY" ]; then
        INV_DONE=1; BODY_FILE=$(mktemp)
        TOTAL=$(echo "$RUNJ" | jq -r '.run.invoice.total // 0 | tostring')
        ITIN=$(echo "$RUNJ" | jq -r --arg d "$SITE_URL/itinerary/$THREAD_ID" '.run.itineraryUrl // $d')
        printf 'Hi %s, your matcha bar is booked and staffed.\n\nYour invoice ($%s): %s\nYour itinerary: %s\n\nMatchaNotté\n' "$FIRST" "$TOTAL" "$PAY" "$ITIN" > "$BODY_FILE"
        if reply "$BODY_FILE" invoice; then
          post "$(jq -nc --arg t "$THREAD_ID" --rawfile b "$BODY_FILE" '{threadId:$t, email:{invoiceEmail:$b}}')"
          note email "Emailed the invoice and itinerary to $FROM_EMAIL"
        else
          note email "Invoice NOT emailed: $WHY. Send $PAY to the client yourself."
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
  post "$(jq -nc --arg t "$THREAD_ID" '{threadId:$t, status:"running"}')"
  SCENARIO=$SCENARIO RUN_LABEL=${RUN_LABEL:-dev} GUARD=${GUARD:-on} FORM_WAIT=${FORM_WAIT:-600} INVOICE_WAIT=${INVOICE_WAIT:-600} AUTOFILL=${AUTOFILL:-} \
    REQUEST_ID=$REQUEST_ID EMAIL_ID=$EMAIL_ID THREAD_ID=$THREAD_ID RUN_SOURCE=$RUN_SOURCE DISABLE_TELEMETRY=true .venv/bin/python agent.py "$EMAIL" || true
  stop_watcher; exit 0
fi

# the code version every trace is tagged with (traceroot reads TRACEROOT_GIT_REF; the VM has no git)
GIT_REF=${GIT_REF:-$(git rev-parse --short HEAD 2>/dev/null)$(git diff --quiet HEAD -- . 2>/dev/null || echo -dirty)}
API=https://api.smolmachines.com; H="Authorization: Bearer $SMOL_CLOUD_TOKEN"
# Egress allowlist: the VM can reach only these hosts (image registry + pip, then the stack's APIs).
SITE_HOST=$(echo "$SITE_URL" | sed -E 's#https?://([^/]+).*#\1#')
ALLOW="registry.smolmachines.com pypi.org files.pythonhosted.org api.openai.com api.notte.cc app.traceroot.ai api.primitive.dev $SITE_HOST"
IMAGE=library/python:3.12-slim; TTL=1800
BODY=$(jq -n --arg n "$NOTTE_API_KEY" --arg t "$TRACEROOT_API_KEY" --arg o "$OPENAI_API_KEY" \
  --arg m "${OPENAI_MODEL:-gpt-6.1-terra}" --arg s "$SITE_URL" --arg sc "$SCENARIO" --arg rl "${RUN_LABEL:-dev}" --arg g "${GUARD:-on}" --arg allow "$ALLOW" \
  --arg fw "${FORM_WAIT:-600}" --arg iw "${INVOICE_WAIT:-600}" --arg af "${AUTOFILL:-}" --arg rq "$REQUEST_ID" --arg em "$EMAIL_ID" --arg img "$IMAGE" --argjson ttl $TTL \
  --arg th "$THREAD_ID" --arg rs "$RUN_SOURCE" --arg gr "$GIT_REF" \
  '{source:{type:"image",reference:$img},start:true,ttlSeconds:$ttl,
    network:{mode:"allowCidrs",cidrs:[],hosts:($allow|split(" "))},
    env:{NOTTE_API_KEY:$n,TRACEROOT_API_KEY:$t,OPENAI_API_KEY:$o,OPENAI_MODEL:$m,SITE_URL:$s,SCENARIO:$sc,RUN_LABEL:$rl,GUARD:$g,
         FORM_WAIT:$fw,INVOICE_WAIT:$iw,AUTOFILL:$af,REQUEST_ID:$rq,EMAIL_ID:$em,THREAD_ID:$th,RUN_SOURCE:$rs,TRACEROOT_GIT_REF:$gr,SMOL_IMAGE:$img,SMOL_TTL:($ttl|tostring),
         SMOL_NETWORK:"allowlist, \($allow|split(" ")|length) hosts",
         DISABLE_TELEMETRY:"true",PIP_ROOT_USER_ACTION:"ignore",PYTHONUNBUFFERED:"1"}}')
CREATED=$(curl -sS -X POST $API/v1/machines -H "$H" -H 'content-type: application/json' -d "$BODY")
ID=$(echo "$CREATED" | jq -r .id)
[ "$ID" != null ] || { echo "create failed: $CREATED"; exit 1; }
echo "[cloud] machine $ID, egress allowlist: $(echo "$CREATED" | jq -c '.network.hosts // .network')"
post "$(jq -nc --arg t "$THREAD_ID" '{threadId:$t, status:"running"}')"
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
