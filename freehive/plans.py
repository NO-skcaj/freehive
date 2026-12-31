"""Markdown plan-file discovery and checklist progress for FreeHive projects."""

from __future__ import annotations

import os
import re
from pathlib import Path
from typing import Any

MAX_PLAN_BYTES = 512 * 1024

SKIP_DIRS = {
    ".git",
    ".hg",
    ".svn",
    "node_modules",
    "dist",
    "build",
    ".next",
    ".nuxt",
    ".turbo",
    "__pycache__",
    ".venv",
    "venv",
    ".cache",
    "target",
    "vendor",
    ".idea",
    ".supercode",
    "coverage",
}

CHECKBOX_RE = re.compile(r"^(\s*(?:[-*+]|\d+\.)\s+\[)([ xX])(\]\s+)(.*)$")
HEAD_CHECKBOX_RE = re.compile(r"^(#{1,6}\s+\[)([ xX])(\]\s+)(.*)$")


def _jail(project_dir: str, rel: str = "") -> str:
    base = os.path.realpath(str(project_dir))
    clean = str(rel or "").replace("\\", "/").strip().lstrip("/")
    if "\x00" in clean:
        raise ValueError("invalid plan path")
    target = os.path.realpath(os.path.join(base, clean))
    if os.path.commonpath([base, target]) != base:
        raise ValueError("plan path is outside the project folder")
    return target


def plan_stats(content: str) -> dict[str, Any]:
    total = 0
    done = 0
    current = ""
    for line in str(content).splitlines():
        heading = re.match(r"^#{1,6}\s+(.*)$", line)
        if heading and not HEAD_CHECKBOX_RE.match(line):
            current = heading.group(1).strip()
        match = CHECKBOX_RE.match(line) or HEAD_CHECKBOX_RE.match(line)
        if match:
            total += 1
            if match.group(2).lower() == "x":
                done += 1
    return {"steps": total, "done": done, "current": current}


def _title_for(rel: str, content: str) -> str:
    match = re.search(r"^#\s+(.+)$", content, re.M)
    if match:
        return match.group(1).strip()
    return Path(rel).stem.replace("-", " ").replace("_", " ")


def _is_candidate(rel: str) -> bool:
    lower = rel.lower()
    parts = lower.split("/")
    name = parts[-1]
    if not (name.endswith(".md") or name.endswith(".markdown")):
        return False
    if name in ("plan.md", "plan.markdown"):
        return True
    if "plan" in name:
        return True
    return "plans" in parts[:-1]


def list_plans(project_dir: str) -> list[dict[str, Any]]:
    """List markdown plan files under a project, newest first."""
    base = _jail(project_dir)
    found: list[str] = []
    if not os.path.isdir(base):
        return []
    for root, dirs, files in os.walk(base):
        rel_root = os.path.relpath(root, base)
        depth = 0 if rel_root == "." else len(Path(rel_root).parts)
        dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS)
        if depth >= 5:
            dirs[:] = []
        for name in sorted(files):
            rel = name if rel_root == "." else f"{rel_root.replace(os.sep, '/')}/{name}"
            if _is_candidate(rel):
                found.append(rel)
        if len(found) > 300:
            break
    rows: list[dict[str, Any]] = []
    for rel in found:
        abs_path = os.path.join(base, rel)
        try:
            mtime = os.stat(abs_path).st_mtime
        except OSError:
            continue
        rows.append({"path": rel.replace(os.sep, "/"), "mtime": mtime})
    rows.sort(key=lambda row: (-float(row["mtime"]), str(row["path"])))
    out: list[dict[str, Any]] = []
    for row in rows[:60]:
        rel = str(row["path"])
        content = ""
        try:
            abs_path = _jail(project_dir, rel)
            st = os.stat(abs_path)
            if st.st_size <= MAX_PLAN_BYTES:
                with open(abs_path, "r", encoding="utf-8", errors="replace") as handle:
                    content = handle.read()
        except (OSError, ValueError):
            pass
        stats = plan_stats(content)
        out.append(
            {
                "path": rel,
                "name": Path(rel).name,
                "title": _title_for(rel, content),
                "mtime": row["mtime"],
                "steps": stats["steps"],
                "done": stats["done"],
                "current": stats["current"],
            }
        )
    return out


def read_plan(project_dir: str, rel: str) -> dict[str, Any]:
    clean = str(rel or "").replace("\\", "/").strip()
    if not clean:
        raise ValueError("plan path is required")
    if not (clean.lower().endswith(".md") or clean.lower().endswith(".markdown")):
        raise ValueError("plan file must be a markdown file")
    abs_path = _jail(project_dir, clean)
    if not os.path.isfile(abs_path):
        raise ValueError(f"plan file not found: {clean}")
    try:
        size = os.path.getsize(abs_path)
    except OSError as exc:
        raise ValueError(f"could not read plan file: {exc}") from exc
    if size > MAX_PLAN_BYTES:
        raise ValueError(f"plan file is too large ({size} bytes; limit {MAX_PLAN_BYTES})")
    try:
        with open(abs_path, "r", encoding="utf-8", errors="replace") as handle:
            content = handle.read()
    except OSError as exc:
        raise ValueError(f"could not read plan file: {exc}") from exc
    stats = plan_stats(content)
    return {
        "path": clean,
        "name": Path(clean).name,
        "title": _title_for(clean, content),
        "mtime": os.path.getmtime(abs_path),
        "content": content,
        "steps": stats["steps"],
        "done": stats["done"],
        "current": stats["current"],
    }
