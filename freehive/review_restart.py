"""Pure-logic helpers for applying review-agent restart directives."""

from __future__ import annotations

import time
from typing import Any

from freehive.common import iso_time

DEFAULT_MAX_RESTARTS = 3
MAX_FEEDBACK_CHARS = 2000
MAX_PENDING_FEEDBACK = 5
MAX_FEEDBACK_HISTORY = 20


def _task_id(task: Any) -> str:
    if not isinstance(task, dict):
        return ""
    raw = task.get("id")
    if raw is None:
        return ""
    return str(raw)


def clean_feedback(value: Any) -> str:
    if not isinstance(value, str):
        raise ValueError("feedback must be a non-empty string")
    text = " ".join(value.split())
    if not text:
        raise ValueError("feedback must be a non-empty string")
    if len(text) > MAX_FEEDBACK_CHARS:
        text = text[: MAX_FEEDBACK_CHARS - 1].rstrip() + "\u2026"
    return text


def _depends_reaches(
    task: dict[str, Any],
    target_id: str,
    by_id: dict[str, dict[str, Any]],
    seen: set[str] | None = None,
) -> bool:
    seen = seen if seen is not None else set()
    deps = task.get("depends_on") or []
    if isinstance(deps, str):
        deps = [deps]
    if not isinstance(deps, (list, tuple, set)):
        return False
    for dep in deps:
        dep_id = str(dep)
        if dep_id == target_id:
            return True
        if dep_id in seen:
            continue
        seen.add(dep_id)
        dep_task = by_id.get(dep_id)
        if dep_task is not None and _depends_reaches(dep_task, target_id, by_id, seen):
            return True
    return False


def restart_closure(
    tasks: list[dict[str, Any]],
    target_id: str,
    include_dependents: bool = True,
) -> list[str]:
    if not isinstance(tasks, list) or target_id is None:
        return []
    target = str(target_id)
    by_id: dict[str, dict[str, Any]] = {}
    ordered: list[tuple[str, dict[str, Any]]] = []
    for task in tasks:
        if not isinstance(task, dict):
            continue
        tid = _task_id(task)
        if not tid:
            continue
        if tid not in by_id:
            by_id[tid] = task
        ordered.append((tid, task))
    if target not in by_id:
        return []
    if not include_dependents:
        return [target]
    out: list[str] = []
    seen: set[str] = set()
    for tid, task in ordered:
        if tid in seen:
            continue
        if tid == target or _depends_reaches(task, target, by_id):
            seen.add(tid)
            out.append(tid)
    return out


def _existing_restarts(task: dict[str, Any]) -> int:
    try:
        value = int(task.get("review_restarts") or 0)
    except (TypeError, ValueError):
        return 0
    return max(0, value)


def _restart_limit(max_restarts: Any) -> int:
    try:
        return int(max_restarts)
    except (TypeError, ValueError):
        return DEFAULT_MAX_RESTARTS


def prepare_review_restarts(
    tasks: Any,
    restarts: Any,
    *,
    max_restarts: int = DEFAULT_MAX_RESTARTS,
) -> dict[str, Any]:
    task_list: list[Any] = tasks if isinstance(tasks, list) else []
    by_id: dict[str, dict[str, Any]] = {}
    for task in task_list:
        if isinstance(task, dict):
            tid = _task_id(task)
            if tid and tid not in by_id:
                by_id[tid] = task
    accepted: list[dict[str, Any]] = []
    rejected: list[dict[str, str]] = []

    def reject(raw_task: Any, reason: str) -> None:
        text = raw_task if isinstance(raw_task, str) else ("" if raw_task is None else str(raw_task))
        rejected.append({"task": text, "reason": reason})

    if not isinstance(restarts, list):
        reject("", "restarts must be a list")
        return {"accepted": [], "targets": [], "feedback": {}, "rejected": rejected}

    limit = _restart_limit(max_restarts)
    counts: dict[str, int] = {}
    for raw in restarts:
        if not isinstance(raw, dict):
            reject("", "directive must be an object")
            continue
        raw_task = raw.get("task")
        if raw_task is None:
            raw_task = raw.get("task_id")
        if not isinstance(raw_task, str) or not raw_task.strip():
            reject(raw_task, "task must be a non-empty string")
            continue
        tid = raw_task.strip()
        if tid not in by_id:
            reject(tid, "unknown task")
            continue
        try:
            feedback = clean_feedback(raw.get("feedback"))
        except ValueError as exc:
            reject(tid, str(exc) or "feedback must be a non-empty string")
            continue
        dependents_raw = raw.get("dependents", True)
        if not isinstance(dependents_raw, bool):
            reject(tid, "dependents must be a boolean")
            continue
        used = _existing_restarts(by_id[tid]) + counts.get(tid, 0)
        if used >= limit:
            reject(tid, "restart limit reached")
            continue
        counts[tid] = counts.get(tid, 0) + 1
        accepted.append({"task": tid, "feedback": feedback, "dependents": dependents_raw})

    target_set: set[str] = set()
    feedback_map: dict[str, list[str]] = {}
    for directive in accepted:
        for tid in restart_closure(task_list, directive["task"], directive["dependents"]):
            target_set.add(tid)
        feedback_map.setdefault(directive["task"], []).append(directive["feedback"])
    targets: list[str] = []
    for task in task_list:
        if not isinstance(task, dict):
            continue
        tid = _task_id(task)
        if tid in target_set and tid not in targets:
            targets.append(tid)
    return {
        "accepted": accepted,
        "targets": targets,
        "feedback": feedback_map,
        "rejected": rejected,
    }


def apply_review_feedback(
    tasks: Any,
    feedback: dict[str, list[str]],
    *,
    source: str = "reviewer",
    count_restart: bool = True,
    max_restarts: int = DEFAULT_MAX_RESTARTS,
) -> dict[str, Any]:
    applied: dict[str, int] = {}
    if not isinstance(tasks, list) or not isinstance(feedback, dict):
        return {"applied": applied}
    normalized: dict[str, list[str]] = {}
    for raw_id, raw_items in feedback.items():
        if raw_id is None:
            continue
        tid = str(raw_id).strip()
        if not tid:
            continue
        if isinstance(raw_items, str):
            items = [raw_items]
        elif isinstance(raw_items, (list, tuple)):
            items = [item for item in raw_items if isinstance(item, str)]
        else:
            items = []
        texts = [item for item in items if item.strip()]
        if texts:
            normalized[tid] = texts

    for task in tasks:
        if not isinstance(task, dict):
            continue
        tid = _task_id(task)
        if not tid or tid not in normalized or tid in applied:
            continue
        texts = normalized[tid]
        pending_raw = task.get("review_feedback")
        if isinstance(pending_raw, list):
            pending = list(pending_raw)
        elif isinstance(pending_raw, str):
            pending = [pending_raw] if pending_raw.strip() else []
        else:
            pending = []
        pending.extend(texts)
        pending = pending[-MAX_PENDING_FEEDBACK:]
        history_raw = task.get("review_feedback_history")
        history = list(history_raw) if isinstance(history_raw, list) else []
        for text in texts:
            history.append({"source": source, "feedback": text, "ts": iso_time(time.time())})
        history = history[-MAX_FEEDBACK_HISTORY:]
        task["review_feedback"] = pending
        task["review_feedback_history"] = history
        if count_restart:
            task["review_restarts"] = _existing_restarts(task) + len(texts)
        applied[tid] = len(texts)
    return {"applied": applied}


def feedback_for_prompt(task: Any, plan_requirements: Any = None) -> str:
    if not isinstance(task, dict):
        return ""
    raw = task.get("review_feedback")
    if isinstance(raw, str):
        items: list[Any] = [raw]
    elif isinstance(raw, (list, tuple)):
        items = list(raw)
    else:
        items = []
    lines = []
    for item in items:
        if not isinstance(item, str):
            continue
        text = " ".join(item.split())
        if text:
            lines.append(text)
    if not lines:
        return ""
    out = ["Reviewer feedback from the review agent (you MUST address every point):"]
    out.extend(f"- {line}" for line in lines)
    requirements: list[str] = []
    if isinstance(plan_requirements, (list, tuple)):
        for req in plan_requirements:
            if req is None:
                continue
            text = str(req).strip()
            if text:
                requirements.append(text)
    if requirements:
        out.append("Original plan requirements (must still be met):")
        out.extend(f"{index}. {req}" for index, req in enumerate(requirements, 1))
    return "\n".join(out)
