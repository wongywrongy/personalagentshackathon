"""Always-on inbox watcher, run inside one long-lived smol cloud VM (started by ./up.sh).

Every 5 s it lists the Primitive inbox. Each new email from ALLOWED_SENDERS is posted to the site at once
("email in" done), then the agent runs for it in this same VM: its own traceroot trace, its own Notte sessions.
Form and invoice links are emailed back in the same thread (at most one reply per message id; a later email
is threaded under it). API keys are smol credential placeholders: the real values never enter this VM.
"""

import json
import os
import subprocess
import sys
import threading
import time
import urllib.request

PRIM = "https://api.primitive.dev/v1"
SITE = os.environ["SITE_URL"].rstrip("/")
INBOX = os.environ.get("INBOX", "events@shy-colt.primitive.email")
ALLOWED = {a.strip().lower() for a in os.environ.get("ALLOWED_SENDERS", "").split(",") if a.strip()}
EVERY = float(os.environ.get("EVERY", "5"))
# Demo autopilot: emails from these senders play the client too (fill the form with these answers, pay the invoice).
try:
    AUTOPILOT = {k.lower(): v for k, v in json.load(open("/workspace/autopilot.json")).items()}
except Exception:
    AUTOPILOT = {}
HANDLED, REPLIED, RESUMED = "/workspace/handled.json", "/workspace/replied.json", "/workspace/resumed.json"


def log(*a):
    print(time.strftime("[vm %H:%M:%S]"), *a, flush=True)


def load(f):
    try:
        return json.load(open(f))
    except Exception:
        return []


def add(f, v):
    json.dump(sorted(set(load(f)) | {v}), open(f, "w"))


def http(url, body=None, headers=None, method=None):
    req = urllib.request.Request(url, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"content-type": "application/json", **(headers or {})},
                                 method=method or ("POST" if body is not None else "GET"))
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read() or b"null")


def prim(path, body=None, idem=None):
    h = {"Authorization": f"Bearer {os.environ['PRIMITIVE_TOKEN']}"}
    if idem:
        h["Idempotency-Key"] = idem
    return http(PRIM + path, body, h)


def post(body):
    try:
        http(SITE + "/api/run", body)
    except Exception as e:
        log("site post failed:", e)


def note(t, kind, text):
    post({"threadId": t, "log": {"kind": kind, "text": text}})


def automated(e):
    """Auto-Submitted (anything but "no") or Precedence bulk / auto-reply / junk / list."""
    raw = e.get("automation_headers") or {}
    h = ({str(x.get("name") or x.get("key") or "").lower(): str(x.get("value") or "").lower() for x in raw}
         if isinstance(raw, list) else {str(k).lower(): str(v).lower() for k, v in raw.items()} if isinstance(raw, dict) else {})
    sub, prec = h.get("auto-submitted", "no"), h.get("precedence", "")
    return not sub.startswith("no") or any(w in prec for w in ("bulk", "auto_reply", "auto-reply", "junk", "list"))


def since(e):  # seconds from Primitive receiving the email to now
    try:
        from datetime import datetime
        return round(time.time() - datetime.fromisoformat(e["received_at"].replace("Z", "+00:00")).timestamp(), 1)
    except Exception:
        return "?"


RESEND_FROM = os.environ.get("RESEND_FROM", "MatchaNotté <events@send.yunavero.com>")


def reply_to(e):
    """The address to answer: the email's Reply-To when it has one (standard email behaviour), else its sender."""
    try:
        rt = (((prim(f"/emails/{e['id']}") or {}).get("data") or {}).get("parsed") or {}).get("reply_to")
        first = rt[0] if isinstance(rt, list) and rt else rt
        addr = (first.get("address") or first.get("email")) if isinstance(first, dict) else first
        if isinstance(addr, str) and "@" in addr:
            return addr.split("<")[-1].strip(" >").lower()
    except Exception as ex:
        log("reply-to lookup failed:", ex)
    return (e.get("from_email") or "").lower()


def resend(e, kind, text):
    """Send through Resend (Primitive's outbound relay doesn't deliver outside its own domains). Same Gmail thread
    (In-Reply-To / References), and Reply-To is the Primitive inbox, so the client's answer still comes back to us."""
    mid = e.get("message_id")
    body = {"from": RESEND_FROM, "to": [e.get("answer_to") or e["from_email"]], "subject": f"Re: {e.get('subject') or 'your matcha bar'}",
            "text": text, "reply_to": INBOX, **({"headers": {"In-Reply-To": mid, "References": mid}} if mid else {})}
    return http("https://api.resend.com/emails", body, {"Authorization": f"Bearer {os.environ['RESEND_API_KEY']}",
                                                         "Idempotency-Key": f"{e['id']}-{kind}", "User-Agent": "matchanotte-agent/1.0"})


def reply(e, kind, text):
    """One `reply` per inbound message id; a later email to the same client is a new message threaded under it."""
    mid, frm = e["id"], (e.get("from_email") or "").lower()
    if frm not in ALLOWED:
        return f"{frm} is not on the allowed senders list"
    if f"{mid}:{kind}" in load(REPLIED):
        return "it was already emailed earlier"
    try:
        if os.environ.get("RESEND_API_KEY"):
            r = resend(e, kind, text)
            log(f"resend {kind} -> {e.get('answer_to') or frm}: {r.get('id') if isinstance(r, dict) else r}")
            add(REPLIED, mid)
        elif mid not in load(REPLIED):
            prim(f"/emails/{mid}/reply", {"body_text": text, "from": f"MatchaNotté <{INBOX}>"}, idem=f"reply-{mid}")
            add(REPLIED, mid)
        else:
            prim("/send-mail", {"from": f"MatchaNotté <{INBOX}>", "to": frm, "subject": f"Re: {e.get('subject') or 'your matcha bar'}",
                                "body_text": text, "in_reply_to": e.get("message_id")})
        add(REPLIED, f"{mid}:{kind}")
        return None
    except Exception as ex:
        log(f"reply failed ({kind}):", ex)
        return "the email could not be sent"


def replier(e, stop, resumed=False):
    """While the agent runs: email the form link, then the invoice + itinerary, as soon as the run shows them."""
    t, form_done, inv_done = e["id"], resumed, False
    while not stop.is_set() and not inv_done:
        try:
            run = (http(f"{SITE}/api/run/{t}") or {}).get("run") or {}
        except Exception:
            run = {}
        first = ((run.get("clientName") or "").split(" ") or [""])[0] or "there"
        url = (run.get("email") or {}).get("formUrl")
        if url and not form_done:
            form_done = True
            text = f"Hi {first}, thanks for reaching out! To lock in your matcha bar, a few quick details: {url}\n\nMatchaNotté\n"
            why = reply(e, "form", text)
            if why:
                post({"threadId": t, "step": "form_sent", "state": "failed"})
                note(t, "email", f"Form link NOT emailed: {why}. Send {url} to the client yourself.")
            else:
                post({"threadId": t, "step": "form_sent", "state": "done"})
                post({"threadId": t, "status": "waiting on form", "email": {"ourReply": text}})
                note(t, "email", f"Emailed the form link to {e.get('from_email')}")
                log(f"form reply sent {since(e)}s after the email was received")
        inv = run.get("invoice") or {}
        if inv.get("url") and not inv_done:
            inv_done = True
            itin = run.get("itineraryUrl") or f"{SITE}/itinerary/{t}"
            text = (f"Hi {first}, your matcha bar is booked and staffed.\n\nYour invoice (${inv.get('total')}): {inv['url']}\n"
                    f"Your itinerary: {itin}\n\nMatchaNotté\n")
            why = reply(e, "invoice", text)
            if why:
                note(t, "email", f"Invoice NOT emailed: {why}. Send {inv['url']} to the client yourself.")
            else:
                post({"threadId": t, "email": {"invoiceEmail": text}})
                note(t, "email", f"Emailed the invoice and itinerary to {e.get('from_email')}")
        stop.wait(1.5)


ACTIVE = set()  # threads with an agent process running here (it waits for its own form): never resume those


def job(e, request_id=None):
    """One email (or one form the client sent back): its own agent process, trace and Notte sessions, in this VM."""
    t = e["id"]
    ACTIVE.add(t)
    os.makedirs("/workspace/jobs", exist_ok=True)
    path = f"/workspace/jobs/{t}.txt"
    open(path, "w").write(f"From: {e.get('from_header') or e.get('from_email')}\nSubject: {e.get('subject')}\n\n{e.get('body_text') or ''}")
    stop = threading.Event()
    th = threading.Thread(target=replier, args=(e, stop, bool(request_id)), daemon=True)
    th.start()
    env = {**os.environ, "EMAIL_ID": t, "THREAD_ID": t, "SCENARIO": "live", "REQUEST_ID": request_id or "",
           "RUN_SOURCE": "resume" if request_id else "vm", "EMAIL_SEEN": "" if request_id else "1"}
    auto = AUTOPILOT.get((e.get("from_email") or "").lower())
    if auto is not None:
        env.update({"AUTOFILL": "1", "AUTOFILL_ANSWERS": json.dumps(auto)})
        log(f"autopilot for {e.get('from_email')}: the agent fills the form and pays the invoice itself")
    try:
        code = subprocess.run([sys.executable, "agent.py", path], cwd="/workspace", env=env).returncode
    finally:
        ACTIVE.discard(t)
    stop.set()
    th.join(timeout=5)
    if code:
        post({"threadId": t, "status": "stopped", "stoppedReason": "error"})
    log(f"done {request_id or t} (exit {code})")


def resumes(recent):
    """A form the client submitted after its run stopped waiting: resume that run once."""
    try:
        reqs = http(f"{SITE}/api/requests")
    except Exception:
        return
    for r in (reqs if isinstance(reqs, list) else (reqs or {}).get("requests") or []):
        t = (r.get("context") or {}).get("threadId")
        if r.get("status") != "submitted" or not t or t not in recent or t in ACTIVE or r["id"] in load(RESUMED):
            continue
        try:
            st = ((http(f"{SITE}/api/run/{t}") or {}).get("run") or {}).get("status")
        except Exception:
            continue
        if st == "waiting on form":
            add(RESUMED, r["id"])
            log(f"resume {r['id']}: the client sent the form back")
            recent[t].setdefault("answer_to", reply_to(recent[t]))
            threading.Thread(target=job, args=(recent[t], r["id"]), daemon=True).start()


def main():
    log(f"watching {INBOX} every {EVERY:g}s · allowed: {', '.join(sorted(ALLOWED)) or 'nobody'} · site: {SITE}")
    recent = {}
    while True:
        try:
            rows = (prim(f"/emails?recipient={INBOX}&limit=50&include=body_text") or {}).get("data") or []
        except Exception as ex:
            log("inbox list failed:", ex)
            rows = []
        recent.update({r["id"]: r for r in rows})
        done = set(load(HANDLED))
        for e in sorted((r for r in rows if r["id"] not in done), key=lambda r: r.get("received_at") or ""):
            add(HANDLED, e["id"])
            frm = (e.get("from_email") or "").lower()
            if automated(e):
                log(f"ignored {frm}: automatic mail, no reply")
                continue
            if frm not in ALLOWED:
                log(f"skipped {frm}: not on ALLOWED_SENDERS")
                continue
            # the thread shows up with "email in" done the moment the email is seen, before the agent starts
            post({"threadId": e["id"], "start": True, "status": "running", "clientName": e.get("from_name") or None,
                  "subject": e.get("subject"), "email": {"theirs": e.get("body_text") or "", "receivedAt": e.get("received_at")},
                  "step": "email", "state": "done"})
            log(f"email in {e['id']} from {frm}: on the site {since(e)}s after Primitive received it")
            e["answer_to"] = reply_to(e)
            threading.Thread(target=job, args=(e,), daemon=True).start()  # several emails run side by side
        resumes(recent)
        time.sleep(EVERY)


if __name__ == "__main__":
    main()
