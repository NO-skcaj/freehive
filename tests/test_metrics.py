"""Tests for freehive.metrics and the metrics tables in freehive.db."""

from __future__ import annotations

import json
import os
import sqlite3
import tempfile
import unittest

from freehive.common import data_dir
from freehive.db import SCHEMA_VERSION, Database
from freehive.metrics import (
    ALLOWED_CALL_SOURCES,
    MetricsStore,
    quality_score,
    route_score,
)


class MetricsTestCase(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        self._old_data_dir = os.environ.get("FH_DATA_DIR")
        os.environ["FH_DATA_DIR"] = self._tmp.name
        self.db_path = str(data_dir() / "freehive.db")
        self.db: Database | None = None
        self.store: MetricsStore | None = None

    def tearDown(self) -> None:
        if self.db is not None:
            self.db.close()
        if self._old_data_dir is None:
            os.environ.pop("FH_DATA_DIR", None)
        else:
            os.environ["FH_DATA_DIR"] = self._old_data_dir
        self._tmp.cleanup()

    def open_store(self) -> tuple[Database, MetricsStore]:
        self.db = Database(self.db_path)
        self.store = MetricsStore(self.db)
        return self.db, self.store

    def reopen(self) -> tuple[Database, MetricsStore]:
        if self.db is not None:
            self.db.close()
        self.db = Database(self.db_path)
        self.store = MetricsStore(self.db)
        return self.db, self.store

    # -- tests -------------------------------------------------------------

    def test_old_schema_migration(self) -> None:
        conn = sqlite3.connect(self.db_path)
        conn.executescript(
            """
            CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);
            INSERT INTO meta(key, value) VALUES('schema_version', '5');
            CREATE TABLE instances (
                name TEXT PRIMARY KEY, dir TEXT NOT NULL, provider TEXT, model TEXT,
                created_at REAL NOT NULL
            );
            INSERT INTO instances(name, dir, provider, model, created_at)
            VALUES('old', '/tmp/old', 'openrouter', 'm1', 1.0);
            CREATE TABLE runs (
                seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE,
                session_id TEXT NOT NULL, instance TEXT NOT NULL, prompt TEXT NOT NULL,
                provider TEXT, model TEXT, resolved_provider TEXT, resolved_model TEXT,
                status TEXT NOT NULL, created_at REAL NOT NULL, started_at REAL,
                finished_at REAL, waiting_since REAL,
                wait_seconds REAL NOT NULL DEFAULT 0, elapsed_ms INTEGER,
                timeout_seconds REAL, last_activity_at REAL, last_activity TEXT,
                error TEXT, answer TEXT, output_json TEXT,
                changed_files TEXT NOT NULL DEFAULT '[]'
            );
            INSERT INTO runs(id, session_id, instance, prompt, status, created_at)
            VALUES('run_old', 'ses_old', 'old', 'hi', 'succeeded', 2.0);
            """
        )
        conn.commit()
        conn.close()

        db, _store = self.open_store()
        self.assertEqual(SCHEMA_VERSION, 6)
        self.assertEqual(db.meta_get("schema_version"), "6")
        tables = {
            row["name"]
            for row in db.conn.execute("SELECT name FROM sqlite_master WHERE type='table'")
        }
        for name in ("api_keys", "metric_calls", "task_reviews"):
            self.assertIn(name, tables)
        old_instance = db.get_instance("old")
        self.assertEqual(old_instance["agent"], "freehive")
        self.assertEqual(db.get_run("run_old")["prompt"], "hi")

        required = {
            "api_keys": {
                "id", "provider", "account", "source", "fingerprint", "active",
                "first_seen", "last_seen",
            },
            "metric_calls": {
                "id", "ts", "key_id", "provider", "model", "account", "agent",
                "role", "source", "project", "task_id", "run_id", "ok",
                "error_type", "elapsed_ms", "prompt_tokens", "completion_tokens",
                "total_tokens",
            },
            "task_reviews": {
                "id", "ts", "finished_at", "project", "task_id", "task_attempt",
                "worker_provider", "worker_model", "worker_account", "worker_agent",
                "reviewer_provider", "reviewer_model", "reviewer_account",
                "reviewer_agent", "status", "correctness", "completeness",
                "instruction_following", "overall", "verdict", "summary", "issues",
                "error", "raw",
            },
        }
        for table, columns in required.items():
            actual = {
                row["name"] for row in db.conn.execute(f"PRAGMA table_info({table})")
            }
            self.assertTrue(columns <= actual, f"{table} missing {columns - actual}")
        indexes = {
            row["name"]
            for row in db.conn.execute("SELECT name FROM sqlite_master WHERE type='index'")
        }
        for name in (
            "idx_metric_calls_ts",
            "idx_metric_calls_provider_model",
            "idx_metric_calls_key",
            "idx_metric_calls_project_task",
            "idx_task_reviews_status",
        ):
            self.assertIn(name, indexes)

        # Reopening an upgraded database is safe and keeps the version.
        self.reopen()
        self.assertEqual(self.db.meta_get("schema_version"), "6")

    def test_key_registration_and_privacy(self) -> None:
        db, store = self.open_store()
        key = "sk-secret-value-123456"
        key_id = store.register_key("openrouter", "default", key, "run")
        self.assertTrue(key_id.startswith("key_"))
        self.assertNotIn(key, key_id)

        row = dict(db.conn.execute("SELECT * FROM api_keys WHERE id = ?", (key_id,)).fetchone())
        self.assertEqual(row["provider"], "openrouter")
        self.assertEqual(row["account"], "default")
        self.assertEqual(row["source"], "run")
        self.assertEqual(row["active"], 1)
        self.assertEqual(len(row["fingerprint"]), 64)
        int(row["fingerprint"], 16)
        self.assertNotEqual(row["fingerprint"], key)
        self.assertNotIn(key, row["fingerprint"])
        self.assertEqual(row["first_seen"], row["last_seen"])
        fingerprint = row["fingerprint"]

        salt_path = data_dir() / "metrics_salt"
        self.assertTrue(salt_path.is_file())
        self.assertEqual(salt_path.stat().st_mode & 0o777, 0o600)
        salt_before = salt_path.read_bytes()
        self.assertNotIn(key.encode(), salt_before)

        # Same key slot is idempotent, also from a new store instance.
        self.assertEqual(store.register_key("openrouter", "default", key, "run"), key_id)
        self.reopen()
        self.assertEqual(self.store.register_key("openrouter", "default", key, "delegate"), key_id)
        self.assertEqual(salt_path.read_bytes(), salt_before)
        row = dict(
            self.db.conn.execute("SELECT * FROM api_keys WHERE id = ?", (key_id,)).fetchone()
        )
        self.assertEqual(row["source"], "delegate")

        # Other accounts, providers and key values are different slots.
        k_account = self.store.register_key("openrouter", "work", key, "run")
        k_provider = self.store.register_key("gemini", "default", key, "run")
        k_value = self.store.register_key("gemini", "default", key + "-x", "run")
        self.assertEqual(len({key_id, k_account, k_provider, k_value}), 4)
        self.assertEqual(
            self.db.conn.execute("SELECT COUNT(*) FROM api_keys").fetchone()[0], 4
        )

        # The report and tables never expose the key value or fingerprint.
        report = self.store.usage_report()
        report_text = json.dumps(report)
        self.assertNotIn(key, report_text)
        self.assertNotIn(fingerprint, report_text)
        for table in ("api_keys", "metric_calls", "task_reviews"):
            for table_row in self.db.conn.execute(f"SELECT * FROM {table}"):
                self.assertNotIn(key, json.dumps(dict(table_row)))

        # Validation.
        with self.assertRaises(ValueError):
            self.store.register_key("openrouter", "default", "", "run")
        with self.assertRaises(ValueError):
            self.store.register_key("openrouter", "default", "k", "bogus")
        with self.assertRaises(ValueError):
            self.store.register_key("", "default", "k", "run")

    def test_key_rotation_and_reconcile(self) -> None:
        _db, store = self.open_store()
        first = store.register_key("openrouter", "default", "sk-one", "run")
        store.record_call(key_id=first, provider="openrouter", model="m1", source="run", ok=True, ts=10.0)
        second = store.register_key("openrouter", "default", "sk-two", "run")
        self.assertNotEqual(first, second)

        report = store.usage_report()
        self.assertIs(report["by_key"][first]["active"], False)
        self.assertIs(report["by_key"][second]["active"], True)
        self.assertEqual(report["by_key"][first]["calls"], 1)
        self.assertEqual(report["by_key"][second]["calls"], 0)
        self.assertEqual(report["by_key"][second]["last_used"], None)

        store.record_call(key_id=second, provider="openrouter", model="m1", source="run", ok=True, ts=20.0)
        self.assertEqual(store.usage_report()["by_key"][second]["calls"], 1)

        # A key for another provider is not touched by rotation.
        other_provider = store.register_key("gemini", "default", "sk-g", "run")
        self.assertIs(store.usage_report()["by_key"][other_provider]["active"], True)

        # Reconcile keeps present keys active and marks absent ones inactive.
        self.assertEqual(
            store.reconcile_keys(
                [("openrouter", "default", "sk-two"), ("gemini", "default", "sk-g")]
            ),
            [],
        )
        deactivated = store.reconcile_keys([("gemini", "default", "sk-g"), ("openrouter", "default", "sk-one")])
        self.assertEqual(deactivated, [second])
        report = store.usage_report()
        self.assertIs(report["by_key"][second]["active"], False)
        self.assertIs(report["by_key"][first]["active"], False)  # reconcile does not reactivate
        self.assertIs(report["by_key"][other_provider]["active"], True)
        self.assertEqual(report["by_key"][second]["calls"], 1)

        # Rotating back to an earlier key reuses its slot and series.
        self.assertEqual(store.register_key("openrouter", "default", "sk-one", "run"), first)
        report = store.usage_report()
        self.assertIs(report["by_key"][first]["active"], True)
        self.assertEqual(report["by_key"][first]["calls"], 1)
        self.assertIs(report["by_key"][second]["active"], False)

        # Reconciling with nothing present deactivates every active key.
        deactivated = store.reconcile_keys([])
        self.assertEqual(set(deactivated), {first, other_provider})
        self.assertTrue(all(not entry["active"] for entry in store.usage_report()["by_key"].values()))

    def test_call_token_and_error_aggregation(self) -> None:
        db, store = self.open_store()
        key_id = store.register_key("openrouter", "default", "sk-key-a", "run")

        first_id = store.record_call(
            key_id=key_id, provider="openrouter", model="m1", account="default",
            agent="freehive", role="general", source="run", project="proj",
            task_id="t1", run_id="run_1", ok=True, elapsed_ms=100,
            prompt_tokens=10, completion_tokens=5, ts=1000.0,
        )
        second_id = store.record_call(
            key_id=key_id, provider="openrouter", model="m1", account="default",
            agent="freehive", role="coder", source="delegate", project="proj",
            task_id="t2", run_id="run_2", ok=False,
            error_type="RateLimitError: quota exceeded for sk-key-a",
            elapsed_ms=50, prompt_tokens=20, ts=1001.0,
        )
        third_id = store.record_call(
            key_id=key_id, provider="openrouter", model="m2", account="default",
            agent="omp", role="general", source="project_task", project="proj",
            task_id="t3", ok=True, elapsed_ms=30, prompt_tokens=1,
            completion_tokens=2, total_tokens=3, ts=1002.0,
        )
        keyless_id = store.record_call(
            key_id=None, provider="freebuff-tui", model="freebuff-tui",
            agent="freebuff-tui", role="general", source="orchestrator",
            ok=True, elapsed_ms=10, ts=1003.0,
        )

        rows = {row["id"]: dict(row) for row in db.conn.execute("SELECT * FROM metric_calls")}
        self.assertEqual(rows[first_id]["total_tokens"], 15)
        self.assertEqual(rows[second_id]["total_tokens"], 20)
        self.assertEqual(rows[third_id]["total_tokens"], 3)
        self.assertIsNone(rows[keyless_id]["total_tokens"])
        self.assertEqual(rows[first_id]["ok"], 1)
        self.assertEqual(rows[second_id]["ok"], 0)
        self.assertEqual(rows[second_id]["error_type"], "ratelimiterror")
        self.assertIsNone(rows[keyless_id]["key_id"])

        report = store.usage_report()
        summary = report["summary"]
        self.assertEqual(summary["calls"], 4)
        self.assertEqual(summary["probes"], 0)
        self.assertEqual(summary["successes"], 3)
        self.assertEqual(summary["failures"], 1)
        self.assertAlmostEqual(summary["success_rate"], 0.75)
        self.assertEqual(summary["tokens"], {"prompt": 31, "completion": 7, "total": 38})
        self.assertEqual(summary["elapsed_ms"], 190)
        self.assertEqual(summary["errors"], {"ratelimiterror": 1})
        self.assertIsNone(summary["review_avg"])
        self.assertEqual(summary["review_count"], 0)
        self.assertAlmostEqual(summary["quality_score"], quality_score(4, 3))
        self.assertEqual(report["errors"], {"ratelimiterror": 1})

        self.assertEqual(set(report["by_key"]), {key_id})
        bucket = report["by_key"][key_id]
        self.assertEqual(bucket["key_id"], key_id)
        self.assertEqual(bucket["calls"], 3)
        self.assertEqual(bucket["probes"], 0)
        self.assertEqual(bucket["successes"], 2)
        self.assertEqual(bucket["failures"], 1)
        self.assertAlmostEqual(bucket["success_rate"], 2 / 3)
        self.assertEqual(bucket["tokens"], {"prompt": 31, "completion": 7, "total": 38})
        self.assertEqual(bucket["elapsed_ms"], 180)
        self.assertEqual(bucket["errors"], {"ratelimiterror": 1})
        self.assertEqual(bucket["provider"], "openrouter")
        self.assertEqual(bucket["account"], "default")
        self.assertEqual(bucket["source"], "run")
        self.assertIs(bucket["active"], True)
        self.assertEqual(bucket["last_used"], 1002.0)
        self.assertAlmostEqual(bucket["quality_score"], quality_score(3, 2))

        self.assertEqual(set(report["by_provider"]), {"openrouter", "freebuff-tui"})
        self.assertEqual(report["by_provider"]["openrouter"]["calls"], 3)
        self.assertEqual(report["by_provider"]["freebuff-tui"]["calls"], 1)
        self.assertEqual(
            set(report["by_model"]),
            {"openrouter/m1", "openrouter/m2", "freebuff-tui/freebuff-tui"},
        )
        self.assertEqual(report["by_model"]["openrouter/m1"]["calls"], 2)
        self.assertEqual(report["by_model"]["openrouter/m1"]["failures"], 1)
        self.assertEqual(
            report["by_model"]["openrouter/m1"]["errors"], {"ratelimiterror": 1}
        )
        self.assertEqual(set(report["by_agent"]), {"freehive", "omp", "freebuff-tui"})
        self.assertEqual(report["by_agent"]["freehive"]["calls"], 2)

        # Unknown key ids and bad sources are rejected.
        with self.assertRaises(ValueError):
            store.record_call(key_id="key_missing", provider="openrouter", source="run")
        with self.assertRaises(ValueError):
            store.record_call(key_id=key_id, provider="openrouter", source="bogus")

        # Key values and raw error text never reach the metrics tables.
        stored_text = json.dumps([rows, report])
        self.assertNotIn("sk-key-a", stored_text)
        self.assertNotIn("quota exceeded", stored_text)

        # Every allowed call source is accepted.
        for source in ALLOWED_CALL_SOURCES:
            store.record_call(
                key_id=None, provider="freebuff-tui", model="freebuff-tui",
                agent="freebuff-tui", source=source, ok=True, ts=2000.0,
            )
        self.assertEqual(
            store.usage_report()["summary"]["calls"], 4 + len(ALLOWED_CALL_SOURCES)
        )

    def test_probe_exclusion(self) -> None:
        _db, store = self.open_store()
        key_id = store.register_key("gemini", "default", "sk-probe", "run")
        probe_only = store.register_key("openrouter", "default", "sk-probe-only", "run")

        store.record_call(
            key_id=key_id, provider="gemini", model="g1", agent="freehive",
            source="run", ok=True, elapsed_ms=100, prompt_tokens=10,
            completion_tokens=5, ts=100.0,
        )
        store.record_call(
            key_id=key_id, provider="gemini", model="g1", agent="freehive",
            source="probe", ok=False, error_type="timeout", elapsed_ms=500,
            prompt_tokens=50, completion_tokens=50, ts=200.0,
        )
        store.record_call(
            key_id=probe_only, provider="openrouter", model="o1", agent="freehive",
            source="probe", ok=False, error_type="http_401", elapsed_ms=900, ts=300.0,
        )

        report = store.usage_report()
        bucket = report["by_key"][key_id]
        self.assertEqual(bucket["calls"], 2)
        self.assertEqual(bucket["probes"], 1)
        self.assertEqual(bucket["successes"], 1)
        self.assertEqual(bucket["failures"], 0)
        self.assertAlmostEqual(bucket["success_rate"], 1.0)
        self.assertEqual(bucket["tokens"], {"prompt": 60, "completion": 55, "total": 115})
        self.assertEqual(bucket["elapsed_ms"], 600)
        self.assertEqual(bucket["errors"], {})
        self.assertEqual(bucket["last_used"], 200.0)
        self.assertAlmostEqual(bucket["quality_score"], quality_score(1, 1))

        only = report["by_key"][probe_only]
        self.assertEqual(only["calls"], 1)
        self.assertEqual(only["probes"], 1)
        self.assertEqual(only["successes"], 0)
        self.assertEqual(only["failures"], 0)
        self.assertEqual(only["success_rate"], 0.0)
        self.assertEqual(only["quality_score"], 0.5)
        self.assertEqual(only["last_used"], 300.0)

        summary = report["summary"]
        self.assertEqual(summary["calls"], 3)
        self.assertEqual(summary["probes"], 2)
        self.assertEqual(summary["successes"], 1)
        self.assertEqual(summary["failures"], 0)
        self.assertEqual(summary["errors"], {})
        self.assertAlmostEqual(summary["quality_score"], quality_score(1, 1))
        self.assertEqual(report["errors"], {})
        self.assertEqual(report["by_agent"]["freehive"]["calls"], 3)
        self.assertEqual(report["by_agent"]["freehive"]["successes"], 1)
        self.assertEqual(report["by_provider"]["gemini"]["errors"], {})
        self.assertEqual(report["by_model"]["gemini/g1"]["probes"], 1)
        self.assertAlmostEqual(report["by_model"]["gemini/g1"]["quality_score"], quality_score(1, 1))

        # A probe call does not become the worker call a review is matched to.
        worker_key = store.register_key("openrouter", "default", "sk-worker", "project_task")
        probe_key = store.register_key("openrouter", "work", "sk-probe-2", "probe")
        store.record_call(
            key_id=worker_key, provider="openrouter", model="m1", account="default",
            agent="coder", source="project_task", project="proj", task_id="t9",
            ok=True, ts=400.0,
        )
        store.record_call(
            key_id=probe_key, provider="openrouter", model="m1", account="work",
            agent="coder", source="probe", project="proj", task_id="t9",
            ok=True, ts=500.0,
        )
        review = store.create_review(
            project="proj", task_id="t9", worker_provider="openrouter",
            worker_model="m1", worker_account="default", worker_agent="coder", ts=501.0,
        )
        store.finish_review(review["id"], overall=5.0)
        report = store.usage_report()
        self.assertEqual(report["by_key"][worker_key]["review_count"], 1)
        self.assertEqual(report["by_key"][probe_key]["review_count"], 0)

    def test_review_contribution(self) -> None:
        db, store = self.open_store()
        worker_key = store.register_key("openrouter", "default", "sk-worker", "project_task")
        reviewer_key = store.register_key("gemini", "default", "sk-reviewer", "review")

        store.record_call(
            key_id=worker_key, provider="openrouter", model="m-good", account="default",
            agent="coder", role="coder", source="project_task", project="proj",
            task_id="t1", run_id="run_w", ok=True, elapsed_ms=1000,
            prompt_tokens=100, completion_tokens=50, ts=10.0,
        )
        store.record_call(
            key_id=reviewer_key, provider="gemini", model="m-review", account="default",
            agent="reviewer", role="reviewer", source="review", project="proj",
            task_id="t1", ok=True, elapsed_ms=200, prompt_tokens=30,
            completion_tokens=10, ts=11.0,
        )

        review = store.create_review(
            project="proj", task_id="t1", task_attempt=1,
            worker_provider="openrouter", worker_model="m-good",
            worker_account="default", worker_agent="coder",
            reviewer_provider="gemini", reviewer_model="m-review",
            reviewer_account="default", reviewer_agent="reviewer", ts=12.0,
        )
        review_id = review["id"]
        self.assertTrue(review_id.startswith("rev_"))
        self.assertEqual(review["status"], "pending")
        self.assertIsNone(review["finished_at"])
        self.assertIsNone(review["overall"])
        self.assertEqual(review["task_attempt"], 1)
        self.assertEqual(store.latest_review(project="proj", task_id="t1")["id"], review_id)
        self.assertEqual(len(store.list_reviews(project="proj", task_id="t1")), 1)
        self.assertIsNone(store.latest_review(project="other"))

        # Pending reviews do not contribute.
        before = store.usage_report()
        self.assertEqual(before["by_key"][worker_key]["review_count"], 0)
        self.assertIsNone(before["by_key"][worker_key]["review_avg"])
        self.assertAlmostEqual(
            before["by_key"][worker_key]["quality_score"], quality_score(1, 1)
        )

        finished = store.finish_review(
            review_id, correctness=5, completeness=4, instruction_following=5,
            overall=5, verdict="pass", summary="Good work", issues=["minor nit"],
            raw={"reviewer": "ok"}, reviewer_provider="gemini",
            reviewer_model="m-review", reviewer_account="default",
            reviewer_agent="reviewer", finished_at=20.0,
        )
        self.assertEqual(finished["status"], "completed")
        self.assertEqual(finished["finished_at"], 20.0)
        self.assertEqual(finished["correctness"], 5)
        self.assertEqual(finished["completeness"], 4)
        self.assertEqual(finished["instruction_following"], 5)
        self.assertEqual(finished["overall"], 4.7)
        self.assertEqual(finished["verdict"], "pass")
        self.assertEqual(finished["summary"], "Good work")
        self.assertEqual(finished["issues"], ["minor nit"])
        self.assertEqual(json.loads(finished["raw"]), {"reviewer": "ok"})
        self.assertIsNone(store.finish_review("rev_missing", overall=4))

        report = store.usage_report()
        bucket = report["by_key"][worker_key]
        self.assertEqual(bucket["review_count"], 1)
        self.assertAlmostEqual(bucket["review_avg"], 4.7)
        self.assertAlmostEqual(bucket["quality_score"], quality_score(1, 1, 4.7))
        self.assertGreater(bucket["quality_score"], before["by_key"][worker_key]["quality_score"])
        for other in (
            report["by_provider"]["openrouter"],
            report["by_model"]["openrouter/m-good"],
            report["by_agent"]["coder"],
        ):
            self.assertEqual(other["review_count"], 1)
            self.assertAlmostEqual(other["review_avg"], 4.7)
            self.assertAlmostEqual(other["quality_score"], quality_score(1, 1, 4.7))
        self.assertEqual(report["summary"]["review_count"], 1)
        self.assertAlmostEqual(report["summary"]["review_avg"], 4.7)
        # The reviewer key is not credited with the worker's review.
        self.assertEqual(report["by_key"][reviewer_key]["review_count"], 0)
        self.assertEqual(report["by_key"][reviewer_key]["calls"], 1)
        self.assertEqual(report["by_key"][worker_key]["calls"], 1)

        # A second completed review (3) averages to 4.0. Worker fields are
        # recovered from the task call when the review omits them.
        second = store.create_review(project="proj", task_id="t1", task_attempt=2, ts=13.0)
        store.finish_review(second["id"], overall=3, status="completed", finished_at=30.0)
        report = store.usage_report()
        bucket = report["by_key"][worker_key]
        self.assertEqual(bucket["review_count"], 2)
        self.assertAlmostEqual(bucket["review_avg"], 3.85)
        self.assertAlmostEqual(bucket["quality_score"], quality_score(1, 1, 3.85))
        self.assertAlmostEqual(report["by_agent"]["coder"]["review_avg"], 3.85)
        self.assertAlmostEqual(report["by_model"]["openrouter/m-good"]["review_avg"], 3.85)
        self.assertAlmostEqual(report["by_provider"]["openrouter"]["review_avg"], 3.85)
        self.assertEqual(report["summary"]["review_count"], 2)

        # Failed, unscored and out-of-range reviews do not contribute.
        failed = store.create_review(project="proj", task_id="t1", ts=14.0)
        failed = store.finish_review(
            failed["id"], status="failed", overall=1.0,
            error="TimeoutError: upstream timed out for sk-worker", finished_at=40.0,
        )
        self.assertEqual(failed["status"], "failed")
        self.assertEqual(failed["error"], "timeouterror")
        self.assertNotIn("upstream", json.dumps(failed))
        unscored = store.create_review(project="proj", task_id="t1", ts=15.0)
        store.finish_review(unscored["id"], status="completed", finished_at=50.0)
        too_high = store.create_review(project="proj", task_id="t1", ts=16.0)
        store.finish_review(too_high["id"], status="completed", overall=6.0, finished_at=60.0)
        too_low = store.create_review(project="proj", task_id="t1", ts=17.0)
        store.finish_review(too_low["id"], status="completed", overall=0.5, finished_at=70.0)

        report = store.usage_report()
        bucket = report["by_key"][worker_key]
        self.assertEqual(bucket["review_count"], 2)
        self.assertAlmostEqual(bucket["review_avg"], 3.85)
        self.assertAlmostEqual(bucket["quality_score"], quality_score(1, 1, 3.85))
        self.assertEqual(report["summary"]["review_count"], 2)
        self.assertAlmostEqual(report["summary"]["review_avg"], 3.85)

        # List and latest filters.
        self.assertEqual(len(store.list_reviews(project="proj", task_id="t1")), 6)
        self.assertEqual(len(store.list_reviews(project="proj", task_id="t1", status="completed")), 3)
        self.assertEqual(len(store.list_reviews(project="proj", task_id="t1", status="failed")), 1)
        self.assertEqual(len(store.list_reviews(project="proj", task_id="t1", limit=2)), 2)
        self.assertEqual(
            store.latest_review(project="proj", task_id="t1", status="failed")["id"], failed["id"]
        )
        self.assertEqual(
            store.latest_review(project="proj", task_id="t1")["id"], too_low["id"]
        )
        self.assertEqual(store.list_reviews(task_attempt=2)[0]["id"], second["id"])
        self.assertEqual(
            db.conn.execute(
                "SELECT COUNT(*) FROM task_reviews WHERE error LIKE '%sk-worker%'"
            ).fetchone()[0],
            0,
        )

    def test_scoring_and_good_new_bad_ordering(self) -> None:
        # Pure quality formula.
        self.assertEqual(quality_score(0, 0), 0.5)
        self.assertEqual(quality_score(0, 0, 5.0), 0.5)
        success = (8 + 2) / (10 + 4)
        self.assertAlmostEqual(quality_score(10, 8), 0.5 + (10 / 15) * (success - 0.5))
        with_review = 0.7 * success + 0.3 * ((4.0 - 1.0) / 4.0)
        self.assertAlmostEqual(
            quality_score(10, 8, 4.0), 0.5 + (10 / 15) * (with_review - 0.5)
        )
        self.assertAlmostEqual(
            quality_score(10, 8, 0.0), 0.5 + (10 / 15) * (0.7 * success - 0.5)
        )
        self.assertAlmostEqual(
            quality_score(10, 8, 9.0),
            0.5 + (10 / 15) * (0.7 * success + 0.3 - 0.5),
        )
        # Reviews help a bad record but do not erase many failures.
        self.assertGreater(quality_score(6, 0, 5.0), quality_score(6, 0))
        self.assertLess(quality_score(6, 0, 5.0), 0.5)

        # Pure route formula.
        self.assertAlmostEqual(
            route_score(key_score=0.8, model_score=0.6, provider_score=0.4),
            0.40 * 0.8 + 0.35 * 0.6 + 0.25 * 0.4,
        )
        self.assertAlmostEqual(
            route_score(model_score=0.6, provider_score=0.4),
            0.40 * 0.4 + 0.35 * 0.6 + 0.25 * 0.4,
        )
        self.assertAlmostEqual(
            route_score(key_score=0.8, model_score=0.6),
            0.40 * 0.8 + 0.35 * 0.6 + 0.25 * 0.5,
        )
        self.assertAlmostEqual(
            route_score(agent_score=0.9, model_score=0.5),
            0.60 * 0.9 + 0.40 * 0.5,
        )
        self.assertAlmostEqual(
            route_score(agent_score=None, model_score=0.5),
            0.60 * 0.5 + 0.40 * 0.5,
        )
        self.assertAlmostEqual(route_score(), 0.5)

        # Stored history ordering: good > new > bad.
        _db, store = self.open_store()
        good_key = store.register_key("openrouter", "good", "sk-good", "run")
        bad_key = store.register_key("openrouter", "bad", "sk-bad", "run")
        new_key = store.register_key("openrouter", "new", "sk-new", "run")
        for i in range(6):
            store.record_call(
                key_id=good_key, provider="openrouter", model="m-good",
                agent="freehive", source="run", ok=True, ts=100.0 + i,
            )
            store.record_call(
                key_id=bad_key, provider="openrouter", model="m-bad",
                agent="freehive", source="run", ok=False, error_type="timeout",
                ts=200.0 + i,
            )
        report = store.usage_report()
        q_good = report["by_key"][good_key]["quality_score"]
        q_bad = report["by_key"][bad_key]["quality_score"]
        q_new = report["by_key"][new_key]["quality_score"]
        self.assertEqual(q_new, 0.5)
        self.assertGreater(q_good, q_new)
        self.assertLess(q_bad, q_new)
        self.assertAlmostEqual(q_good, quality_score(6, 6))
        self.assertAlmostEqual(q_bad, quality_score(6, 0))

        s_good = report["by_model"]["openrouter/m-good"]["quality_score"]
        s_bad = report["by_model"]["openrouter/m-bad"]["quality_score"]
        self.assertGreater(
            route_score(key_score=q_good, model_score=s_good, provider_score=0.5), 0.5
        )
        self.assertLess(
            route_score(key_score=q_bad, model_score=s_bad, provider_score=0.5), 0.5
        )
        self.assertAlmostEqual(
            route_score(key_score=q_new, model_score=0.5, provider_score=0.5), 0.5
        )

    def test_reopen_persistence(self) -> None:
        db, store = self.open_store()
        key_id = store.register_key("openrouter", "default", "sk-persist-1", "run")
        store.record_call(
            key_id=key_id, provider="openrouter", model="m1", account="default",
            agent="freehive", source="run", project="proj", task_id="t1", ok=True,
            elapsed_ms=120, prompt_tokens=10, completion_tokens=20, ts=100.0,
        )
        store.record_call(
            key_id=key_id, provider="openrouter", model="m1", account="default",
            agent="freehive", source="probe", ok=False, error_type="timeout",
            elapsed_ms=80, ts=101.0,
        )
        review = store.create_review(
            project="proj", task_id="t1", task_attempt=1,
            worker_provider="openrouter", worker_model="m1",
            worker_account="default", worker_agent="freehive", ts=102.0,
        )
        store.finish_review(review["id"], overall=4.0, verdict="pass", finished_at=110.0)

        before = store.usage_report()
        salt_path = data_dir() / "metrics_salt"
        salt_before = salt_path.read_bytes()
        db.close()

        db, store = self.open_store()
        after = store.usage_report()
        self.assertEqual(after, before)
        self.assertEqual(salt_path.read_bytes(), salt_before)
        self.assertEqual(db.conn.execute("SELECT COUNT(*) FROM api_keys").fetchone()[0], 1)
        self.assertEqual(db.conn.execute("SELECT COUNT(*) FROM metric_calls").fetchone()[0], 2)
        self.assertEqual(db.conn.execute("SELECT COUNT(*) FROM task_reviews").fetchone()[0], 1)
        self.assertEqual(len(store.list_reviews(project="proj", task_id="t1")), 1)
        self.assertEqual(
            store.latest_review(project="proj", task_id="t1")["id"], review["id"]
        )
        self.assertEqual(after["by_key"][key_id]["calls"], 2)
        self.assertEqual(after["by_key"][key_id]["review_count"], 1)
        self.assertAlmostEqual(after["by_key"][key_id]["quality_score"], quality_score(1, 1, 4.0))

        # Same key reuses its slot; a new key rotates it after reopen.
        self.assertEqual(store.register_key("openrouter", "default", "sk-persist-1", "run"), key_id)
        second_key = store.register_key("openrouter", "default", "sk-persist-2", "run")
        self.assertNotEqual(second_key, key_id)
        report = store.usage_report()
        self.assertIs(report["by_key"][key_id]["active"], False)
        self.assertIs(report["by_key"][second_key]["active"], True)
        self.assertEqual(report["by_key"][key_id]["calls"], 2)
        self.assertEqual(report["by_key"][second_key]["calls"], 0)
        self.assertIsNone(report["by_key"][second_key]["last_used"])

        # New calls continue the new series after reopen.
        store.record_call(
            key_id=second_key, provider="openrouter", model="m1",
            agent="freehive", source="run", ok=True, ts=200.0,
        )
        self.assertEqual(store.usage_report()["by_key"][second_key]["calls"], 1)
        self.assertEqual(store.usage_report()["by_key"][second_key]["last_used"], 200.0)


if __name__ == "__main__":
    unittest.main()
