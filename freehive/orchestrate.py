"""Task-scope and dependency helpers for plan orchestration.

Read-only and no-file tasks never claim write scopes. Write tasks with an
empty scope claim the whole project ("*"). Paths overlap when they are equal
or one is a parent folder of the other.
"""

from __future__ import annotations

from typing import Any

FILE_MODES = ("none", "read", "write")


def normalize_files(value: Any) -> list[str]:
    if isinstance(value, str):
        items = value.split(",")
    elif isinstance(value, (list, tuple)):
        items = list(value)
    else:
        items = []
    out: list[str] = []
    for item in items:
        text = str(item or "").strip().replace("\\", "/")
        while text.startswith("./"):
            text = text[2:]
        text = text.strip("/")
        if text and text not in out:
            out.append(text)
    return out


def normalize_file_mode(value: Any) -> str:
    text = str(value or "").strip().lower().replace("_", "-")
    if text in ("none", "no-files", "nofiles"):
        return "none"
    if text in ("read", "read-only", "readonly", "reference", "ref"):
        return "read"
    if text in ("write", "modify", "edit", "rw"):
        return "write"
    return ""


def _is_true(value: Any) -> bool:
    return value is True or value == 1 or str(value).strip().lower() in ("true", "1", "yes")


def normalize_task_files(task: dict[str, Any], defaults: dict[str, Any] | None = None) -> dict[str, Any]:
    defaults = defaults or {}
    if task.get("files") is not None:
        files = normalize_files(task.get("files"))
    else:
        files = normalize_files(defaults.get("files"))
    explicit = normalize_file_mode(
        task.get("fileMode")
        or task.get("file_mode")
        or task.get("fileAccess")
        or task.get("file_access")
        or defaults.get("fileMode")
        or defaults.get("file_mode")
    )
    no_files = _is_true(task.get("noFiles") or task.get("no_files"))
    if no_files or explicit == "none":
        mode = "none"
    elif explicit in ("read", "write"):
        mode = explicit
    elif _is_true(task.get("readOnly") or task.get("read_only")):
        mode = "read" if files else "none"
    else:
        mode = "write"
    if mode == "none":
        files = []
    return {"files": files, "file_mode": mode, "read_only": mode != "write"}


def normalize_dependencies(
    value: Any, *, count: int | None = None, self_id: str | None = None
) -> list[str]:
    if isinstance(value, str):
        items: list[Any] = [part.strip() for part in value.split(",") if part.strip()]
    elif isinstance(value, (list, tuple)):
        items = list(value)
    else:
        items = []
    out: list[str] = []
    for item in items:
        if isinstance(item, bool):
            continue
        if isinstance(item, int):
            number = item
        else:
            text = str(item or "").strip().lower()
            if not text:
                continue
            if text.startswith("task_"):
                text = text[5:]
            elif text.startswith("t") and text[1:].isdigit():
                text = text[1:]
            if not text.isdigit():
                continue
            number = int(text)
        if number < 1:
            continue
        if count is not None and number > count:
            continue
        dep_id = f"task_{number}"
        if self_id and dep_id == self_id:
            continue
        if dep_id not in out:
            out.append(dep_id)
    return out


def task_scopes(task: dict[str, Any]) -> list[str]:
    mode = normalize_file_mode(task.get("file_mode") or task.get("fileMode"))
    if not mode:
        mode = "read" if _is_true(task.get("read_only") or task.get("readOnly")) else "write"
    if mode != "write":
        return []
    files = normalize_files(task.get("files"))
    return files or ["*"]


def scope_overlap(a: str, b: str) -> bool:
    if a == "*" or b == "*":
        return True
    return a == b or a.startswith(b + "/") or b.startswith(a + "/")


def tasks_overlap(a: dict[str, Any], b: dict[str, Any]) -> tuple[str, str] | None:
    for x in task_scopes(a):
        for y in task_scopes(b):
            if scope_overlap(x, y):
                return (x, y)
    return None


def dep_relation(
    task: dict[str, Any],
    target_id: str,
    by_id: dict[str, dict[str, Any]],
    seen: set[str] | None = None,
) -> bool:
    seen = seen if seen is not None else set()
    for dep_id in task.get("depends_on") or []:
        if dep_id == target_id:
            return True
        if dep_id in seen:
            continue
        seen.add(dep_id)
        dep = by_id.get(dep_id)
        if dep and dep_relation(dep, target_id, by_id, seen):
            return True
    return False


def has_cycle(tasks: list[dict[str, Any]]) -> bool:
    by_id = {str(task.get("id")): task for task in tasks if task.get("id")}
    visiting: set[str] = set()
    done: set[str] = set()

    def visit(task: dict[str, Any]) -> bool:
        tid = str(task.get("id"))
        if tid in done:
            return False
        if tid in visiting:
            return True
        visiting.add(tid)
        for dep_id in task.get("depends_on") or []:
            dep = by_id.get(dep_id)
            if dep and visit(dep):
                return True
        visiting.remove(tid)
        done.add(tid)
        return False

    return any(visit(task) for task in tasks)
