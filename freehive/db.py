"""SQLite state store for the FreeHive service."""

from __future__ import annotations

import json
import sqlite3
import time
from typing import Any, Iterable

from .common import ACTIVE_STATUSES, QUEUED, iso_time

SCHEMA_VERSION = 6

SCHEMA = """
CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY,
    value TEXT
);

CREATE TABLE IF NOT EXISTS instances (
    name TEXT PRIMARY KEY,
    dir TEXT NOT NULL,
    provider TEXT,
    model TEXT,
    agent TEXT NOT NULL DEFAULT 'freehive',
    created_at REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    instance TEXT NOT NULL,
    provider TEXT,
    model TEXT,
    run_state TEXT,
    created_at REAL NOT NULL,
    updated_at REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS runs (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    id TEXT NOT NULL UNIQUE,
    session_id TEXT NOT NULL,
    instance TEXT NOT NULL,
    prompt TEXT NOT NULL,
    provider TEXT,
    model TEXT,
    resolved_provider TEXT,
    resolved_model TEXT,
    status TEXT NOT NULL,
    created_at REAL NOT NULL,
    started_at REAL,
    finished_at REAL,
    waiting_since REAL,
    wait_seconds REAL NOT NULL DEFAULT 0,
    elapsed_ms INTEGER,
    timeout_seconds REAL,
    last_activity_at REAL,
    last_activity TEXT,
    error TEXT,
    answer TEXT,
    output_json TEXT,
    changed_files TEXT NOT NULL DEFAULT '[]'
);
CREATE INDEX IF NOT EXISTS idx_runs_status ON runs(status, seq);
CREATE INDEX IF NOT EXISTS idx_runs_session ON runs(session_id, seq);
CREATE INDEX IF NOT EXISTS idx_runs_instance ON runs(instance, seq);

CREATE TABLE IF NOT EXISTS events (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    run_id TEXT NOT NULL,
    ts REAL NOT NULL,
    type TEXT NOT NULL,
    data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_session ON events(session_id, seq);
CREATE INDEX IF NOT EXISTS idx_events_run ON events(run_id, seq);

CREATE TABLE IF NOT EXISTS approvals (
    id TEXT PRIMARY KEY,
    run_id TEXT NOT NULL,
    session_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    summary TEXT NOT NULL,
    detail TEXT,
    status TEXT NOT NULL,
    created_at REAL NOT NULL,
    expires_at REAL NOT NULL,
    decided_at REAL
);
CREATE INDEX IF NOT EXISTS idx_approvals_run ON approvals(run_id, status);

CREATE TABLE IF NOT EXISTS schedules (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    id TEXT NOT NULL UNIQUE,
    instance TEXT NOT NULL,
    prompt TEXT NOT NULL,
    provider TEXT,
    model TEXT,
    at REAL NOT NULL,
    created_at REAL NOT NULL,
    status TEXT NOT NULL,
    run_id TEXT,
    session_id TEXT,
    error TEXT
);
CREATE INDEX IF NOT EXISTS idx_schedules_status ON schedules(status, at);

CREATE TABLE IF NOT EXISTS projects (
    name TEXT PRIMARY KEY,
    description TEXT NOT NULL DEFAULT '',
    directory TEXT NOT NULL,
    orchestrator TEXT NOT NULL DEFAULT 'freebuff',
    orchestrator_model TEXT,
    plan TEXT,
    created_at REAL NOT NULL,
    updated_at REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS project_agents (
    project TEXT NOT NULL,
    name TEXT NOT NULL,
    agent TEXT NOT NULL DEFAULT 'freehive',
    role TEXT NOT NULL DEFAULT 'general',
    provider TEXT,
    model TEXT,
    created_at REAL NOT NULL,
    PRIMARY KEY (project, name)
);

CREATE TABLE IF NOT EXISTS notifications (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    id TEXT NOT NULL UNIQUE,
    kind TEXT NOT NULL,
    level TEXT NOT NULL DEFAULT 'info',
    title TEXT NOT NULL,
    body TEXT NOT NULL DEFAULT '',
    route TEXT,
    ref TEXT,
    created_at REAL NOT NULL,
    read_at REAL
);
CREATE INDEX IF NOT EXISTS idx_notifications_read ON notifications(read_at, seq);

CREATE TABLE IF NOT EXISTS api_keys (
    id TEXT PRIMARY KEY,
    provider TEXT NOT NULL,
    account TEXT NOT NULL,
    source TEXT NOT NULL,
    fingerprint TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    first_seen REAL NOT NULL,
    last_seen REAL,
    UNIQUE(provider, account, fingerprint)
);
CREATE INDEX IF NOT EXISTS idx_api_keys_slot ON api_keys(provider, account, active);

CREATE TABLE IF NOT EXISTS metric_calls (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ts REAL NOT NULL,
    key_id TEXT,
    provider TEXT,
    model TEXT,
    account TEXT,
    agent TEXT,
    role TEXT,
    source TEXT NOT NULL,
    project TEXT,
    task_id TEXT,
    run_id TEXT,
    ok INTEGER NOT NULL DEFAULT 1,
    error_type TEXT,
    elapsed_ms INTEGER,
    prompt_tokens INTEGER,
    completion_tokens INTEGER,
    total_tokens INTEGER
);
CREATE INDEX IF NOT EXISTS idx_metric_calls_ts ON metric_calls(ts);
CREATE INDEX IF NOT EXISTS idx_metric_calls_provider_model ON metric_calls(provider, model);
CREATE INDEX IF NOT EXISTS idx_metric_calls_key ON metric_calls(key_id);
CREATE INDEX IF NOT EXISTS idx_metric_calls_project_task ON metric_calls(project, task_id);

CREATE TABLE IF NOT EXISTS task_reviews (
    id TEXT PRIMARY KEY,
    ts REAL NOT NULL,
    finished_at REAL,
    project TEXT,
    task_id TEXT,
    task_attempt INTEGER,
    worker_provider TEXT,
    worker_model TEXT,
    worker_account TEXT,
    worker_agent TEXT,
    reviewer_provider TEXT,
    reviewer_model TEXT,
    reviewer_account TEXT,
    reviewer_agent TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    correctness INTEGER,
    completeness INTEGER,
    instruction_following INTEGER,
    overall REAL,
    verdict TEXT,
    summary TEXT,
    issues TEXT,
    error TEXT,
    raw TEXT
);
CREATE INDEX IF NOT EXISTS idx_task_reviews_status ON task_reviews(status, ts);
CREATE INDEX IF NOT EXISTS idx_task_reviews_project_task ON task_reviews(project, task_id);
"""

RUN_UPDATABLE = {
    "status",
    "started_at",
    "finished_at",
    "waiting_since",
    "wait_seconds",
    "elapsed_ms",
    "last_activity_at",
    "last_activity",
    "error",
    "answer",
    "output_json",
    "changed_files",
    "timeout_seconds",
    "resolved_provider",
    "resolved_model",
    "provider",
    "model",
}


class Database:
    def __init__(self, path: str) -> None:
        self.conn = sqlite3.connect(path, check_same_thread=False, timeout=30.0)
        self.conn.row_factory = sqlite3.Row
        self.conn.execute("PRAGMA journal_mode=WAL")
        self.conn.execute("PRAGMA synchronous=NORMAL")
        self.conn.execute("PRAGMA busy_timeout=30000")
        self.conn.executescript(SCHEMA)
        self._migrate()
        self.conn.execute(
            "INSERT OR IGNORE INTO meta(key, value) VALUES('schema_version', ?)",
            (str(SCHEMA_VERSION),),
        )
        self.conn.execute(
            "INSERT INTO meta(key, value) VALUES('schema_version', ?) "
            "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            (str(SCHEMA_VERSION),),
        )
        self.conn.commit()

    def _migrate(self) -> None:
        """Add columns introduced after the first schema to old databases."""
        try:
            columns = {row[1] for row in self.conn.execute("PRAGMA table_info(instances)").fetchall()}
            if "agent" not in columns:
                self.conn.execute("ALTER TABLE instances ADD COLUMN agent TEXT NOT NULL DEFAULT 'freehive'")
                self.conn.commit()
        except Exception:
            pass

    def close(self) -> None:
        try:
            self.conn.commit()
            self.conn.close()
        except Exception:
            pass

    # -- low level ---------------------------------------------------------

    def _execute(self, sql: str, params: Iterable[Any] = ()) -> sqlite3.Cursor:
        cur = self.conn.execute(sql, tuple(params))
        self.conn.commit()
        return cur

    def _fetchone(self, sql: str, params: Iterable[Any] = ()) -> dict[str, Any] | None:
        row = self.conn.execute(sql, tuple(params)).fetchone()
        return dict(row) if row is not None else None

    def _fetchall(self, sql: str, params: Iterable[Any] = ()) -> list[dict[str, Any]]:
        return [dict(row) for row in self.conn.execute(sql, tuple(params)).fetchall()]

    # -- meta --------------------------------------------------------------

    def meta_get(self, key: str) -> str | None:
        row = self._fetchone("SELECT value FROM meta WHERE key = ?", (key,))
        return row["value"] if row else None

    def meta_set(self, key: str, value: str | None) -> None:
        if value is None:
            self._execute("DELETE FROM meta WHERE key = ?", (key,))
        else:
            self._execute(
                "INSERT INTO meta(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                (key, value),
            )

    # -- instances ---------------------------------------------------------

    def create_instance(
        self,
        name: str,
        directory: str,
        provider: str | None,
        model: str | None,
        now: float,
        agent: str = "freehive",
    ) -> dict[str, Any]:
        self._execute(
            "INSERT INTO instances(name, dir, provider, model, agent, created_at) VALUES(?, ?, ?, ?, ?, ?)",
            (name, directory, provider, model, agent or "freehive", now),
        )
        inst = self.get_instance(name)
        assert inst is not None
        return inst

    def get_instance(self, name: str) -> dict[str, Any] | None:
        return self._fetchone("SELECT * FROM instances WHERE name = ?", (name,))

    def list_instances(self) -> list[dict[str, Any]]:
        return self._fetchall("SELECT * FROM instances ORDER BY name")

    def delete_instance(self, name: str) -> bool:
        cur = self._execute("DELETE FROM instances WHERE name = ?", (name,))
        return cur.rowcount > 0

    # -- sessions ----------------------------------------------------------

    def create_session(
        self,
        session_id: str,
        instance: str,
        provider: str | None,
        model: str | None,
        now: float,
    ) -> dict[str, Any]:
        self._execute(
            "INSERT INTO sessions(id, instance, provider, model, run_state, created_at, updated_at) "
            "VALUES(?, ?, ?, ?, NULL, ?, ?)",
            (session_id, instance, provider, model, now, now),
        )
        session = self.get_session(session_id)
        assert session is not None
        return session

    def get_session(self, session_id: str) -> dict[str, Any] | None:
        return self._fetchone("SELECT * FROM sessions WHERE id = ?", (session_id,))

    def update_session_state(self, session_id: str, run_state: str, now: float) -> None:
        self._execute(
            "UPDATE sessions SET run_state = ?, updated_at = ? WHERE id = ?",
            (run_state, now, session_id),
        )

    def update_session_route(self, session_id: str, provider: str | None, model: str | None, now: float) -> None:
        self._execute(
            "UPDATE sessions SET provider = ?, model = ?, updated_at = ? WHERE id = ?",
            (provider, model, now, session_id),
        )

    def touch_session(self, session_id: str, now: float) -> None:
        self._execute("UPDATE sessions SET updated_at = ? WHERE id = ?", (now, session_id))

    def session_count_for_instance(self, instance: str) -> int:
        row = self._fetchone("SELECT COUNT(*) AS n FROM sessions WHERE instance = ?", (instance,))
        return int(row["n"]) if row else 0

    def list_sessions(self, instance: str | None = None, limit: int = 100) -> list[dict[str, Any]]:
        sql = (
            "SELECT s.*, (SELECT COUNT(*) FROM runs r WHERE r.session_id = s.id) AS run_count "
            "FROM sessions s"
        )
        params: list[Any] = []
        if instance:
            sql += " WHERE s.instance = ?"
            params.append(instance)
        sql += " ORDER BY s.updated_at DESC LIMIT ?"
        params.append(max(1, min(500, int(limit))))
        rows = self._fetchall(sql, params)
        for row in rows:
            row["last_run"] = self.latest_run_for_session(row["id"])
        return rows

    # -- runs --------------------------------------------------------------

    def create_run(
        self,
        run_id: str,
        session_id: str,
        instance: str,
        prompt: str,
        provider: str | None,
        model: str | None,
        timeout_seconds: float,
        now: float,
    ) -> dict[str, Any]:
        self._execute(
            """
            INSERT INTO runs(
                id, session_id, instance, prompt, provider, model,
                resolved_provider, resolved_model, status, created_at,
                timeout_seconds, last_activity_at, last_activity
            )
            VALUES(?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?, ?, ?)
            """,
            (run_id, session_id, instance, prompt, provider, model, QUEUED, now, timeout_seconds, now, "queued"),
        )
        run = self.get_run(run_id)
        assert run is not None
        return run

    def get_run(self, run_id: str) -> dict[str, Any] | None:
        return self._fetchone("SELECT * FROM runs WHERE id = ?", (run_id,))

    def run_exists(self, run_id: str) -> bool:
        return self.get_run(run_id) is not None

    def session_exists(self, session_id: str) -> bool:
        return self.get_session(session_id) is not None

    def update_run(self, run_id: str, **fields: Any) -> None:
        unknown = set(fields) - RUN_UPDATABLE
        if unknown:
            raise ValueError(f"cannot update run fields: {sorted(unknown)}")
        if not fields:
            return
        assignments = ", ".join(f"{name} = ?" for name in fields)
        self._execute(f"UPDATE runs SET {assignments} WHERE id = ?", list(fields.values()) + [run_id])

    def runs_for_session(self, session_id: str) -> list[dict[str, Any]]:
        return self._fetchall("SELECT * FROM runs WHERE session_id = ? ORDER BY seq", (session_id,))

    def latest_run_for_session(self, session_id: str) -> dict[str, Any] | None:
        return self._fetchone("SELECT * FROM runs WHERE session_id = ? ORDER BY seq DESC LIMIT 1", (session_id,))

    def runs_for_instance(self, instance: str, limit: int | None = None) -> list[dict[str, Any]]:
        if limit:
            return self._fetchall("SELECT * FROM runs WHERE instance = ? ORDER BY seq DESC LIMIT ?", (instance, limit))
        return self._fetchall("SELECT * FROM runs WHERE instance = ? ORDER BY seq DESC", (instance,))

    def queued_runs(self) -> list[dict[str, Any]]:
        return self._fetchall("SELECT * FROM runs WHERE status = ? ORDER BY seq", (QUEUED,))

    def runs_in_status(self, statuses: Iterable[str]) -> list[dict[str, Any]]:
        statuses = list(statuses)
        marks = ",".join("?" for _ in statuses)
        return self._fetchall(f"SELECT * FROM runs WHERE status IN ({marks}) ORDER BY seq", statuses)

    def recent_runs(self, limit: int = 10) -> list[dict[str, Any]]:
        return self._fetchall("SELECT * FROM runs ORDER BY seq DESC LIMIT ?", (limit,))

    def run_status_counts(self) -> dict[str, int]:
        rows = self._fetchall("SELECT status, COUNT(*) AS n FROM runs GROUP BY status")
        return {str(row["status"]): int(row["n"]) for row in rows}

    def session_active_count(self, session_id: str) -> int:
        row = self._fetchone(
            "SELECT COUNT(*) AS n FROM runs WHERE session_id = ? AND status IN ('queued', 'running', 'waiting_for_input')",
            (session_id,),
        )
        return int(row["n"]) if row else 0

    def count_runs_for_instance(self, instance: str, statuses: Iterable[str]) -> int:
        statuses = list(statuses)
        marks = ",".join("?" for _ in statuses)
        row = self._fetchone(
            f"SELECT COUNT(*) AS n FROM runs WHERE instance = ? AND status IN ({marks})",
            [instance] + statuses,
        )
        return int(row["n"]) if row else 0

    # -- events ------------------------------------------------------------

    def add_event(self, session_id: str, run_id: str, ev_type: str, data: Any, ts: float | None = None) -> dict[str, Any]:
        ts = time.time() if ts is None else ts
        payload = json.dumps(data if data is not None else {}, ensure_ascii=False)
        cur = self._execute(
            "INSERT INTO events(session_id, run_id, ts, type, data) VALUES(?, ?, ?, ?, ?)",
            (session_id, run_id, ts, ev_type, payload),
        )
        return {
            "seq": int(cur.lastrowid or 0),
            "session_id": session_id,
            "run_id": run_id,
            "ts": ts,
            "type": ev_type,
            "data": json.loads(payload),
        }

    def events_for_session(self, session_id: str, after_seq: int = 0) -> list[dict[str, Any]]:
        rows = self._fetchall(
            "SELECT seq, session_id, run_id, ts, type, data FROM events WHERE session_id = ? AND seq > ? ORDER BY seq",
            (session_id, after_seq),
        )
        for row in rows:
            try:
                row["data"] = json.loads(row["data"])
            except Exception:
                row["data"] = {"raw": row["data"]}
        return rows

    def events_for_run(self, run_id: str) -> list[dict[str, Any]]:
        rows = self._fetchall(
            "SELECT seq, session_id, run_id, ts, type, data FROM events WHERE run_id = ? ORDER BY seq",
            (run_id,),
        )
        for row in rows:
            try:
                row["data"] = json.loads(row["data"])
            except Exception:
                row["data"] = {"raw": row["data"]}
        return rows

    def events_for_type(self, ev_type: str) -> list[dict[str, Any]]:
        rows = self._fetchall(
            "SELECT seq, session_id, run_id, ts, type, data FROM events WHERE type = ? ORDER BY seq",
            (ev_type,),
        )
        for row in rows:
            try:
                row["data"] = json.loads(row["data"])
            except Exception:
                row["data"] = {"raw": row["data"]}
        return rows

    # -- approvals ---------------------------------------------------------

    def create_approval(
        self,
        req_id: str,
        run_id: str,
        session_id: str,
        kind: str,
        summary: str,
        detail: Any,
        created_at: float,
        expires_at: float,
    ) -> dict[str, Any]:
        detail_json = json.dumps(detail, ensure_ascii=False) if detail is not None else None
        self._execute(
            """
            INSERT INTO approvals(id, run_id, session_id, kind, summary, detail, status, created_at, expires_at, decided_at)
            VALUES(?, ?, ?, ?, ?, ?, 'pending', ?, ?, NULL)
            """,
            (req_id, run_id, session_id, kind, summary, detail_json, created_at, expires_at),
        )
        approval = self.get_approval(req_id)
        assert approval is not None
        return approval

    def _decode_approval(self, row: dict[str, Any]) -> dict[str, Any]:
        if row.get("detail"):
            try:
                row["detail"] = json.loads(row["detail"])
            except Exception:
                pass
        return row

    def get_approval(self, req_id: str) -> dict[str, Any] | None:
        row = self._fetchone("SELECT * FROM approvals WHERE id = ?", (req_id,))
        return self._decode_approval(row) if row is not None else None

    def update_approval(self, req_id: str, status: str, decided_at: float | None) -> None:
        self._execute(
            "UPDATE approvals SET status = ?, decided_at = ? WHERE id = ?",
            (status, decided_at, req_id),
        )

    def pending_approvals(self) -> list[dict[str, Any]]:
        rows = self._fetchall("SELECT * FROM approvals WHERE status = 'pending' ORDER BY created_at")
        return [self._decode_approval(row) for row in rows]

    def pending_approvals_for_run(self, run_id: str) -> list[dict[str, Any]]:
        rows = self._fetchall(
            "SELECT * FROM approvals WHERE run_id = ? AND status = 'pending' ORDER BY created_at",
            (run_id,),
        )
        return [self._decode_approval(row) for row in rows]

    def pending_approvals_for_session(self, session_id: str) -> list[dict[str, Any]]:
        rows = self._fetchall(
            "SELECT * FROM approvals WHERE session_id = ? AND status = 'pending' ORDER BY created_at",
            (session_id,),
        )
        return [self._decode_approval(row) for row in rows]

    def approvals_for_session(self, session_id: str) -> list[dict[str, Any]]:
        rows = self._fetchall(
            "SELECT * FROM approvals WHERE session_id = ? ORDER BY created_at, id",
            (session_id,),
        )
        return [self._decode_approval(row) for row in rows]

    # -- schedules ---------------------------------------------------------

    def create_schedule(
        self,
        schedule_id: str,
        instance: str,
        prompt: str,
        provider: str | None,
        model: str | None,
        at: float,
        now: float,
    ) -> dict[str, Any]:
        self._execute(
            """
            INSERT INTO schedules(id, instance, prompt, provider, model, at, created_at, status, run_id, session_id, error)
            VALUES(?, ?, ?, ?, ?, ?, ?, 'pending', NULL, NULL, NULL)
            """,
            (schedule_id, instance, prompt, provider, model, at, now),
        )
        schedule = self.get_schedule(schedule_id)
        assert schedule is not None
        return schedule

    def get_schedule(self, schedule_id: str) -> dict[str, Any] | None:
        return self._fetchone("SELECT * FROM schedules WHERE id = ?", (schedule_id,))

    def list_schedules(self) -> list[dict[str, Any]]:
        return self._fetchall("SELECT * FROM schedules ORDER BY seq")

    def due_schedules(self, now: float) -> list[dict[str, Any]]:
        return self._fetchall(
            "SELECT * FROM schedules WHERE status = 'pending' AND at <= ? ORDER BY at, seq",
            (now,),
        )

    def update_schedule(self, schedule_id: str, **fields: Any) -> None:
        allowed = {"status", "run_id", "session_id", "error"}
        unknown = set(fields) - allowed
        if unknown:
            raise ValueError(f"cannot update schedule fields: {sorted(unknown)}")
        if not fields:
            return
        assignments = ", ".join(f"{name} = ?" for name in fields)
        self._execute(f"UPDATE schedules SET {assignments} WHERE id = ?", list(fields.values()) + [schedule_id])

    def delete_schedule(self, schedule_id: str) -> bool:
        cur = self._execute("DELETE FROM schedules WHERE id = ?", (schedule_id,))
        return cur.rowcount > 0

    # -- projects ----------------------------------------------------------

    def create_project(
        self,
        name: str,
        directory: str,
        description: str,
        orchestrator: str,
        orchestrator_model: str | None,
        now: float,
    ) -> dict[str, Any]:
        self._execute(
            "INSERT INTO projects(name, description, directory, orchestrator, orchestrator_model, plan, created_at, updated_at) "
            "VALUES(?, ?, ?, ?, ?, NULL, ?, ?)",
            (name, description, directory, orchestrator, orchestrator_model, now, now),
        )
        project = self.get_project(name)
        assert project is not None
        return project

    def get_project(self, name: str) -> dict[str, Any] | None:
        return self._fetchone("SELECT * FROM projects WHERE name = ?", (name,))

    def list_projects(self) -> list[dict[str, Any]]:
        return self._fetchall("SELECT * FROM projects ORDER BY name")

    def update_project(self, name: str, **fields: Any) -> None:
        allowed = {"description", "orchestrator", "orchestrator_model", "plan", "updated_at"}
        unknown = set(fields) - allowed
        if unknown:
            raise ValueError(f"cannot update project fields: {sorted(unknown)}")
        if not fields:
            return
        assignments = ", ".join(f"{key} = ?" for key in fields)
        self._execute(f"UPDATE projects SET {assignments} WHERE name = ?", list(fields.values()) + [name])

    def set_project_plan(self, name: str, plan: dict[str, Any] | None, now: float) -> None:
        payload = json.dumps(plan, ensure_ascii=False) if plan is not None else None
        self._execute(
            "UPDATE projects SET plan = ?, updated_at = ? WHERE name = ?",
            (payload, now, name),
        )

    def delete_project(self, name: str) -> bool:
        self._execute("DELETE FROM project_agents WHERE project = ?", (name,))
        cur = self._execute("DELETE FROM projects WHERE name = ?", (name,))
        return cur.rowcount > 0

    def recover_stale_plans(self, now: float, error: str) -> tuple[list[tuple[str, dict[str, Any]]], list[str]]:
        """Find plans interrupted by a restart.

        Running plans with tasks can resume. Planning plans and empty running
        plans are marked failed.
        """
        resumable: list[tuple[str, dict[str, Any]]] = []
        failed: list[str] = []
        for row in self.list_projects():
            plan: Any = None
            if row.get("plan"):
                try:
                    plan = json.loads(row["plan"])
                except Exception:
                    plan = None
            if not isinstance(plan, dict):
                continue
            status = plan.get("status")
            if status == "running" and plan.get("tasks"):
                resumable.append((row["name"], plan))
                continue
            if status in ("running", "planning"):
                plan["status"] = "failed"
                plan["error"] = error if status == "running" else "Service stopped while the plan was being planned."
                plan["finished_at"] = iso_time(now)
                plan["updated_at"] = iso_time(now)
                self.set_project_plan(row["name"], plan, now)
                failed.append(row["name"])
        return resumable, failed

    def fail_running_plans(self, now: float, error: str) -> list[str]:
        failed: list[str] = []
        for row in self.list_projects():
            plan: Any = None
            if row.get("plan"):
                try:
                    plan = json.loads(row["plan"])
                except Exception:
                    plan = None
            if isinstance(plan, dict) and plan.get("status") == "running":
                plan["status"] = "failed"
                plan["error"] = error
                plan["finished_at"] = iso_time(now)
                self.set_project_plan(row["name"], plan, now)
                failed.append(row["name"])
        return failed

    def list_project_agents(self, project: str) -> list[dict[str, Any]]:
        return self._fetchall(
            "SELECT * FROM project_agents WHERE project = ? ORDER BY created_at, name",
            (project,),
        )

    def get_project_agent(self, project: str, name: str) -> dict[str, Any] | None:
        return self._fetchone(
            "SELECT * FROM project_agents WHERE project = ? AND name = ?",
            (project, name),
        )

    def add_project_agent(
        self,
        project: str,
        name: str,
        agent: str,
        role: str,
        provider: str | None,
        model: str | None,
        now: float,
    ) -> dict[str, Any]:
        self._execute(
            "INSERT INTO project_agents(project, name, agent, role, provider, model, created_at) "
            "VALUES(?, ?, ?, ?, ?, ?, ?)",
            (project, name, agent, role, provider, model, now),
        )
        row = self.get_project_agent(project, name)
        assert row is not None
        return row

    def remove_project_agent(self, project: str, name: str) -> bool:
        cur = self._execute(
            "DELETE FROM project_agents WHERE project = ? AND name = ?",
            (project, name),
        )
        return cur.rowcount > 0

    # -- notifications -----------------------------------------------------

    def create_notification(
        self,
        notification_id: str,
        kind: str,
        level: str,
        title: str,
        body: str,
        route: str | None,
        ref: str | None,
        now: float,
        *,
        keep: int = 500,
    ) -> dict[str, Any] | None:
        self._execute(
            """
            INSERT INTO notifications(id, kind, level, title, body, route, ref, created_at, read_at)
            VALUES(?, ?, ?, ?, ?, ?, ?, ?, NULL)
            """,
            (notification_id, kind, level, title, body, route, ref, now),
        )
        self._execute(
            "DELETE FROM notifications WHERE seq NOT IN "
            "(SELECT seq FROM notifications ORDER BY seq DESC LIMIT ?)",
            (max(1, int(keep)),),
        )
        return self.get_notification(notification_id)

    def get_notification(self, notification_id: str) -> dict[str, Any] | None:
        return self._fetchone("SELECT * FROM notifications WHERE id = ?", (notification_id,))

    def list_notifications(self, limit: int = 100, *, unread_only: bool = False) -> list[dict[str, Any]]:
        try:
            limit_i = max(1, min(500, int(limit)))
        except (TypeError, ValueError):
            limit_i = 100
        where = "WHERE read_at IS NULL " if unread_only else ""
        return self._fetchall(
            f"SELECT * FROM notifications {where}ORDER BY seq DESC LIMIT ?",
            (limit_i,),
        )

    def notification_count(self) -> int:
        row = self._fetchone("SELECT COUNT(*) AS n FROM notifications")
        return int(row["n"]) if row else 0

    def unread_notification_count(self) -> int:
        row = self._fetchone("SELECT COUNT(*) AS n FROM notifications WHERE read_at IS NULL")
        return int(row["n"]) if row else 0

    def mark_notification_read(self, notification_id: str, now: float) -> dict[str, Any] | None:
        row = self.get_notification(notification_id)
        if row is None:
            return None
        if row.get("read_at") is None:
            self._execute(
                "UPDATE notifications SET read_at = ? WHERE id = ? AND read_at IS NULL",
                (now, notification_id),
            )
            row = self.get_notification(notification_id) or row
        return row

    def mark_all_notifications_read(self, now: float) -> int:
        cur = self._execute("UPDATE notifications SET read_at = ? WHERE read_at IS NULL", (now,))
        return cur.rowcount

    def clear_notifications(self) -> int:
        cur = self._execute("DELETE FROM notifications")
        return cur.rowcount

    # -- recovery ----------------------------------------------------------

    def recover_after_restart(self, now: float) -> list[dict[str, Any]]:
        """Mark runs that were active at service stop as interrupted.

        Queued runs stay queued and are picked up again by the scheduler.
        Pending approvals are denied.
        """
        interrupted: list[dict[str, Any]] = []
        for run in self.runs_in_status(ACTIVE_STATUSES):
            wait_seconds = float(run.get("wait_seconds") or 0.0)
            waiting_since = run.get("waiting_since")
            if waiting_since:
                wait_seconds += max(0.0, now - float(waiting_since))
            started_at = run.get("started_at") or now
            elapsed_ms = int(max(0.0, now - float(started_at) - wait_seconds) * 1000)
            error = "Service stopped while the run was active."
            self.update_run(
                run["id"],
                status="interrupted",
                finished_at=now,
                waiting_since=None,
                wait_seconds=wait_seconds,
                elapsed_ms=elapsed_ms,
                error=error,
                last_activity_at=now,
                last_activity="interrupted",
            )
            self.add_event(
                run["session_id"],
                run["id"],
                "run_finished",
                {"status": "interrupted", "error": error, "elapsed_ms": elapsed_ms},
                ts=now,
            )
            interrupted.append(self.get_run(run["id"]) or run)
        for approval in self.pending_approvals():
            self.update_approval(approval["id"], "denied", now)
        return interrupted
