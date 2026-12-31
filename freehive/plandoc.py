"""Plan documents: parsing, manual edits and approval validation.

A project plan has a detailed markdown ``document`` that restates the request
and lists the steps the orchestrator will take. Manual edits from the dashboard
and API are normalized here before the plan can be approved and run.
"""

from __future__ import annotations

import copy
import json
import re
import time
from typing import Any

from . import orchestrate, verify
from .common import DEFAULT_ROLE, SUBAGENT_ROLES, iso_time, preview

DOCUMENT_KEYS = (
    "document",
    "plan_document",
    "planDocument",
    "markdown",
    "details",
    "documentation",
)
MAX_DOCUMENT_CHARS = 200_000

_TASK_RUNTIME_KEYS = (
    "agent",
    "agent_type",
    "worker",
    "provider",
    "model",
    "account",
    "answer",
    "error",
    "hint",
    "changed_files",
    "attempts",
    "elapsed_ms",
    "started_at",
    "finished_at",
    "retries",
    "restarts",
    "fatal",
    "phase",
    "restarted_dependencies",
    "continuation",
    "verification",
)


def _as_test_value(value: Any) -> Any:
    if isinstance(value, str):
        text = value.strip()
        if text[:1] in "[{":
            try:
                return json.loads(text)
            except Exception:
                return value
    return value


def fallback_document(
    request: str,
    summary: str,
    requirements: list[str],
    tests: list[dict[str, Any]],
    tasks: list[dict[str, Any]],
) -> str:
    """Build a detailed markdown plan document when the AI did not return one."""
    title = summary.strip() or preview(request, 90) or "Project plan"
    lines: list[str] = [f"# Plan: {title}".strip(), "", "## Request", ""]
    lines.append(str(request or "").strip() or "(no request text)")
    lines.extend(["", "## Requirements", ""])
    if requirements:
        for index, item in enumerate(requirements, start=1):
            lines.append(f"{index}. {item}")
    else:
        lines.append("1. Complete the request.")
    lines.extend(["", "## Steps", ""])
    if tasks:
        for index, task in enumerate(tasks, start=1):
            title_text = str(task.get("title") or task.get("id") or f"Task {index}").strip()
            role = str(task.get("role") or DEFAULT_ROLE)
            deps = [str(dep) for dep in (task.get("depends_on") or []) if dep]
            suffix = f" (after {', '.join(deps)})" if deps else ""
            lines.append(f"{index}. **{title_text}** — {role}{suffix}")
            prompt = str(task.get("prompt") or "").strip()
            if prompt:
                for prompt_line in prompt.splitlines():
                    lines.append(f"   > {prompt_line}")
            files = [str(item) for item in (task.get("files") or []) if item]
            mode = str(task.get("file_mode") or "")
            if mode == "write":
                lines.append(
                    "   - Files: " + (", ".join(files) if files else "whole project")
                )
            elif files:
                lines.append(f"   - Files ({mode or 'read'}): " + ", ".join(files))
            reqs = [str(item) for item in (task.get("requirements") or []) if item]
            if reqs:
                lines.append("   - Requirements: " + "; ".join(reqs))
            for test in task.get("tests") or []:
                if not isinstance(test, dict):
                    continue
                name = str(test.get("name") or "check")
                if test.get("type") == "answer":
                    lines.append(f"   - Test {name}: non-empty worker result")
                else:
                    lines.append(f"   - Test {name}: `{test.get('command') or ''}`")
    else:
        lines.append("1. No tasks were planned yet.")
    lines.extend(["", "## Verification", ""])
    if tests:
        for test in tests:
            if not isinstance(test, dict):
                continue
            name = str(test.get("name") or "check")
            if test.get("type") == "tasks":
                lines.append(f"- {name}: all tasks succeeded")
            elif test.get("type") == "answer":
                lines.append(f"- {name}: non-empty result")
            else:
                lines.append(f"- {name}: `{test.get('command') or ''}`")
    else:
        lines.append("- All planned steps completed.")
    return "\n".join(lines).strip() + "\n"


def extract_document(
    data: dict[str, Any] | None,
    *,
    request: str,
    summary: str,
    requirements: list[str],
    tests: list[dict[str, Any]],
    tasks: list[dict[str, Any]],
) -> str:
    """Read the markdown plan document from the orchestrator JSON, or build one."""
    payload = data if isinstance(data, dict) else {}
    raw = verify.first_field(payload, DOCUMENT_KEYS)
    if isinstance(raw, dict):
        raw = verify.first_field(raw, ("markdown", "content", "text", "document"))
    if isinstance(raw, list):
        raw = "\n".join(str(item) for item in raw if isinstance(item, str))
    document = str(raw or "").strip()
    if document:
        return document[:MAX_DOCUMENT_CHARS]
    return fallback_document(request, summary, requirements, tests, tasks)


def parse_plan_document(document: str) -> dict[str, Any]:
    """Parse a markdown plan document into its request and ordered steps."""
    text = str(document or "")
    request = ""
    steps: list[str] = []
    section = ""
    for line in text.splitlines():
        heading = re.match(r"^\s*#{1,6}\s+(.*)$", line)
        if heading:
            section = heading.group(1).strip().lower()
            continue
        stripped = line.strip()
        if not stripped:
            continue
        if section in ("request", "goal", "instructions"):
            request = (request + " " + stripped).strip()
        elif section in ("steps", "step", "task order", "ordered steps"):
            match = re.match(r"^\d+[.)]\s+(.*)$", stripped)
            if match:
                steps.append(match.group(1).strip())
            elif line == line.lstrip() and stripped.startswith(("- ", "* ")):
                steps.append(stripped[2:].strip())
    return {"document": text, "request": request, "steps": steps}


def _resolve_dependency(
    value: Any,
    assigned_ids: list[str],
    old_ids: dict[str, str],
) -> str | None:
    if value is None or isinstance(value, bool):
        return None
    number: int | None = None
    text = ""
    if isinstance(value, int):
        number = value
    elif isinstance(value, float) and value.is_integer():
        number = int(value)
    elif isinstance(value, str):
        text = value.strip()
        if not text:
            return None
        if text in assigned_ids:
            return text
        if text in old_ids:
            return old_ids[text]
        lower = text.lower()
        explicit = False
        if lower.startswith("task_"):
            lower = lower[5:]
            explicit = True
        elif lower.startswith("t") and lower[1:].isdigit():
            lower = lower[1:]
            explicit = True
        if lower.isdigit() and not explicit:
            number = int(lower)
        elif lower.isdigit() and explicit:
            raise ValueError(f"unknown dependency '{value}'")
    if number is None:
        raise ValueError(f"unknown dependency '{value}'")
    if number < 1 or number > len(assigned_ids):
        raise ValueError(f"unknown dependency '{value}'")
    return assigned_ids[number - 1]


def normalize_manual_tasks(
    raw_tasks: Any,
    existing: list[dict[str, Any]] | None = None,
) -> list[dict[str, Any]]:
    """Normalize manually edited tasks and validate their dependency graph."""
    if not isinstance(raw_tasks, list):
        raise ValueError("tasks must be a list")
    if not raw_tasks:
        raise ValueError("plan must have at least one task")
    existing_by_id = {
        str(task.get("id")): task
        for task in (existing or [])
        if isinstance(task, dict) and task.get("id") is not None
    }
    assigned_ids: list[str] = []
    used: set[str] = set()
    for index, item in enumerate(raw_tasks, start=1):
        if not isinstance(item, dict):
            raise ValueError(f"task {index} must be an object")
        raw_id = str(item.get("id") or "").strip()
        task_id = raw_id if raw_id and raw_id not in used else f"task_{index}"
        suffix = 2
        while task_id in used:
            task_id = f"task_{index}_{suffix}"
            suffix += 1
        used.add(task_id)
        assigned_ids.append(task_id)
    old_ids: dict[str, str] = {}
    for index, item in enumerate(raw_tasks, start=1):
        if not isinstance(item, dict):
            continue
        raw_old = str(item.get("id") or "").strip()
        if raw_old and raw_old in existing_by_id:
            old_ids[raw_old] = assigned_ids[index - 1]
    tasks: list[dict[str, Any]] = []
    raw_deps: list[Any] = []
    for index, item in enumerate(raw_tasks, start=1):
        task_id = assigned_ids[index - 1]
        old = existing_by_id.get(task_id) or {}
        if item.get("id") and str(item.get("id")).strip() in existing_by_id:
            old = existing_by_id[str(item.get("id")).strip()]
        title_raw = (
            item.get("title")
            if "title" in item or "name" in item
            else old.get("title")
        )
        prompt_raw = (
            item.get("prompt")
            if "prompt" in item or "task" in item
            else old.get("prompt")
        )
        title = str(title_raw or "").strip() or f"Task {index}"
        prompt = str(prompt_raw or "").strip() or title
        role_raw = (
            item.get("role")
            if "role" in item
            else old.get("role") or DEFAULT_ROLE
        )
        role = str(role_raw or DEFAULT_ROLE).strip().lower()
        if role not in SUBAGENT_ROLES:
            role = DEFAULT_ROLE
        if any(key in item for key in ("files", "fileMode", "file_mode", "noFiles", "no_files")):
            file_info = orchestrate.normalize_task_files(item)
        else:
            file_info = orchestrate.normalize_task_files(
                {
                    "files": old.get("files"),
                    "fileMode": old.get("file_mode"),
                    "noFiles": old.get("file_mode") == "none",
                }
            )
        req_value = verify.first_field(item, verify.REQUIREMENT_KEYS)
        if req_value is None and not any(key in item for key in verify.REQUIREMENT_KEYS):
            req_value = old.get("requirements")
        requirements = verify.normalize_requirements(req_value)
        if not requirements:
            requirements = [verify.fallback_requirement(title)]
        test_value = verify.first_field(item, verify.TEST_KEYS)
        if test_value is None and not any(key in item for key in verify.TEST_KEYS):
            test_value = old.get("tests")
        tests = verify.normalize_tests(_as_test_value(test_value), requirements)
        if not tests:
            tests = verify.fallback_task_tests(requirements)
        dep_value = None
        dep_present = False
        for key in ("dependsOn", "depends_on", "dependencies"):
            if key in item:
                dep_value = item[key]
                dep_present = True
                break
        if not dep_present:
            dep_value = old.get("depends_on") or []
        raw_deps.append(dep_value)
        task_row: dict[str, Any] = {
            "id": task_id,
            "title": title[:200],
            "prompt": prompt,
            "role": role,
            "status": "pending",
            "agent": None,
            "files": file_info["files"],
            "file_mode": file_info["file_mode"],
            "read_only": file_info["read_only"],
            "depends_on": [],
            "requirements": requirements,
            "tests": tests,
            "test_failures": 0,
            "test_restarts": 0,
        }
        for runtime_key in (
            "review_feedback",
            "review_feedback_history",
            "review_restarts",
            "continuation",
            "verification",
        ):
            if runtime_key in old:
                task_row[runtime_key] = copy.deepcopy(old[runtime_key])
        tasks.append(task_row)
    for task, raw_dep in zip(tasks, raw_deps):
        if isinstance(raw_dep, str):
            raw_dep = [part.strip() for part in raw_dep.split(",") if part.strip()]
        elif isinstance(raw_dep, (list, tuple)):
            raw_dep = list(raw_dep)
        else:
            raw_dep = []
        deps: list[str] = []
        for entry in raw_dep:
            resolved = _resolve_dependency(entry, assigned_ids, old_ids)
            if resolved and resolved != task["id"] and resolved not in deps:
                deps.append(resolved)
        task["depends_on"] = deps
    if orchestrate.has_cycle(tasks):
        raise ValueError("plan tasks have a dependency cycle")
    return tasks


def apply_plan_edits(plan: dict[str, Any], params: dict[str, Any]) -> dict[str, Any]:
    """Return a copy of the plan with manual edits applied and validated."""
    updated = copy.deepcopy(plan)
    request_value = params.get("request")
    if request_value is None:
        request_value = params.get("goal")
    if request_value is not None:
        if not isinstance(request_value, str):
            raise ValueError("request must be text")
        request_text = request_value.strip()
        if request_text:
            updated["request"] = request_text
            updated["goal"] = request_text
    if "document" in params and params.get("document") is not None:
        document_raw = params.get("document")
        if not isinstance(document_raw, str):
            raise ValueError("document must be text")
        document = document_raw.strip()
        if not document:
            raise ValueError("plan document cannot be empty")
        updated["document"] = document[:MAX_DOCUMENT_CHARS]
    if "summary" in params and params.get("summary") is not None:
        if not isinstance(params.get("summary"), str):
            raise ValueError("summary must be text")
        summary = params["summary"].strip()
        if summary:
            updated["summary"] = summary
    requirements_value = verify.first_field(params, verify.REQUIREMENT_KEYS)
    if requirements_value is not None:
        requirements = verify.normalize_requirements(requirements_value)
        if not requirements:
            raise ValueError("plan requirements cannot be empty")
        updated["requirements"] = requirements
    tests_value = verify.first_field(params, verify.TEST_KEYS)
    if tests_value is not None:
        requirements = updated.get("requirements")
        if not isinstance(requirements, list):
            requirements = []
        tests = verify.normalize_tests(_as_test_value(tests_value), requirements)
        if not tests:
            raise ValueError("plan tests cannot be empty")
        updated["tests"] = tests
    if "tasks" in params and params.get("tasks") is not None:
        updated["tasks"] = normalize_manual_tasks(
            params["tasks"], existing=plan.get("tasks") or []
        )
    request_text = str(updated.get("request") or updated.get("goal") or "").strip()
    if not request_text:
        raise ValueError("plan request cannot be empty")
    updated["request"] = request_text
    updated.setdefault("goal", request_text)
    if not isinstance(updated.get("requirements"), list) or not updated.get("requirements"):
        updated["requirements"] = [verify.fallback_requirement(request_text)]
    if not isinstance(updated.get("tests"), list) or not updated.get("tests"):
        updated["tests"] = verify.fallback_plan_tests(updated["requirements"])
    if not updated.get("document"):
        updated["document"] = fallback_document(
            request_text,
            str(updated.get("summary") or ""),
            updated.get("requirements") or [],
            updated.get("tests") or [],
            updated.get("tasks") if isinstance(updated.get("tasks"), list) else [],
        )
    updated["updated_at"] = iso_time(time.time())
    return updated


def validate_plan(plan: dict[str, Any]) -> dict[str, Any]:
    """Validate and return a normalized copy of a plan ready for approval."""
    if not isinstance(plan, dict):
        raise ValueError("plan is missing")
    updated = copy.deepcopy(plan)
    request_text = str(updated.get("request") or updated.get("goal") or "").strip()
    if not request_text:
        raise ValueError("plan request is required")
    updated["request"] = request_text
    updated["goal"] = request_text
    document = updated.get("document")
    if not isinstance(document, str) or not document.strip():
        raise ValueError("plan document is required")
    requirements = verify.normalize_requirements(updated.get("requirements"))
    if not requirements:
        raise ValueError("plan must have at least one requirement")
    tests = verify.normalize_tests(_as_test_value(updated.get("tests")), requirements)
    if not tests:
        raise ValueError("plan must have at least one test")
    tasks_raw = updated.get("tasks")
    if not isinstance(tasks_raw, list) or not tasks_raw:
        raise ValueError("plan must have at least one task")
    tasks = normalize_manual_tasks(tasks_raw, existing=tasks_raw)
    updated["requirements"] = requirements
    updated["tests"] = tests
    updated["tasks"] = tasks
    updated["summary"] = str(updated.get("summary") or "").strip()
    return updated


def normalize_task_runtime(task: dict[str, Any]) -> None:
    """Clear runtime fields from one task (kept for callers that need it)."""
    for key in _TASK_RUNTIME_KEYS:
        task.pop(key, None)
