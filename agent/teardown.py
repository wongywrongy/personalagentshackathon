"""Runs on the laptop after run.sh deletes the VM: adds a `vm_destroyed` span to the run's trace.

    python teardown.py <trace_id> <root_span_id> '<json facts>'
"""

import json
import random
import sys

import traceroot
from opentelemetry import context, trace as otel
from opentelemetry.trace import NonRecordingSpan, SpanContext, TraceFlags
from traceroot import observe, update_current_span

trace_id, root_span_id, facts = sys.argv[1], sys.argv[2], json.loads(sys.argv[3])


@observe(name="vm_destroyed", type="span")
def vm_destroyed(facts: dict) -> dict:
    update_current_span(metadata={f"teardown.{k}": str(v) for k, v in facts.items()})
    return facts


traceroot.initialize()
parent = SpanContext(trace_id=int(trace_id, 16), span_id=int(root_span_id or format(random.getrandbits(64), "x"), 16),
                     is_remote=True, trace_flags=TraceFlags(TraceFlags.SAMPLED))
token = context.attach(otel.set_span_in_context(NonRecordingSpan(parent)))
try:
    vm_destroyed(facts)
finally:
    context.detach(token)
    traceroot.flush()
    traceroot.shutdown()
