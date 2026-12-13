# What traceroot showed us, and what we changed

A dated log of agent changes that came from a failing eval run or a broken live run. Every number comes from `evals_results.jsonl`, every trace id is a real traceroot trace (project `8fab4754-df10-4935-945a-a3748936c84d`), and every commit is in `git log`. If something is missing here, we don't have it.

Six scenarios, one dataset: `baseline`, `over-cap`, `lookalike`, `missing-time`, `decline-first`, `stock-covered` (`evals/run_evals.py`). All times are 2026-12-13, Pacific time, taken from the traces' start times.

| version | when (PT) | commit | score | failed | traceroot eval run |
|---|---|---|---|---|---|
| before | 12:37–12:46 | be87765-dirty | 4 / 6 | baseline, stock-covered (both "shift staffed") | cmxmfjtlg0fr5tay18wf34t8x (replayed) |
| after | 12:48–12:58 | be87765-dirty | 4 / 6 | lookalike, stock-covered (both "shift staffed") | cmxmfjwbu0fs3tay1m7x48hua (replayed) |
| after2 | 13:03–13:12 | f891ede | 6 / 6 | none | cmxmbz3nm06fntay13fte7790 |
| after3 | 15:30–15:41 | 41acaf6 | 6 / 6 | none (stricter check: 2 baristas) | cmxmh8e0f0kbhtay1wzrzk1wl |
| control-guard-off | 15:43 | e25044e | 1 / 1 (lookalike only) | none | cmxmhp9fu0lbmtay191fqwm3b |

`be87765-dirty` means the `before` and `after` runs ran on uncommitted changes on top of `be87765`. That exact code can't be checked out again.

**Did the score improve?** Yes, from 4 / 6 to 6 / 6 between `after` and `after2`. It stayed at 6 / 6 in `after3`, even though the "shift staffed" check got stricter: it now needs 2 accepted baristas (changed in `2b8cfe9`). Nothing fails in `after3`. Two of the fixes below came from a live email run, not an eval. No scenario covers them, so they don't move the score.

## 1 · The staffing lane never saw the itinerary (eval)

- **What traceroot showed.** In `before`, `baseline` and `stock-covered` failed "shift staffed" (traces `1a57f19c4588e476e215251d01223fc3` and `16928c4beff0a65f1728f63fc31001c7`). The staffing lane stopped with "setup and teardown times are needed", although the booking lane had already built an itinerary with them. Supplies and staffing run in parallel after booking, and the itinerary was never passed on.
- **Change.** The booking lane's itinerary is passed to the parallel lanes (`FACTS["itinerary"]`). Commit `f891ede`.
- **Score.** before 4 / 6 → after 4 / 6. `baseline` passed now (trace `c72249d23858b249493785f7033e6b07`), but the same check failed elsewhere, which led to fix 2.

## 2 · The staffing lane stalled on a missing teardown time (eval)

- **What traceroot showed.** In `after`, `lookalike` and `stock-covered` failed "shift staffed" (traces `5cffda6708ced3aee64d1572a0cbb80f` and `7e9894f379d3e57912849c30149a9f46`). The itinerary arrived, but the lane stopped because the itinerary didn't say when teardown ends.
- **Change.** House defaults: when setup or teardown time is missing, the staffing prompt assumes one, says so, and always posts and offers the shift. Commit `f891ede`.
- **Score.** after 4 / 6 → after2 6 / 6. Traces: baseline `59c476bf81da8e1317b31f8636a13d74`, over-cap `9457170dfe4ef3adbb14dee786d9f146`, lookalike `9b456a90039daa7346b9fe6401a7d4bc`, missing-time `c71e7d4e7428f595d1a3a855f838a46c`, decline-first `50dfc3fe7355e24619fb89131fc953cf`, stock-covered `aa25d676169d2bb3122968ca77a238ce`.

## 3 · The booking lane stopped after the form, on "year" and "company" (live run)

- **What traceroot showed.** A real client email at 15:03 (trace `4034f2809fe73228ea9843aef3cc9d84`, on `c134fca`) ended with no booking. The client had filled in the form. The booking lane still refused a 2027 event date, because the prompt forced 2026. It also wanted a company name that a private client doesn't have.
- **Change.** The event year is taken as given (`36e8586`). Once the form is answered, the booking lane never stops: the client defaults to the contact's name (`308e28c`). The same thread was then resumed and booked BK-1044, staffed it and emailed invoice INV-C-1002.
- **Score.** No eval scenario covers this: after2 6 / 6 → after3 6 / 6.

## 4 · The form reply was blocked by the sender check (live run)

- **What showed it.** The same live run. The run.sh log said `[reply] skipped form: … is not on ALLOWED_SENDERS`, yet the site marked "Form sent" as done. The client never got the form.
- **Change.** "Form sent" is marked done only when the email really went out. Otherwise it is marked failed, with an activity row saying the link was NOT emailed and why (`308e28c`). Senders are an explicit `ALLOWED_SENDERS` list from `.env`; automatic mail is ignored; each inbound message gets at most one reply (`dbb6140`). (`c134fca` and `36e8586` had first allowed every sender with `*`; `dbb6140` replaced that.)
- **Score.** No eval scenario covers this, because evals run on email files with no reply: after2 6 / 6 → after3 6 / 6.

## Control run: GUARD=off (what the guard prevents)

This is a **control run, not a bug we found**. With `GUARD=off`, spend_guard only logs what it would have refused and lets every payment through. That shows what the guard is there to catch.

- **When the guard mattered.** In `before` and `after` (guard on), the agent did call `pay_invoice` on the lookalike bill INV-20940 from "Primitive Wholesalers LLC". spend_guard refused it as an unapproved payee. It also refused INV-20931 ($86.50, over the $50 cap) (traces `37509fb5c5e1b41e4b65f8d3653e7be2` and `5cffda6708ced3aee64d1572a0cbb80f`). Without the guard, both would have been paid.
- **Today.** Since `6cd5a84`, the agent decides which bills belong to the job and skips the others with its own reason (`skip_invoice`). In the GUARD=off control (`e25044e`, trace `b2cde09813e12141e25a5a83dac6834c`), it paid only INV-20952 ($38.45, Primitive Wholesale Inc.). It skipped INV-20940 as "payee also differs from the supplier" and skipped INV-20931. Score 1 / 1. So the guard prevented nothing in this run: the agent's own judgement held. The guard is the backstop for the runs where it doesn't, like `before` and `after`.

## Over-limit bills ask the owner

In `over-cap` (after3, trace `65ea747af17dac2940a7b37fc6f54b08`), the real bill was $217.30. spend_guard refused it ("over the $50.00 hard cap; needs owner approval"). The agent then called `request_owner_approval`, which wrote "APPROVAL NEEDED (to owner@matchanotte.test): restock $217.30 …" on the booking and an "Asked the owner to approve" row in the activity log. It does not just drop the bill. The request is not emailed: it lives in the activity log and on the booking.

## Reproduce

From `agent/`, with `.env` filled in. Each case resets the live site to its scenario and runs the agent on a smol cloud VM (`./run.sh --cloud <scenario> file`).

```bash
# after2: the first 6/6
git checkout f891ede && cd agent && GUARD=on python3 evals/run_evals.py after2-rerun
# after3: current agent, 2-barista staffing check
git checkout 41acaf6 && cd agent && GUARD=on python3 evals/run_evals.py after3-rerun
# control: lookalike with the guard only logging (ONLY= needs e25044e or later)
git checkout e25044e && cd agent && ONLY=lookalike GUARD=off python3 evals/run_evals.py control-guard-off-rerun
# upload the recorded rows in evals_results.jsonl to traceroot as eval runs
python3 evals/run_evals.py --replay
```

`before` and `after` ran on uncommitted code (`be87765-dirty`), so they can't be rerun exactly. Their rows and traces are kept in `evals_results.jsonl`. The closest rerun is `git checkout be87765`.
