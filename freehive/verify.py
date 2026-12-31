"""Strict requirements and tests for project plans and tasks.

A plan and every task carry a list of requirements (checkable statements) and a
list of tests (shell commands that prove the requirements, or built-in answer
checks). Tests run inside the project workspace. Exit code 0 means pass.
"""

from __future__ import annotations

import asyncio
import os
import shlex
import signal
import time
from contextlib import suppress
from typing import Any

from .common import iso_time, preview

DEFAULT_TEST_TIMEOUT = 120.0
MAX_TEST_TIMEOUT = 600.0
MAX_TEST_OUTPUT = 4000

REQUIREMENT_KEYS = (
    "requirements",
    "requirement",
    "acceptance",
    "acceptance_criteria",
    "acceptanceCriteria",
    "done_criteria",
    "doneCriteria",
    "success_criteria",
    "successCriteria",
    "criteria",
)
TEST_KEYS = (
    "tests",
    "test",
    "checks",
    "check",
    "verification_tests",
    "verificationTests",
)


def first_field(mapping: dict[str, Any], keys: tuple[str, ...]) -> Any:
    for key in keys:
        if key in mapping and mapping[key] is not None:
            return mapping[key]
    return None


def normalize_requirements(value: Any) -> list[str]:
    """Return a clean list of non-empty requirement strings."""
    if isinstance(value, str):
        items: list[Any] = [line for line in value.splitlines() if line.strip()]
    elif isinstance(value, dict):
        text = first_field(value, ("text", "requirement", "description", "title"))
        items = [text] if isinstance(text, str) else []
    elif isinstance(value, (list, tuple)):
        items = list(value)
    else:
        items = []
    out: list[str] = []
    for item in items:
        if isinstance(item, dict):
            item = first_field(item, ("text", "requirement", "description", "title"))
        if not isinstance(item, str):
            continue
        text = " ".join(item.split()).strip()
        if text and text not in out:
            out.append(text)
    return out


def _requirement_index(raw: Any, requirements: list[str]) -> int | None:
    if raw is None or isinstance(raw, bool):
        return None
    count = len(requirements)
    number: int | None = None
    if isinstance(raw, int):
        number = raw
    elif isinstance(raw, float) and raw.is_integer():
        number = int(raw)
    elif isinstance(raw, str):
        text = raw.strip()
        if not text:
            return None
        if text.isdigit():
            number = int(text)
        else:
            lower = text.lower()
            for index, requirement in enumerate(requirements, start=1):
                if lower == requirement.lower() or lower in requirement.lower():
                    return index
            digits = "".join(ch for ch in text if ch.isdigit())
            if digits and (lower.startswith(("r", "req", "requirement", "task", "test")) or digits == text):
                number = int(digits)
    if number is None or number < 1 or number > count:
        return None
    return number


def _test_timeout(value: Any) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return DEFAULT_TEST_TIMEOUT
    seconds = float(value)
    if seconds <= 0:
        return DEFAULT_TEST_TIMEOUT
    return min(MAX_TEST_TIMEOUT, max(1.0, seconds))


def normalize_tests(value: Any, requirements: list[str] | None = None) -> list[dict[str, Any]]:
    """Return clean test specs.

    A test is a dict with ``name``, ``type`` (``command`` or ``answer``),
    ``command``, ``timeout`` and optional ``requirement`` (1-based index).
    Strings are treated as shell commands.
    """
    reqs = [str(item) for item in (requirements or [])]
    if isinstance(value, (str, dict)):
        items: list[Any] = [value]
    elif isinstance(value, (list, tuple)):
        items = list(value)
    else:
        items = []
    out: list[dict[str, Any]] = []
    for position, item in enumerate(items, start=1):
        command = ""
        name = ""
        kind = ""
        requirement: int | None = None
        timeout = DEFAULT_TEST_TIMEOUT
        if isinstance(item, str):
            command = item.strip()
            kind = "command"
        elif isinstance(item, dict):
            raw_command = first_field(item, ("command", "cmd", "run", "script", "shell"))
            if isinstance(raw_command, list):
                raw_command = " ".join(str(part) for part in raw_command)
            command = str(raw_command or "").strip()
            raw_name = first_field(item, ("name", "title", "id", "label"))
            name = str(raw_name or "").strip()
            kind = str(first_field(item, ("type", "kind")) or "").strip().lower()
            raw_req = first_field(
                item,
                ("requirement", "requirement_index", "requirementIndex", "covers", "requirement_id"),
            )
            requirement = _requirement_index(raw_req, reqs)
            if requirement is None and len(reqs) == 1:
                requirement = 1
            timeout = _test_timeout(first_field(item, ("timeout", "timeout_s", "timeoutSeconds")))
            if kind in ("answer", "answer_check", "result", "response", "answer-only") and not command:
                kind = "answer"
            elif kind in ("tasks", "all_tasks", "tasks_ok") and not command:
                kind = "tasks"
            elif command:
                kind = "command"
            else:
                continue
        else:
            continue
        if kind == "command" and not command:
            continue
        if not name:
            name = f"Answer check {position}" if kind == "answer" else f"Test {position}"
        out.append(
            {
                "name": name[:200],
                "type": kind,
                "command": command[:4000],
                "timeout": timeout,
                "requirement": requirement,
            }
        )
    return out


def task_prompt(prompt: str, requirements: list[str], tests: list[dict[str, Any]]) -> str:
    """Add the strict task requirements and tests to a worker prompt."""
    parts = [str(prompt or "").strip()]
    reqs = normalize_requirements(requirements) if not isinstance(requirements, list) else requirements
    specs = normalize_tests(tests, reqs)
    if reqs:
        parts.append(
            "Requirements (all must be met):\n"
            + "\n".join(f"{index}. {text}" for index, text in enumerate(reqs, start=1))
        )
    if specs:
        lines: list[str] = []
        for index, spec in enumerate(specs, start=1):
            label = spec.get("name") or f"Test {index}"
            if spec.get("type") == "answer":
                lines.append(f"{index}. {label} (the worker must return a non-empty result)")
                continue
            linked = f" [requirement {spec['requirement']}]" if spec.get("requirement") else ""
            lines.append(f"{index}. {label}{linked}: `{spec.get('command') or ''}`")
        parts.append(
            "Tests that must pass (run in the workspace; exit code 0 means pass):\n"
            + "\n".join(lines)
        )
    parts.append(
        "Your work is checked automatically against these requirements and tests. "
        "Meet every requirement and make every test pass. If a test fails, the task "
        "restarts from scratch."
    )
    return "\n\n".join(part for part in parts if part)


def _clip_output(text: str) -> str:
    if len(text) <= MAX_TEST_OUTPUT:
        return text
    head = text[:2500]
    tail = text[-(MAX_TEST_OUTPUT - 2600) :]
    return head + "\n...[output truncated]...\n" + tail


async def _run_command(workspace: str, command: str, timeout: float) -> dict[str, Any]:
    started = time.monotonic()
    if not workspace or not os.path.isdir(workspace):
        return {
            "passed": False,
            "exit_code": None,
            "timed_out": False,
            "duration_ms": 0,
            "output": f"Workspace folder does not exist: {workspace}",
        }
    try:
        argv = shlex.split(command)
    except ValueError as exc:
        argv = []
        parse_error = f"Invalid test command: {exc}"
    else:
        parse_error = ""
    if not argv:
        return {
            "passed": False,
            "exit_code": None,
            "timed_out": False,
            "duration_ms": int((time.monotonic() - started) * 1000),
            "output": parse_error or "Test command is empty.",
        }
    env = {
        "PATH": os.environ.get("PATH", "/usr/local/bin:/usr/bin:/bin"),
        "HOME": workspace,
        "FH_PROJECT_DIR": workspace,
        "LANG": os.environ.get("LANG", "C.UTF-8"),
    }
    try:
        proc = await asyncio.create_subprocess_exec(
            *argv,
            cwd=workspace,
            env=env,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.STDOUT,
            start_new_session=True,
        )
    except Exception as exc:
        return {
            "passed": False,
            "exit_code": None,
            "timed_out": False,
            "duration_ms": int((time.monotonic() - started) * 1000),
            "output": f"Could not start test command: {exc}",
        }
    timed_out = False
    raw = b""
    try:
        raw, _ = await asyncio.wait_for(proc.communicate(), timeout=timeout)
    except asyncio.TimeoutError:
        timed_out = True
        with suppress(ProcessLookupError, PermissionError, OSError):
            os.killpg(proc.pid, signal.SIGKILL)
        with suppress(Exception):
            raw, _ = await asyncio.wait_for(proc.communicate(), timeout=5.0)
    except asyncio.CancelledError:
        with suppress(ProcessLookupError, PermissionError, OSError):
            os.killpg(proc.pid, signal.SIGKILL)
        with suppress(Exception):
            proc.kill()
        raise
    output = (raw or b"").decode("utf-8", errors="replace")
    if timed_out:
        output += f"\nTest timed out after {timeout:g}s."
    return {
        "passed": (not timed_out) and proc.returncode == 0,
        "exit_code": proc.returncode,
        "timed_out": timed_out,
        "duration_ms": int((time.monotonic() - started) * 1000),
        "output": _clip_output(output.strip()),
    }


async def run_tests(
    workspace: str,
    tests: Any,
    *,
    requirements: Any = None,
    answer: str | None = None,
    tasks_ok: bool | None = None,
) -> dict[str, Any]:
    """Run all tests and report whether every requirement passed."""
    reqs = normalize_requirements(requirements) if not isinstance(requirements, list) else list(requirements)
    specs = normalize_tests(tests, reqs)
    results: list[dict[str, Any]] = []
    for spec in specs:
        kind = spec.get("type")
        if kind == "answer":
            text = str(answer or "")
            passed = bool(text.strip())
            result = {
                "passed": passed,
                "exit_code": 0 if passed else 1,
                "timed_out": False,
                "duration_ms": 0,
                "output": "Worker returned a non-empty result." if passed else "Worker result was empty.",
            }
        elif kind == "tasks":
            passed = bool(tasks_ok)
            result = {
                "passed": passed,
                "exit_code": 0 if passed else 1,
                "timed_out": False,
                "duration_ms": 0,
                "output": "All tasks succeeded." if passed else "Not all tasks succeeded.",
            }
        else:
            result = await _run_command(str(workspace), str(spec.get("command") or ""), float(spec.get("timeout") or DEFAULT_TEST_TIMEOUT))
        results.append(
            {
                "name": spec.get("name") or "Test",
                "type": kind,
                "command": spec.get("command") or "",
                "requirement": spec.get("requirement"),
                **result,
            }
        )
    failed = [item for item in results if not item.get("passed")]
    linked = {int(item["requirement"]) for item in specs if item.get("requirement")}
    uncovered = [index for index in range(1, len(reqs) + 1) if index not in linked]
    if not specs:
        error = "No tests were defined."
    elif uncovered:
        error = "Requirements without a test: " + ", ".join(str(index) for index in uncovered)
    elif failed:
        parts = []
        for item in failed[:5]:
            detail = "timed out" if item.get("timed_out") else f"exit {item.get('exit_code')}"
            parts.append(f"{item.get('name')} ({detail})")
        error = f"{len(failed)} test(s) failed: " + "; ".join(parts)
    else:
        error = None
    all_passed = bool(results) and all(item.get("passed") for item in results)
    requirements_met = all_passed and not uncovered
    return {
        "passed": requirements_met,
        "requirements": reqs,
        "requirements_met": requirements_met,
        "tests": results,
        "total": len(results),
        "failed": len(failed),
        "uncovered_requirements": uncovered,
        "ran_at": iso_time(time.time()),
        "error": error,
    }


def fallback_requirement(label: str) -> str:
    return f"Complete the requested work: {preview(label, 180)}"


def fallback_task_tests(requirements: list[str]) -> list[dict[str, Any]]:
    reqs = normalize_requirements(requirements)
    if not reqs:
        return normalize_tests([{"name": "worker completed task", "type": "answer"}])
    return normalize_tests(
        [
            {"name": f"worker completed requirement {index}", "type": "answer", "requirement": index}
            for index in range(1, len(reqs) + 1)
        ],
        reqs,
    )


def fallback_plan_tests(requirements: list[str]) -> list[dict[str, Any]]:
    reqs = normalize_requirements(requirements)
    if not reqs:
        return normalize_tests([{"name": "all tasks succeeded", "type": "tasks"}])
    return normalize_tests(
        [
            {"name": f"all tasks succeeded for requirement {index}", "type": "tasks", "requirement": index}
            for index in range(1, len(reqs) + 1)
        ],
        reqs,
    )
