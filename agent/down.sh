#!/usr/bin/env bash
# Stop the always-on inbox VM started by ./up.sh: stop the token refresher, delete the machine, delete its credentials.
set -uo pipefail
cd "$(dirname "$0")"
set -a; . ./.env; set +a
API=https://api.smolmachines.com; H="Authorization: Bearer $SMOL_CLOUD_TOKEN"
[ -f .vm_refresh.pid ] && { kill "$(cat .vm_refresh.pid)" 2>/dev/null; rm -f .vm_refresh.pid; }
if [ -f .vm_id ]; then
  ID=$(cat .vm_id)
  # keep the VM's reply ledger so ./run.sh never replies twice to a message the VM already answered
  curl -sS -X POST "$API/v1/machines/$ID/exec" -H "$H" -H 'content-type: application/json' -d '{"command":["cat","/workspace/replied.json"]}' \
    | jq -c '(.stdout | fromjson? // []) as $vm | $vm' > .vm_replied.tmp 2>/dev/null \
    && [ -s .vm_replied.tmp ] && jq -c -s 'add | unique' .replied.json .vm_replied.tmp > .replied.tmp 2>/dev/null && mv .replied.tmp .replied.json
  rm -f .vm_replied.tmp .replied.tmp
  curl -sS -o /dev/null -X DELETE "$API/v1/machines/$ID" -H "$H"
  echo "[down] machine $ID deleted (GET after delete -> $(curl -sS -o /dev/null -w '%{http_code}' "$API/v1/machines/$ID" -H "$H"))"
  rm -f .vm_id
else
  echo "[down] no .vm_id: no VM to stop"
fi
for c in mn-openai mn-notte mn-traceroot mn-primitive mn-resend; do curl -sS -o /dev/null -X DELETE "$API/v1/credentials/$c" -H "$H"; done
echo "[down] credentials removed"
