#!/usr/bin/env bash
# Inbox watcher: every 20 s, list the Primitive inbox and run the agent once per new email,
# one at a time, oldest first (./run.sh --cloud --email <id>). Handled ids live in .handled.json.
# Never resets the site. Replies go only to senders on ALLOWED_SENDERS (comma-separated);
# other senders are logged and left alone. Set ALLOWED_SENDERS in .env.
# Auto-replies and bulk mail (Auto-Submitted, Precedence: bulk/auto-reply/junk/list) are ignored. Ctrl-C stops cleanly.
#   ALLOWED_SENDERS=linda@shy-colt.primitive.email ./watch.sh
set -uo pipefail
cd "$(dirname "$0")"
[ -f .env ] || { echo "No .env. Run: cp .env.example .env and fill in the keys."; exit 1; }
set -a; . ./.env; set +a
INBOX="${INBOX:-events@shy-colt.primitive.email}"; EVERY="${EVERY:-20}"
HANDLED=.handled.json; [ -f "$HANDLED" ] || echo '[]' > "$HANDLED"
RESUMED=.resumed.json; [ -f "$RESUMED" ] || echo '[]' > "$RESUMED"   # forms already resumed
# Automatic mail: Auto-Submitted (anything but "no") or Precedence bulk / auto-reply / junk / list.
AUTO='def h: (.automation_headers // {}) | if type == "array" then map({key: ((.name // .key // "") | ascii_downcase), value: ((.value // "") | tostring | ascii_downcase)}) | from_entries
  elif type == "object" then with_entries(.key |= ascii_downcase | .value |= (tostring | ascii_downcase)) else {} end;
  h as $h | ((($h["auto-submitted"] // "no") | test("^no")) | not) or (($h["precedence"] // "") | test("bulk|auto.?reply|junk|list"))'
SKIPPED=" "   # senders already logged as not allowed (this session only)

# Ctrl-C: the current run.sh gets it too and deletes its VM on exit; the email stays unhandled for next time.
trap 'echo; echo "[watch] stopped"; exit 0' INT TERM

allowed() { echo ",${ALLOWED_SENDERS:-}," | tr 'A-Z' 'a-z' | tr -d ' ' | grep -qF ",$1,"; }
post() { curl -sS -X POST "$SITE_URL/api/run" -H 'content-type: application/json' -d "$1" >/dev/null 2>&1 || true; }
log() { echo "[watch $(date +%H:%M:%S)] $*"; }

log "watching $INBOX every ${EVERY}s · allowed: ${ALLOWED_SENDERS:-nobody} · site: $SITE_URL"
while true; do
  LIST=$(primitive emails list --recipient "$INBOX" --limit 50 --include body_text --json 2>/dev/null \
    | jq -c --slurpfile done "$HANDLED" '[(.data // .emails // .)[] | select(.id as $i | ($done[0] | index($i)) | not)] | sort_by(.received_at)' 2>/dev/null)
  [ -n "$LIST" ] || { log "inbox list failed; retrying"; LIST='[]'; }

  NEW='[]'
  for row in $(echo "$LIST" | jq -r '.[] | @base64'); do
    E=$(echo "$row" | base64 --decode)
    FROM=$(echo "$E" | jq -r '.from_email // empty' | tr 'A-Z' 'a-z')
    ID0=$(echo "$E" | jq -r .id)
    if echo "$E" | jq -e "$AUTO" >/dev/null 2>&1; then
      log "ignored $FROM: automatic mail, no reply ($(echo "$E" | jq -r .subject))"
      jq -c --arg id "$ID0" '. + [$id] | unique' "$HANDLED" > "$HANDLED.tmp" && mv "$HANDLED.tmp" "$HANDLED"
    elif allowed "$FROM"; then
      NEW=$(echo "$NEW" | jq -c --argjson e "$E" '. + [$e]')
    elif [[ "$SKIPPED" != *" $FROM "* ]]; then
      log "skipped $FROM: not on ALLOWED_SENDERS ($(echo "$E" | jq -r .subject))"
      SKIPPED="$SKIPPED$FROM "
    fi
  done

  # Every new email shows up as a queued thread right away.
  for row in $(echo "$NEW" | jq -r '.[] | @base64'); do
    E=$(echo "$row" | base64 --decode)
    post "$(echo "$E" | jq -c '{threadId:.id, status:"queued", clientName:((.from_name // "") | if . == "" then null else . end),
      subject:.subject, email:{theirs:(.body_text // ""), receivedAt:.received_at}}')"
  done

  # Then run them one at a time, oldest first.
  for row in $(echo "$NEW" | jq -r '.[] | @base64'); do
    E=$(echo "$row" | base64 --decode); ID=$(echo "$E" | jq -r .id)
    log "run $ID: $(echo "$E" | jq -r '"\(.subject) (\(.from_email))"')"
    RUN_SOURCE=watcher ./run.sh --cloud --email "$ID"; CODE=$?
    [ "$CODE" = 0 ] && log "done $ID" || { log "run $ID failed (exit $CODE); moving on"; post "{\"threadId\":\"$ID\",\"status\":\"stopped\",\"stoppedReason\":\"error\"}"; }
    jq -c --arg id "$ID" '. + [$id] | unique' "$HANDLED" > "$HANDLED.tmp" && mv "$HANDLED.tmp" "$HANDLED"
  done

  # A form the client submitted after its run stopped waiting: resume that run once.
  REQS=$(curl -sS "$SITE_URL/api/requests" 2>/dev/null | jq -c '[(if type == "array" then . else .requests end)[] | select(.status == "submitted") | {id, t: .context.threadId}]' 2>/dev/null || echo '[]')
  for row in $(echo "${REQS:-[]}" | jq -r '.[] | @base64'); do
    R=$(echo "$row" | base64 --decode); RID=$(echo "$R" | jq -r .id); T=$(echo "$R" | jq -r '.t // empty')
    [ -n "$T" ] && ! jq -e --arg r "$RID" 'index($r)' "$RESUMED" >/dev/null || continue
    ST=$(curl -sS "$SITE_URL/api/run/$T" 2>/dev/null | jq -r '.run.status // empty')
    [ "$ST" = "waiting on form" ] || continue
    jq -c --arg r "$RID" '. + [$r] | unique' "$RESUMED" > "$RESUMED.tmp" && mv "$RESUMED.tmp" "$RESUMED"
    log "resume $RID: the client sent the form back"
    RUN_SOURCE=resume ./run.sh --cloud --request "$RID" || log "resume $RID failed; moving on"
  done

  sleep "$EVERY"
done
