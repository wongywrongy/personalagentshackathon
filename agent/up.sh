#!/usr/bin/env bash
# Start the always-on inbox VM: one long-lived smol cloud machine that polls the Primitive inbox every 5 s and
# runs the agent for each new email inside it (vm_watch.py). Stop it with ./down.sh.
#   ALLOWED_SENDERS=you@example.com ./up.sh      (default: ALLOWED_SENDERS from .env)
# API keys go in as smol credentials (--credential): the VM only sees placeholders, and smol swaps in the real
# value on HTTPS requests to that key's own host. Nothing secret is written to the VM's disk.
# The Primitive login on this laptop is short-lived OAuth, so a small loop here refreshes it and updates the
# credential within 10 s of every renewal (its pid is in .vm_refresh.pid). ./run.sh --cloud is unchanged and still works.
set -euo pipefail
cd "$(dirname "$0")"
CLI_ALLOWED="${ALLOWED_SENDERS-}"
[ -f .env ] || { echo "No .env. Run: cp .env.example .env and fill in the keys."; exit 1; }
set -a; . ./.env; set +a
ALLOWED_SENDERS="${CLI_ALLOWED:-${ALLOWED_SENDERS:-}}"
INBOX="${INBOX:-events@shy-colt.primitive.email}"
API=https://api.smolmachines.com; H="Authorization: Bearer $SMOL_CLOUD_TOKEN"
if [ "${1:-}" = logs ]; then  # ./up.sh logs : the last lines of the VM's watcher log
  curl -sS -X POST "$API/v1/machines/$(cat .vm_id)/exec" -H "$H" -H 'content-type: application/json' \
    -d "{\"command\":[\"tail\",\"-n\",\"${2:-40}\",\"/workspace/watch.log\"]}" | jq -r .stdout; exit 0
fi
[ -f .vm_id ] && { echo "Already up: $(cat .vm_id). Run ./down.sh first."; exit 1; }
[ -n "$ALLOWED_SENDERS" ] || echo "warning: ALLOWED_SENDERS is empty, so every email will be skipped"

SITE_HOST=$(echo "$SITE_URL" | sed -E 's#https?://([^/]+).*#\1#')
ALLOW="registry.smolmachines.com pypi.org files.pythonhosted.org api.openai.com api.notte.cc app.traceroot.ai api.primitive.dev api.resend.com $SITE_HOST"
IMAGE=library/python:3.12-slim; TTL=${TTL:-43200}
GIT_REF=$(git rev-parse --short HEAD 2>/dev/null)$(git diff --quiet HEAD -- . 2>/dev/null || echo -dirty)

# cred <name> <env var in VM> <host> : value on stdin, never echoed
cred() {
  jq -Rsc --arg h "$3" --arg v "$2" '{value: (. | rtrimstr("\n")), hosts: [$h], envVar: $v}' \
    | curl -sS -o /dev/null -w '%{http_code}' -X PUT "$API/v1/credentials/$1" -H "$H" -H 'content-type: application/json' --data-binary @-
}
prim_token() { primitive emails list --recipient "$INBOX" --limit 1 --json >/dev/null 2>&1 || true; jq -r .access_token ~/.config/primitive/credentials.json; }

echo "[up] credentials:" \
  "openai $(printf %s "$OPENAI_API_KEY" | cred mn-openai OPENAI_API_KEY api.openai.com)" \
  "notte $(printf %s "$NOTTE_API_KEY" | cred mn-notte NOTTE_API_KEY api.notte.cc)" \
  "traceroot $(printf %s "$TRACEROOT_API_KEY" | cred mn-traceroot TRACEROOT_API_KEY app.traceroot.ai)" \
  "primitive $(prim_token | cred mn-primitive PRIMITIVE_TOKEN api.primitive.dev)" \
  "resend $(printf %s "${RESEND_API_KEY:-}" | cred mn-resend RESEND_API_KEY api.resend.com)"

BODY=$(jq -n --arg img "$IMAGE" --argjson ttl "$TTL" --arg allow "$ALLOW" --arg s "$SITE_URL" --arg m "${OPENAI_MODEL:-gpt-6.1-terra}" \
  --arg g "${GUARD:-on}" --arg rl "${RUN_LABEL:-live}" --arg as "$ALLOWED_SENDERS" --arg inbox "$INBOX" --arg gr "$GIT_REF" \
  --arg rs "$([ -n "${RESEND_API_KEY:-}" ] && echo 1)" --arg rf "${RESEND_FROM:-MatchaNotté <events@send.yunavero.com>}" --arg fw "${FORM_WAIT:-3600}" --arg iw "${INVOICE_WAIT:-3600}" \
  '{source:{type:"image",reference:$img},start:true,ttlSeconds:$ttl,
    network:{mode:"allowCidrs",cidrs:[],hosts:($allow|split(" "))},
    credentials:(["mn-openai","mn-notte","mn-traceroot","mn-primitive"] + (if $rs == "" then [] else ["mn-resend"] end)),
    env:{SITE_URL:$s,OPENAI_MODEL:$m,GUARD:$g,RUN_LABEL:$rl,ALLOWED_SENDERS:$as,INBOX:$inbox,EVERY:"5",RESEND_FROM:$rf,TRACEROOT_GIT_REF:$gr,
         FORM_WAIT:$fw,INVOICE_WAIT:$iw,SMOL_IMAGE:$img,SMOL_TTL:($ttl|tostring),SMOL_NETWORK:"allowlist, \($allow|split(" ")|length) hosts",
         REQUESTS_CA_BUNDLE:"/run/smolvm/ca-bundle.pem",DISABLE_TELEMETRY:"true",PIP_ROOT_USER_ACTION:"ignore",PYTHONUNBUFFERED:"1"}}')
CREATED=$(curl -sS -X POST $API/v1/machines -H "$H" -H 'content-type: application/json' -d "$BODY")
ID=$(echo "$CREATED" | jq -r .id)
[ "$ID" != null ] || { echo "create failed: $CREATED"; exit 1; }
echo "$ID" > .vm_id
echo "[up] machine $ID, egress allowlist: $(echo "$CREATED" | jq -c '.network.hosts // .network')"

# Mail already in the inbox is not new: mark it handled so only email that arrives from now on is picked up.
SEED=$(mktemp); primitive emails list --recipient "$INBOX" --limit 100 --json 2>/dev/null | jq -c '[(if type == "array" then . else (.data // .emails) end)[].id]' > "$SEED"
[ -f .replied.json ] || echo '[]' > .replied.json
for f in requirements.txt agent.py vm_watch.py; do curl -sS -X PUT --data-binary @"$f" "$API/v1/machines/$ID/files/workspace/$f" -H "$H"; done
curl -sS -X PUT --data-binary @"$SEED" "$API/v1/machines/$ID/files/workspace/handled.json" -H "$H"
curl -sS -X PUT --data-binary @.replied.json "$API/v1/machines/$ID/files/workspace/replied.json" -H "$H"
[ -f emails/autopilot.json ] && curl -sS -X PUT --data-binary @emails/autopilot.json "$API/v1/machines/$ID/files/workspace/autopilot.json" -H "$H"
x() { curl -sS -X POST "$API/v1/machines/$ID/exec" -H "$H" -H 'content-type: application/json' -d "$(jq -nc --arg c "$1" '{command:["sh","-c",$c]}')"; }
echo "[up] installing requirements"
x "cd /workspace && pip install -q --disable-pip-version-check -r requirements.txt" | jq -r 'select(.exitCode != 0) | .stderr'
# a resumable exec owned by the machine (a plain exec's processes end when the call returns), alive for the VM's TTL
curl -sS -X POST "$API/v1/machines/$ID/execs" -H "$H" -H 'content-type: application/json' \
  -d "$(jq -nc --arg id "$ID" --argjson t "$TTL" '{execId:"inbox-watcher",timeoutSeconds:$t,cwd:"/workspace",env:{SMOL_MACHINE_ID:$id},
        command:["sh","-c","python vm_watch.py >> watch.log 2>&1"]}')" | jq -r '"[up] watcher exec \(.execId // .id // "?"): \(.status // .state // (.done|tostring) // "started")"' 

# keep the Primitive credential fresh while the VM is up: the CLI login lasts ~15 min and renews only near expiry,
# so check every 10 s and push the token to smol whenever it changed (a running VM sees the new value at once)
( LAST=""; while sleep 10; do [ -f .vm_id ] || exit 0; T=$(prim_token); [ -n "$T" ] && [ "$T" != "$LAST" ] || continue
    [ "$(printf %s "$T" | cred mn-primitive PRIMITIVE_TOKEN api.primitive.dev)" = 200 ] && LAST="$T"; done ) > /dev/null 2>&1 &
echo $! > .vm_refresh.pid
sleep 6
echo "[up] watcher log:"; x "tail -5 /workspace/watch.log" | jq -r .stdout
echo "[up] more log: ./up.sh logs · stop: ./down.sh"
