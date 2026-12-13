# stack-hello: smol machines + Notte + traceroot (+ OpenAI) in one run

A minimal agent that proves the hackathon stack works end to end:

| Tool | What the hello-world does |
|---|---|
| smol machines | `run.sh` boots a `python:3.12-slim` microVM. The VM can reach only PyPI, `api.notte.cc` and `app.traceroot.ai`. The repo is mounted read-only. |
| Notte | `browse()` opens a Notte cloud browser, goes to `TARGET_URL` (default example.com) and scrapes it. |
| OpenAI | `understand_page()` asks the model (`OPENAI_MODEL`, default `gpt-6-luna`) what the page is for. Paid from the team's $100 credits; one run costs well under a cent. |
| traceroot | Every step is a span (`hello_stack_agent` > `sandbox_check`, `browse`, `understand_page` + its OpenAI call, `spend_guard` x2) in one trace. |

`spend_guard` is a fake-money placeholder for the hard spending cap ($50). It allows $42 and refuses $420. No real payment happens.

## Setup (Apple Silicon Mac, or Linux with /dev/kvm)

```bash
brew install smol-machines/tap/smolvm   # Linux: curl -sSL https://smolmachines.com/install.sh | bash
smolvm machine run --net --image alpine -- uname -a   # sanity check: prints a Linux kernel
cp .env.example .env                    # then fill in NOTTE_API_KEY, TRACEROOT_API_KEY, OPENAI_API_KEY
./run.sh                                # inside the microVM
./run.sh --local                        # same agent on the host (needs Python 3.11+), for debugging
```

Keys:
- `NOTTE_API_KEY`: https://console.notte.cc
- `TRACEROOT_API_KEY`: from your traceroot workspace at https://app.traceroot.ai
- `OPENAI_API_KEY`: the team's OpenAI account (platform.openai.com > API keys)

## What success looks like

```
[sandbox] {'in_smolvm': True, 'hostname': ..., 'kernel': '...', 'machine': 'aarch64'}
[notte] session <id>
[notte] scraped N chars: 'Example Domain ...'
[openai] gpt-6-luna: This page is a placeholder domain for examples ...
[guard] {... 'amount_usd': 42.0, 'allowed': True}
[guard] {... 'amount_usd': 420.0, 'allowed': False}
[done] {'trace_id': '...', ...}
```

Then open traceroot > Tracing > Traces and find `hello_stack_agent`. The Notte session also has a replay in the Notte console.

## Next steps toward the real demo
- Point `TARGET_URL` at the test site for the chore (bill / membership / dispute) and replace `browse()` with real steps (`session.act(...)`).
- Make `spend_guard` the only path to the pay button, so the cap shows up in the trace.
- Optional: use smolvm `--credential` substitution so the keys never enter the VM.
- Benchmark (guide 05): `uv tool install --python 3.12 "harbor==0.27.0" --with "git+https://github.com/traceroot-ai/traceroot-harbor.git" --with-executables-from traceroot-harbor`, then run personal-agent-bench with `--plugin traceroot`.
