#!/usr/bin/env bash
# Feed the standing demo emails into the inbox, as real mail: the always-on VM (./up.sh) picks each one up and runs it.
#   ./feed.sh              both: emails/google.txt (complete) and emails/amazon.txt (no time or place, so it gets a form)
#   ./feed.sh amazon       just one
# Each file's From line is the sender (an @shy-colt.primitive.email address, so the reply lands in our own Primitive inbox).
# Set FEED_REPLY_TO in .env to have the agent's replies (form, invoice) go to that address instead (Reply-To).
# Those senders must be on ALLOWED_SENDERS. Read replies with: primitive emails latest --recipient <sender>
set -euo pipefail
cd "$(dirname "$0")"
[ -f .env ] && { set -a; . ./.env; set +a; }
INBOX="${INBOX:-events@shy-colt.primitive.email}"
for name in "${@:-google amazon}"; do
  for n in $name; do
    f="emails/$n.txt"; [ -f "$f" ] || { echo "no $f"; exit 1; }
    FROM=$(sed -n 's/^From: //p' "$f" | head -1); SUBJ=$(sed -n 's/^Subject: //p' "$f" | head -1)
    BODY=$(mktemp); sed '1,/^$/d' "$f" > "$BODY"
    primitive send --from "$FROM" --to "$INBOX" --subject "$SUBJ" --body-file "$BODY" ${FEED_REPLY_TO:+--reply-to "$FEED_REPLY_TO"} --json >/dev/null \
      && echo "[feed] $n: \"$SUBJ\" from $FROM${FEED_REPLY_TO:+, replies to FEED_REPLY_TO}"
    rm -f "$BODY"
  done
done
