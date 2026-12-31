"""Usage metrics, API key slots and task reviews for FreeHive.

The store keeps three kinds of data in the service SQLite database (see
``freehive.db``):

* key slots (``api_keys``): opaque ids for configured API keys,
* call metrics (``metric_calls``): one row per provider, agent or probe call,
* task reviews (``task_reviews``): reviewer scores for project task attempts.

Privacy
-------
API key values and raw error messages are never stored here. A configured key
is identified by a fingerprint: HMAC-SHA256 with a random per-install salt
(``<data_dir>/metrics_salt``, mode 0600) over provider, account and key. The
fingerprint stays in the database and is never returned or displayed; callers
only see the opaque ``key_id``. Errors are recorded as a short ``error_type``
code only.

Call sources are limited to ``run``, ``delegate``, ``project_task``,
``orchestrator``, ``review`` and ``probe``. Probe calls count toward usage
(calls, probes, tokens, elapsed_ms, errors output fields and last_used) but are
excluded from reliability (successes, failures, success_rate, quality_score
attempts and the ``errors`` breakdown). Keyless and agentic calls use
``key_id=None``.

Scoring
-------
``quality_score(attempts, successes, review_avg=None)``
    Returns 0.5 when there is no history (``attempts <= 0``). Otherwise::

        success = (successes + 2) / (attempts + 4)
        if review_avg is None:
            raw = success
        else:
            raw = 0.7 * success + 0.3 * clamp((review_avg - 1) / 4, 0, 1)
        return 0.5 + (attempts / (attempts + 5)) * (raw - 0.5)

``route_score(key_score=None, model_score=None, provider_score=None, agent_score=None)``
    Adapter routes use ``0.40*key + 0.35*model + 0.25*provider``; when
    ``key_score`` is None the provider score fills the key slot. External agent
    routes use ``0.60*agent + 0.40*model``. A route is an external agent route
    when ``agent_score`` is given, or when neither ``key_score`` nor
    ``provider_score`` is given. Missing components default to 0.5.
"""

from __future__ import annotations

import contextlib
import hashlib
import hmac
import json
import os
import re
import secrets
import threading
import time
from pathlib import Path
from typing import Any, Iterable

from .common import data_dir, new_id
from .reviews import VERDICTS, compute_overall

ALLOWED_CALL_SOURCES: tuple[str, ...] = (
    "run",
    "delegate",
    "project_task",
    "orchestrator",
    "review",
    "probe",
)
_PROBE_SOURCE = "probe"
_REVIEW_STATUS_COMPLETED = "completed"
_REVIEW_STATUS_FAILED = "failed"
_DEFAULT_ACCOUNT = "default"
_ERROR_TYPE_RE = re.compile(r"[^a-z0-9_.-]+")
_MAX_ERROR_TYPE_LEN = 48


# ---------------------------------------------------------------------------
# Pure scoring
# ---------------------------------------------------------------------------


def _clamp01(value: float) -> float:
    if value < 0.0:
        return 0.0
    if value > 1.0:
        return 1.0
    return float(value)


def quality_score(attempts: int, successes: int, review_avg: float | None = None) -> float:
    """Return a 0..1 quality score for a key, provider, model or agent.

    No history (``attempts <= 0``) returns 0.5. Otherwise the success rate is
    smoothed with a Beta(2, 2) prior: ``success = (successes + 2) / (attempts + 4)``.
    An optional 1..5 review average is clamped into 0..1 and mixed in with a
    0.3 weight. The result is pulled toward 0.5 when ``attempts`` is small:
    ``0.5 + (attempts / (attempts + 5)) * (raw - 0.5)``.
    """
    attempts_i = max(0, int(attempts))
    successes_i = max(0, int(successes))
    if attempts_i <= 0:
        return 0.5
    success = (successes_i + 2.0) / (attempts_i + 4.0)
    if review_avg is None:
        raw = success
    else:
        review = _clamp01((float(review_avg) - 1.0) / 4.0)
        raw = 0.7 * success + 0.3 * review
    return 0.5 + (attempts_i / (attempts_i + 5.0)) * (raw - 0.5)


def route_score(
    key_score: float | None = None,
    model_score: float | None = None,
    provider_score: float | None = None,
    agent_score: float | None = None,
) -> float:
    """Return a 0..1 routing score for an adapter or external agent route.

    Adapter routes: ``0.40*key + 0.35*model + 0.25*provider``. If
    ``key_score`` is None the provider score is used in the key slot (keyless
    provider). External agent routes: ``0.60*agent + 0.40*model``. A route is
    treated as an external agent route when ``agent_score`` is not None, or
    when both ``key_score`` and ``provider_score`` are None. Missing
    components default to 0.5.
    """
    model = 0.5 if model_score is None else float(model_score)
    provider = 0.5 if provider_score is None else float(provider_score)
    external_agent = agent_score is not None or (key_score is None and provider_score is None)
    if external_agent:
        agent = 0.5 if agent_score is None else float(agent_score)
        return 0.60 * agent + 0.40 * model
    key = provider if key_score is None else float(key_score)
    return 0.40 * key + 0.35 * model + 0.25 * provider


# ---------------------------------------------------------------------------
# Normalization helpers
# ---------------------------------------------------------------------------


def _norm(value: Any) -> str | None:
    if value is None:
        return None
    text = str(value).strip()
    return text or None


def _norm_lower(value: Any) -> str | None:
    text = _norm(value)
    return text.lower() if text else None


def _int_or_none(value: Any, *, minimum: int | None = None) -> int | None:
    if value is None:
        return None
    try:
        number = int(value)
    except (TypeError, ValueError):
        return None
    if minimum is not None and number < minimum:
        number = minimum
    return number


def _check_source(source: Any) -> str:
    value = _norm_lower(source)
    if value not in ALLOWED_CALL_SOURCES:
        raise ValueError(f"invalid call source: {source!r}")
    return value


def _clean_error_type(value: Any) -> str | None:
    """Reduce an error value to a short type token; never keep a message."""
    if value is None:
        return None
    text = str(value).strip().lower()
    if not text:
        return None
    token = text.split()[0]
    token = _ERROR_TYPE_RE.sub("_", token).strip("_")[:_MAX_ERROR_TYPE_LEN]
    return token or None


def _json_text(value: Any) -> str | None:
    if value is None:
        return None
    if isinstance(value, str):
        return value
    return json.dumps(value, ensure_ascii=False)


def _encode_issues(value: Any) -> str | None:
    if value is None:
        return None
    return json.dumps(value, ensure_ascii=False)


def _read_salt_file(path: Path) -> bytes | None:
    try:
        text = path.read_text(encoding="utf-8").strip()
    except OSError:
        return None
    if not text:
        return None
    try:
        salt = bytes.fromhex(text)
    except ValueError:
        return None
    return salt or None


def _new_raw() -> dict[str, Any]:
    return {
        "calls": 0,
        "probes": 0,
        "successes": 0,
        "failures": 0,
        "prompt": 0,
        "completion": 0,
        "total": 0,
        "elapsed_ms": 0,
        "errors": {},
    }


def _add_counts(bucket: dict[str, Any], row: dict[str, Any]) -> None:
    bucket["calls"] += int(row.get("calls") or 0)
    bucket["probes"] += int(row.get("probes") or 0)
    bucket["successes"] += int(row.get("successes") or 0)
    bucket["failures"] += int(row.get("failures") or 0)
    bucket["prompt"] += int(row.get("prompt_tokens") or 0)
    bucket["completion"] += int(row.get("completion_tokens") or 0)
    bucket["total"] += int(row.get("total_tokens") or 0)
    bucket["elapsed_ms"] += int(row.get("elapsed_ms") or 0)


def _add_error(bucket: dict[str, Any], error_type: str, count: int) -> None:
    bucket["errors"][error_type] = bucket["errors"].get(error_type, 0) + int(count)


def _add_review(bucket: dict[str, list[float]], key: str, value: float) -> None:
    slot = bucket.get(key)
    if slot is None:
        bucket[key] = [value, 1]
    else:
        slot[0] += value
        slot[1] += 1


def _bucket_labels(row: dict[str, Any]) -> dict[str, str]:
    provider = _norm_lower(row.get("provider")) or "unknown"
    model = _norm(row.get("model")) or "unknown"
    agent = _norm_lower(row.get("agent")) or "unknown"
    return {"provider": provider, "model": f"{provider}/{model}", "agent": agent}


def _finish_bucket(raw: dict[str, Any], review_sum: float, review_count: int) -> dict[str, Any]:
    attempts = raw["successes"] + raw["failures"]
    review_avg = (review_sum / review_count) if review_count else None
    return {
        "calls": raw["calls"],
        "probes": raw["probes"],
        "successes": raw["successes"],
        "failures": raw["failures"],
        "success_rate": (raw["successes"] / attempts) if attempts else 0.0,
        "tokens": {
            "prompt": raw["prompt"],
            "completion": raw["completion"],
            "total": raw["total"],
        },
        "elapsed_ms": raw["elapsed_ms"],
        "errors": {name: raw["errors"][name] for name in sorted(raw["errors"])},
        "quality_score": quality_score(attempts, raw["successes"], review_avg),
        "review_avg": review_avg,
        "review_count": review_count,
    }


# ---------------------------------------------------------------------------
# Metrics store
# ---------------------------------------------------------------------------


class MetricsStore:
    """Thread-safe metrics, key-slot and review store on top of ``Database``."""

    def __init__(self, db: Any) -> None:
        self.db = db
        self._lock = threading.RLock()
        self._salt_cache: bytes | None = None

    # -- internals ---------------------------------------------------------

    def _rows(self, sql: str, params: Iterable[Any] = ()) -> list[dict[str, Any]]:
        cur = self.db.conn.execute(sql, tuple(params))
        return [dict(row) for row in cur.fetchall()]

    def _row(self, sql: str, params: Iterable[Any] = ()) -> dict[str, Any] | None:
        row = self.db.conn.execute(sql, tuple(params)).fetchone()
        return dict(row) if row is not None else None

    # -- salt and fingerprints ---------------------------------------------

    def _salt_path(self) -> Path:
        return data_dir() / "metrics_salt"

    def _salt(self) -> bytes:
        with self._lock:
            if self._salt_cache:
                return self._salt_cache
            path = self._salt_path()
            with contextlib.suppress(OSError):
                path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
            for _ in range(20):
                raw = _read_salt_file(path)
                if raw:
                    with contextlib.suppress(OSError):
                        os.chmod(path, 0o600)
                    self._salt_cache = raw
                    return raw
                if path.exists():
                    # Another process may be writing the file; wait briefly.
                    time.sleep(0.01)
                    continue
                salt = secrets.token_bytes(32)
                try:
                    fd = os.open(str(path), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
                except FileExistsError:
                    continue
                try:
                    os.write(fd, (salt.hex() + "\n").encode("ascii"))
                finally:
                    os.close(fd)
                with contextlib.suppress(OSError):
                    os.chmod(path, 0o600)
                self._salt_cache = salt
                return salt
            raise RuntimeError(f"could not read metrics salt: {path}")

    def _fingerprint(self, provider: str, account: str, key: str) -> str:
        message = f"{provider}\x00{account}\x00{key}".encode("utf-8")
        return hmac.new(self._salt(), message, hashlib.sha256).hexdigest()

    # -- key slots ---------------------------------------------------------

    def register_key(
        self,
        provider: str,
        account: str | None,
        key: str,
        source: str,
        *,
        now: float | None = None,
    ) -> str:
        """Register or refresh a configured key slot and return its ``key_id``.

        Older keys for the same provider and account are marked inactive, so
        replacing a key starts a new usage series. The same key value in the
        same slot keeps its ``key_id``. The key value and its fingerprint are
        never returned.
        """
        provider_n = _norm_lower(provider)
        if not provider_n:
            raise ValueError("provider is required")
        account_n = _norm_lower(account) or _DEFAULT_ACCOUNT
        source_n = _check_source(source)
        if not key or not str(key).strip():
            raise ValueError("API key is required")
        fingerprint = self._fingerprint(provider_n, account_n, str(key))
        ts = time.time() if now is None else float(now)
        with self._lock:
            conn = self.db.conn
            existing = self._row(
                "SELECT id FROM api_keys WHERE provider = ? AND account = ? AND fingerprint = ?",
                (provider_n, account_n, fingerprint),
            )
            conn.execute(
                "UPDATE api_keys SET active = 0 "
                "WHERE provider = ? AND account = ? AND fingerprint <> ? AND active <> 0",
                (provider_n, account_n, fingerprint),
            )
            if existing is not None:
                key_id = str(existing["id"])
                conn.execute(
                    "UPDATE api_keys SET active = 1, source = ?, "
                    "last_seen = MAX(COALESCE(last_seen, 0), ?) WHERE id = ?",
                    (source_n, ts, key_id),
                )
            else:
                key_id = f"key_{secrets.token_hex(8)}"
                conn.execute(
                    "INSERT INTO api_keys(id, provider, account, source, fingerprint, active, first_seen, last_seen) "
                    "VALUES(?, ?, ?, ?, ?, 1, ?, ?)",
                    (key_id, provider_n, account_n, source_n, fingerprint, ts, ts),
                )
            conn.commit()
        return key_id

    def reconcile_keys(self, present: Iterable[tuple[str, str | None, str]]) -> list[str]:
        """Mark active stored keys that are not in ``present`` inactive.

        ``present`` is an iterable of ``(provider, account, key)`` triples for
        the keys that are configured now. Returns the deactivated ``key_id`` s.
        """
        keep: set[tuple[str, str, str]] = set()
        for item in present or ():
            try:
                provider, account, key = item
            except (TypeError, ValueError):
                continue
            provider_n = _norm_lower(provider)
            if not provider_n or not key or not str(key).strip():
                continue
            account_n = _norm_lower(account) or _DEFAULT_ACCOUNT
            keep.add((provider_n, account_n, self._fingerprint(provider_n, account_n, str(key))))
        deactivated: list[str] = []
        with self._lock:
            conn = self.db.conn
            for row in self._rows("SELECT id, provider, account, fingerprint FROM api_keys WHERE active <> 0"):
                if (row["provider"], row["account"], row["fingerprint"]) in keep:
                    continue
                conn.execute("UPDATE api_keys SET active = 0 WHERE id = ?", (row["id"],))
                deactivated.append(str(row["id"]))
            conn.commit()
        return deactivated

    # -- calls -------------------------------------------------------------

    def record_call(
        self,
        key_id: str | None = None,
        provider: str | None = None,
        model: str | None = None,
        account: str | None = None,
        agent: str | None = None,
        role: str | None = None,
        source: str = "run",
        project: str | None = None,
        task_id: str | None = None,
        run_id: str | None = None,
        ok: bool = True,
        error_type: str | None = None,
        elapsed_ms: int | None = None,
        prompt_tokens: int | None = None,
        completion_tokens: int | None = None,
        total_tokens: int | None = None,
        ts: float | None = None,
    ) -> int:
        """Store one call and return its row id.

        ``key_id=None`` records a keyless or agentic call. When ``key_id`` is
        set, provider and account come from the key slot and its ``last_seen``
        is updated. ``error_type`` is reduced to a short type code; never pass
        raw error messages.
        """
        source_n = _check_source(source)
        provider_n = _norm_lower(provider)
        model_n = _norm(model)
        account_n = _norm_lower(account)
        agent_n = _norm_lower(agent)
        role_n = _norm_lower(role)
        project_n = _norm(project)
        task_n = _norm(task_id)
        run_n = _norm(run_id)
        ok_n = 1 if ok else 0
        error_n = _clean_error_type(error_type)
        elapsed_n = _int_or_none(elapsed_ms, minimum=0)
        prompt_n = _int_or_none(prompt_tokens, minimum=0)
        completion_n = _int_or_none(completion_tokens, minimum=0)
        total_n = _int_or_none(total_tokens, minimum=0)
        if total_n is None and (prompt_n is not None or completion_n is not None):
            total_n = (prompt_n or 0) + (completion_n or 0)
        ts_n = time.time() if ts is None else float(ts)
        with self._lock:
            conn = self.db.conn
            key_n = _norm(key_id)
            if key_n is not None:
                key_row = self._row("SELECT id, provider, account FROM api_keys WHERE id = ?", (key_n,))
                if key_row is None:
                    raise ValueError(f"unknown key_id: {key_n}")
                provider_n = key_row["provider"]
                account_n = key_row["account"]
                conn.execute(
                    "UPDATE api_keys SET last_seen = MAX(COALESCE(last_seen, 0), ?) WHERE id = ?",
                    (ts_n, key_n),
                )
            cur = conn.execute(
                "INSERT INTO metric_calls("
                "ts, key_id, provider, model, account, agent, role, source, project, task_id, run_id, "
                "ok, error_type, elapsed_ms, prompt_tokens, completion_tokens, total_tokens"
                ") VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    ts_n,
                    key_n,
                    provider_n,
                    model_n,
                    account_n,
                    agent_n,
                    role_n,
                    source_n,
                    project_n,
                    task_n,
                    run_n,
                    ok_n,
                    error_n,
                    elapsed_n,
                    prompt_n,
                    completion_n,
                    total_n,
                ),
            )
            conn.commit()
            return int(cur.lastrowid)

    # -- reviews -----------------------------------------------------------

    def _decode_review(self, row: dict[str, Any]) -> dict[str, Any]:
        issues = row.get("issues")
        if issues is not None:
            try:
                row["issues"] = json.loads(issues)
            except (TypeError, ValueError):
                pass
        return row

    def _get_review(self, review_id: str) -> dict[str, Any] | None:
        row = self._row("SELECT * FROM task_reviews WHERE id = ?", (review_id,))
        return self._decode_review(row) if row is not None else None

    def create_review(
        self,
        *,
        project: str | None = None,
        task_id: str | None = None,
        task_attempt: int | None = None,
        worker_provider: str | None = None,
        worker_model: str | None = None,
        worker_account: str | None = None,
        worker_agent: str | None = None,
        reviewer_provider: str | None = None,
        reviewer_model: str | None = None,
        reviewer_account: str | None = None,
        reviewer_agent: str | None = None,
        status: str = "pending",
        ts: float | None = None,
        review_id: str | None = None,
    ) -> dict[str, Any]:
        """Create a pending task review and return its row."""
        rid = _norm(review_id) or new_id("rev")
        ts_n = time.time() if ts is None else float(ts)
        status_n = _norm_lower(status) or "pending"
        with self._lock:
            conn = self.db.conn
            if self._row("SELECT id FROM task_reviews WHERE id = ?", (rid,)) is not None:
                raise ValueError(f"review id already exists: {rid}")
            conn.execute(
                "INSERT INTO task_reviews("
                "id, ts, finished_at, project, task_id, task_attempt, "
                "worker_provider, worker_model, worker_account, worker_agent, "
                "reviewer_provider, reviewer_model, reviewer_account, reviewer_agent, status"
                ") VALUES(?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    rid,
                    ts_n,
                    _norm(project),
                    _norm(task_id),
                    _int_or_none(task_attempt),
                    _norm_lower(worker_provider),
                    _norm(worker_model),
                    _norm_lower(worker_account),
                    _norm_lower(worker_agent),
                    _norm_lower(reviewer_provider),
                    _norm(reviewer_model),
                    _norm_lower(reviewer_account),
                    _norm_lower(reviewer_agent),
                    status_n,
                ),
            )
            conn.commit()
            review = self._get_review(rid)
            assert review is not None
            return review

    def finish_review(
        self,
        review_id: str,
        *,
        status: str = _REVIEW_STATUS_COMPLETED,
        correctness: int | None = None,
        completeness: int | None = None,
        instruction_following: int | None = None,
        overall: float | None = None,
        verdict: str | None = None,
        summary: str | None = None,
        issues: Any = None,
        error: str | None = None,
        raw: Any = None,
        worker_provider: str | None = None,
        worker_model: str | None = None,
        worker_account: str | None = None,
        worker_agent: str | None = None,
        reviewer_provider: str | None = None,
        reviewer_model: str | None = None,
        reviewer_account: str | None = None,
        reviewer_agent: str | None = None,
        finished_at: float | None = None,
    ) -> dict[str, Any] | None:
        """Finish a review with reviewer scores and return the updated row.

        Only the provided fields change. Completed reviews with ``overall`` in
        the 1..5 range contribute to the worker key, provider, model and agent
        in ``usage_report()``. ``error`` is stored as a short error type code.
        Returns None when ``review_id`` is unknown.
        """
        status_n = _norm_lower(status) or _REVIEW_STATUS_COMPLETED
        if status_n not in (_REVIEW_STATUS_COMPLETED, _REVIEW_STATUS_FAILED):
            raise ValueError("review status must be 'completed' or 'failed'")
        with self._lock:
            current = self._row("SELECT status FROM task_reviews WHERE id = ?", (review_id,))
            if current is None:
                return None
            current_status = _norm_lower(current["status"])
            if current_status != "pending":
                return self._get_review(review_id)
            updates: dict[str, Any] = {
                "status": status_n,
                "finished_at": time.time() if finished_at is None else float(finished_at),
            }
            scores: dict[str, int] = {}
            for name, value in (
                ("correctness", correctness),
                ("completeness", completeness),
                ("instruction_following", instruction_following),
            ):
                if value is None:
                    continue
                if isinstance(value, bool) or not isinstance(value, int) or value < 1 or value > 5:
                    return self._get_review(review_id)
                scores[name] = value
                updates[name] = value
            overall_value: float | None = None
            if len(scores) == 3:
                overall_value = compute_overall(
                    scores["correctness"], scores["completeness"], scores["instruction_following"]
                )
            elif overall is not None:
                try:
                    candidate = float(overall)
                except (TypeError, ValueError):
                    return self._get_review(review_id)
                if candidate != candidate or candidate < 1.0 or candidate > 5.0:
                    return self._get_review(review_id)
                overall_value = candidate
            if overall_value is not None:
                updates["overall"] = overall_value
            if verdict is not None:
                verdict_n = str(verdict).strip().lower()
                if verdict_n not in VERDICTS:
                    return self._get_review(review_id)
                updates["verdict"] = verdict_n
            if summary is not None:
                if not isinstance(summary, str):
                    return self._get_review(review_id)
                updates["summary"] = summary
            if issues is not None:
                if not isinstance(issues, (list, tuple)):
                    return self._get_review(review_id)
                updates["issues"] = _encode_issues(issues)
            cleaned_error = _clean_error_type(error)
            if status_n == _REVIEW_STATUS_COMPLETED:
                updates["error"] = None
            elif cleaned_error is not None:
                updates["error"] = cleaned_error
            if raw is not None:
                updates["raw"] = _json_text(raw)
            for field_name, field_value in (
                ("worker_provider", worker_provider),
                ("worker_model", worker_model),
                ("worker_account", worker_account),
                ("worker_agent", worker_agent),
                ("reviewer_provider", reviewer_provider),
                ("reviewer_model", reviewer_model),
                ("reviewer_account", reviewer_account),
                ("reviewer_agent", reviewer_agent),
            ):
                if field_value is not None:
                    updates[field_name] = (
                        _norm_lower(field_value)
                        if field_name.endswith(("provider", "account", "agent"))
                        else _norm(field_value)
                    )
            assignments = ", ".join(f"{name} = ?" for name in updates)
            self.db.conn.execute(
                f"UPDATE task_reviews SET {assignments} WHERE id = ?",
                list(updates.values()) + [review_id],
            )
            self.db.conn.commit()
            return self._get_review(review_id)

    def _review_filters(
        self,
        project: str | None,
        task_id: str | None,
        task_attempt: int | None,
        status: str | None,
    ) -> tuple[list[str], list[Any]]:
        clauses: list[str] = []
        params: list[Any] = []
        if project is not None:
            clauses.append("project = ?")
            params.append(_norm(project))
        if task_id is not None:
            clauses.append("task_id = ?")
            params.append(_norm(task_id))
        if task_attempt is not None:
            clauses.append("task_attempt = ?")
            params.append(int(task_attempt))
        if status is not None:
            clauses.append("status = ?")
            params.append(_norm_lower(status))
        return clauses, params

    def list_reviews(
        self,
        project: str | None = None,
        task_id: str | None = None,
        *,
        task_attempt: int | None = None,
        status: str | None = None,
        limit: int = 100,
    ) -> list[dict[str, Any]]:
        """List reviews, newest first, with optional filters."""
        clauses, params = self._review_filters(project, task_id, task_attempt, status)
        where = f"WHERE {' AND '.join(clauses)} " if clauses else ""
        try:
            limit_i = max(1, min(500, int(limit)))
        except (TypeError, ValueError):
            limit_i = 100
        with self._lock:
            rows = self._rows(
                f"SELECT * FROM task_reviews {where}ORDER BY ts DESC, rowid DESC LIMIT ?",
                params + [limit_i],
            )
        return [self._decode_review(row) for row in rows]

    def latest_review(
        self,
        project: str | None = None,
        task_id: str | None = None,
        *,
        task_attempt: int | None = None,
        status: str | None = None,
    ) -> dict[str, Any] | None:
        """Return the newest review matching the filters, or None."""
        rows = self.list_reviews(
            project,
            task_id,
            task_attempt=task_attempt,
            status=status,
            limit=1,
        )
        return rows[0] if rows else None

    # -- report ------------------------------------------------------------

    def _review_worker_call(self, review: dict[str, Any]) -> dict[str, Any] | None:
        """Find the worker call a review refers to, best worker-field match first."""
        project = _norm(review.get("project"))
        task_id = _norm(review.get("task_id"))
        if project is None and task_id is None:
            return None
        conds = ["source NOT IN ('review', 'probe')"]
        params: list[Any] = []
        if project is not None:
            conds.append("project = ?")
            params.append(project)
        if task_id is not None:
            conds.append("task_id = ?")
            params.append(task_id)
        score_parts: list[str] = []
        score_params: list[Any] = []
        for column in ("provider", "model", "account", "agent"):
            value = review.get(f"worker_{column}")
            if value is not None:
                score_parts.append(f"(CASE WHEN {column} = ? THEN 1 ELSE 0 END)")
                score_params.append(value)
        score_sql = " + ".join(score_parts)
        order_sql = f"({score_sql}) DESC, ts DESC, id DESC" if score_sql else "ts DESC, id DESC"
        return self._row(
            f"SELECT key_id, provider, model, account, agent FROM metric_calls "
            f"WHERE {' AND '.join(conds)} "
            f"ORDER BY {order_sql} LIMIT 1",
            params + score_params,
        )

    def usage_report(self) -> dict[str, Any]:
        """Aggregate call usage, reliability and review quality.

        Returns ``summary``, ``by_key``, ``by_provider``, ``by_model`` (keyed
        ``provider/model``), ``by_agent`` and ``errors``. Each stats bucket has
        calls, probes, successes, failures, success_rate, tokens, elapsed_ms,
        errors, quality_score, review_avg and review_count. ``by_key`` entries
        add key_id, provider, account, source, active and last_used.

        Calls include probe calls; reliability (successes, failures,
        success_rate, quality_score attempts, errors) excludes probe calls.
        Completed reviews with overall 1..5 add to the worker key, provider,
        model and agent they reviewed. Keyless calls (key_id None) appear in
        every bucket except ``by_key``.
        """
        with self._lock:
            key_rows = self._rows(
                "SELECT id, provider, account, source, active, first_seen, last_seen "
                "FROM api_keys ORDER BY first_seen, id"
            )
            combo_rows = self._rows(
                """
                SELECT key_id, provider, model, agent,
                       COUNT(*) AS calls,
                       SUM(CASE WHEN source = 'probe' THEN 1 ELSE 0 END) AS probes,
                       SUM(CASE WHEN source <> 'probe' AND ok = 1 THEN 1 ELSE 0 END) AS successes,
                       SUM(CASE WHEN source <> 'probe' AND ok = 0 THEN 1 ELSE 0 END) AS failures,
                       COALESCE(SUM(prompt_tokens), 0) AS prompt_tokens,
                       COALESCE(SUM(completion_tokens), 0) AS completion_tokens,
                       COALESCE(SUM(total_tokens), 0) AS total_tokens,
                       COALESCE(SUM(elapsed_ms), 0) AS elapsed_ms,
                       MAX(ts) AS last_ts
                FROM metric_calls
                GROUP BY key_id, provider, model, agent
                """
            )
            error_rows = self._rows(
                """
                SELECT key_id, provider, model, agent, error_type, COUNT(*) AS calls
                FROM metric_calls
                WHERE source <> 'probe' AND ok = 0 AND error_type IS NOT NULL
                GROUP BY key_id, provider, model, agent, error_type
                """
            )
            review_rows = self._rows(
                "SELECT * FROM task_reviews "
                "WHERE status = 'completed' AND overall IS NOT NULL "
                "AND overall >= 1 AND overall <= 5 ORDER BY ts, rowid"
            )

            summary_raw = _new_raw()
            provider_raw: dict[str, dict[str, Any]] = {}
            model_raw: dict[str, dict[str, Any]] = {}
            agent_raw: dict[str, dict[str, Any]] = {}
            key_raw: dict[str, dict[str, Any]] = {
                str(row["id"]): _new_raw() for row in key_rows
            }
            key_last_used: dict[str, float] = {}

            for row in combo_rows:
                labels = _bucket_labels(row)
                targets = [
                    summary_raw,
                    provider_raw.setdefault(labels["provider"], _new_raw()),
                    model_raw.setdefault(labels["model"], _new_raw()),
                    agent_raw.setdefault(labels["agent"], _new_raw()),
                ]
                key_id = row.get("key_id")
                if key_id is not None and key_id in key_raw:
                    targets.append(key_raw[key_id])
                    last_ts = row.get("last_ts")
                    if last_ts is not None:
                        prev = key_last_used.get(key_id)
                        if prev is None or last_ts > prev:
                            key_last_used[key_id] = float(last_ts)
                for target in targets:
                    _add_counts(target, row)

            for row in error_rows:
                labels = _bucket_labels(row)
                targets = [
                    summary_raw,
                    provider_raw.setdefault(labels["provider"], _new_raw()),
                    model_raw.setdefault(labels["model"], _new_raw()),
                    agent_raw.setdefault(labels["agent"], _new_raw()),
                ]
                key_id = row.get("key_id")
                if key_id is not None and key_id in key_raw:
                    targets.append(key_raw[key_id])
                error_name = str(row["error_type"])
                for target in targets:
                    _add_error(target, error_name, int(row["calls"] or 0))

            overall_review: list[float] = [0.0, 0]
            provider_review: dict[str, list[float]] = {}
            model_review: dict[str, list[float]] = {}
            agent_review: dict[str, list[float]] = {}
            key_review: dict[str, list[float]] = {}

            for row in review_rows:
                try:
                    value = float(row["overall"])
                except (TypeError, ValueError):
                    continue
                if value < 1.0 or value > 5.0:
                    continue
                overall_review[0] += value
                overall_review[1] += 1
                call = self._review_worker_call(row)
                worker_provider = _norm_lower(row.get("worker_provider")) or (
                    call.get("provider") if call else None
                )
                worker_model = _norm(row.get("worker_model")) or (
                    call.get("model") if call else None
                )
                worker_agent = _norm_lower(row.get("worker_agent")) or (
                    call.get("agent") if call else None
                )
                if worker_provider:
                    _add_review(provider_review, worker_provider, value)
                if worker_model:
                    _add_review(model_review, f"{worker_provider or 'unknown'}/{worker_model}", value)
                if worker_agent:
                    _add_review(agent_review, worker_agent, value)
                if call is not None:
                    key_id = call.get("key_id")
                    if key_id is not None and key_id in key_raw:
                        _add_review(key_review, key_id, value)

            def review_pair(table: dict[str, list[float]], name: str) -> tuple[float, int]:
                slot = table.get(name)
                if not slot:
                    return 0.0, 0
                return float(slot[0]), int(slot[1])

            summary = _finish_bucket(summary_raw, float(overall_review[0]), int(overall_review[1]))

            by_provider: dict[str, Any] = {}
            for name in sorted(set(provider_raw) | set(provider_review)):
                review_sum, review_count = review_pair(provider_review, name)
                by_provider[name] = _finish_bucket(
                    provider_raw.get(name) or _new_raw(), review_sum, review_count
                )

            by_model: dict[str, Any] = {}
            for name in sorted(set(model_raw) | set(model_review)):
                review_sum, review_count = review_pair(model_review, name)
                by_model[name] = _finish_bucket(
                    model_raw.get(name) or _new_raw(), review_sum, review_count
                )

            by_agent: dict[str, Any] = {}
            for name in sorted(set(agent_raw) | set(agent_review)):
                review_sum, review_count = review_pair(agent_review, name)
                by_agent[name] = _finish_bucket(
                    agent_raw.get(name) or _new_raw(), review_sum, review_count
                )

            by_key: dict[str, Any] = {}
            for row in key_rows:
                key_id = str(row["id"])
                review_sum, review_count = review_pair(key_review, key_id)
                entry = _finish_bucket(key_raw.get(key_id) or _new_raw(), review_sum, review_count)
                entry.update(
                    {
                        "key_id": key_id,
                        "provider": row["provider"],
                        "account": row["account"],
                        "source": row["source"],
                        "active": bool(row["active"]),
                        "last_used": key_last_used.get(key_id),
                    }
                )
                by_key[key_id] = entry

            return {
                "summary": summary,
                "by_key": by_key,
                "by_provider": by_provider,
                "by_model": by_model,
                "by_agent": by_agent,
                "errors": dict(summary["errors"]),
            }
