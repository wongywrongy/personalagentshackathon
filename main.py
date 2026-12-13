"""Personal agent — starter entry point.

Run with:  ./.venv/bin/python main.py "your task here"
"""

import sys
import uuid
from pathlib import Path

from dotenv import load_dotenv

import traceroot
from traceroot import observe, using_attributes


@observe(name="plan_step", type="tool")
def plan(task: str) -> list[str]:
    # Placeholder tool: replace with real tools (Notte browser session, smol machine exec, ...).
    return [f"understand: {task}", f"act on: {task}", "report back"]


@observe(name="personal_agent.run", type="agent")
def run_agent(task: str) -> str:
    steps = plan(task)
    return "\n".join(f"{i}. {s}" for i, s in enumerate(steps, 1))


def main() -> None:
    task = " ".join(sys.argv[1:]) or "say hello"
    with using_attributes(user_id="local-user", session_id=str(uuid.uuid4())):
        print(run_agent(task))


if __name__ == "__main__":
    load_dotenv(Path(__file__).resolve().parent / ".env")
    traceroot.initialize()
    main()
    traceroot.flush()
