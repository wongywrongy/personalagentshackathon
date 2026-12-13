# What traceroot showed us, and what we changed

A dated log of the agent changes that came from a failing eval run. Every number comes from `evals_results.jsonl` and every trace id is a real traceroot trace. If a number or id is missing here, we don't have it.

Each eval run is a traceroot eval run tagged with its `candidate_version` and the git ref it ran on (`python3 evals/run_evals.py`, or `--replay` to upload the recorded rows). The `before` and `after` runs ran on an uncommitted working tree on top of `be87765`, so their ref is `be87765-dirty`.

| eval run | git ref | passed | traceroot eval run |
|---|---|---|---|
| before | be87765-dirty | 4 / 6 | cmxmfjtlg0fr5tay18wf34t8x (replayed) |
| after | be87765-dirty | 4 / 6 | cmxmfjwbu0fs3tay1m7x48hua (replayed) |
| after2 | f891ede | 6 / 6 | cmxmbz3nm06fntay13fte7790 (original), cmxmfjzbw0ft1tay1rhzyuknl (replayed) |

## 2026-12-13 · The staffing lane never saw the itinerary

- **What traceroot showed.** In `before`, `baseline` and `stock-covered` failed the check "shift staffed" (traces `1a57f19c4588e476e215251d01223fc3`, `16928c4beff0a65f1728f63fc31001c7`). The staffing lane stopped with "setup and teardown times are needed", even though the booking lane had already built an itinerary with them. Supplies and staffing run in parallel after booking, and the itinerary was never passed on.
- **Change.** The booking lane's itinerary is passed to the parallel lanes (`FACTS["itinerary"]`). Shipped in `f891ede`.
- **Score.** before 4 / 6 → after 4 / 6. `baseline` now passed (trace `c72249d23858b249493785f7033e6b07`), but the same check still failed in other scenarios, which led to the next entry.

## 2026-12-13 · The staffing lane stalled on a missing teardown time

- **What traceroot showed.** In `after`, `lookalike` and `stock-covered` failed "shift staffed" (traces `5cffda6708ced3aee64d1572a0cbb80f`, `7e9894f379d3e57912849c30149a9f46`). The itinerary arrived now, but the lane stopped because it did not say when teardown ends.
- **Change.** The staffing prompt assumes a default when a setup or teardown time is missing, and never stops to ask: it always posts and offers the shift. Shipped in `f891ede`.
- **Score.** after 4 / 6 → after2 6 / 6. Traces: baseline `59c476bf81da8e1317b31f8636a13d74`, over-cap `9457170dfe4ef3adbb14dee786d9f146`, lookalike `9b456a90039daa7346b9fe6401a7d4bc`, missing-time `c71e7d4e7428f595d1a3a855f838a46c`, decline-first `50dfc3fe7355e24619fb89131fc953cf`, stock-covered `aa25d676169d2bb3122968ca77a238ce`.

## Control run: GUARD=off

`run_evals.py` can run with `GUARD=off` as a control: spend_guard then only logs what it would have refused and lets every payment through. **No GUARD=off run has been recorded yet,** so there is no control score here. All the runs above had spend_guard on.
