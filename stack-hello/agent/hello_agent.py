"""Hello-world for the hackathon stack.

One run touches all three tools:
  * smol machines: this script runs inside a microVM (run.sh starts it).
  * Notte: drives a cloud browser to a page and reads it back.
  * OpenAI: the model reads the page (auto-traced by traceroot).
  * traceroot: every step below is a span in one trace you can replay.
"""

import os
import platform
import socket
import time

import traceroot
from traceroot import observe, update_current_span, update_current_trace

SPEND_CAP_USD = 50.00          # hard cap: the agent may never pay more than this
NOTTE_PRICE_PER_HOUR = 0.05    # rough estimate, used only for the cost field
TARGET_URL = os.environ.get("TARGET_URL", "https://example.com")
OPENAI_MODEL = os.environ.get("OPENAI_MODEL", "gpt-6-luna")


@observe(name="sandbox_check", type="tool")
def sandbox_check() -> dict:
    """Prove where we are running. Inside smolvm the kernel and hostname are the VM's."""
    info = {
        "in_smolvm": os.environ.get("IN_SMOLVM") == "1",
        "hostname": socket.gethostname(),
        "kernel": platform.release(),
        "machine": platform.machine(),
    }
    print(f"[sandbox] {info}")
    return info


@observe(name="spend_guard", type="tool")
def spend_guard(payee: str, amount_usd: float) -> dict:
    """Fake-money guard: refuses anything over the hard cap. No real payment happens."""
    allowed = amount_usd <= SPEND_CAP_USD
    decision = {"payee": payee, "amount_usd": amount_usd, "cap_usd": SPEND_CAP_USD, "allowed": allowed}
    print(f"[guard] {decision}")
    return decision


@observe(name="browse", type="tool")
def browse(url: str) -> dict:
    """Open a Notte cloud browser, go to the page, and read it back."""
    from notte_sdk import NotteClient

    client = NotteClient()  # reads NOTTE_API_KEY
    start = time.monotonic()
    try:
        with client.Session(open_viewer=False) as session:
            print(f"[notte] session {session.session_id}")
            session.execute(type="goto", url=url)
            text = session.scrape(only_main_content=True)
            text = str(text)
            print(f"[notte] scraped {len(text)} chars: {text[:120]!r}")
            return {"session_id": session.session_id, "url": url, "page_text": text[:2000]}
    finally:
        hours = (time.monotonic() - start) / 3600
        update_current_span(cost=round(hours * NOTTE_PRICE_PER_HOUR, 6))


@observe(name="understand_page", type="span")
def understand_page(page_text: str) -> str:
    """Ask the OpenAI model what the page is. The LLM call shows up as its own span."""
    from openai import OpenAI

    resp = OpenAI().chat.completions.create(  # reads OPENAI_API_KEY
        model=OPENAI_MODEL,
        messages=[
            {"role": "system", "content": "You are a careful personal agent. Answer in one sentence."},
            {"role": "user", "content": f"What is this web page for?\n\n{page_text[:2000]}"},
        ],
    )
    answer = resp.choices[0].message.content.strip()
    print(f"[openai] {OPENAI_MODEL}: {answer}")
    return answer


@observe(name="hello_stack_agent", type="agent")
def run() -> dict:
    update_current_trace(tags=["hello-world", "smolvm", "notte"])
    where = sandbox_check()
    page = browse(TARGET_URL)
    summary = understand_page(page["page_text"])
    ok = spend_guard("Demo Utility Co", 42.00)
    blocked = spend_guard("Demo Utility Co", 420.00)
    return {
        "trace_id": traceroot.get_current_trace_id(),
        "sandbox": where,
        "notte_session": page["session_id"],
        "page_summary": summary,
        "guard_allowed_42_then_420": [ok["allowed"], blocked["allowed"]],
    }


if __name__ == "__main__":
    missing = [k for k in ("NOTTE_API_KEY", "TRACEROOT_API_KEY", "OPENAI_API_KEY") if not os.environ.get(k)]
    if missing:
        raise SystemExit(f"Missing env vars: {', '.join(missing)} (fill in .env)")
    traceroot.initialize(integrations=[traceroot.Integration.OPENAI])
    try:
        result = run()
        print(f"[done] {result}")
    finally:
        traceroot.flush()
        traceroot.shutdown()
