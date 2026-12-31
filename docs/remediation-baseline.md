# Remediation baseline (2026-12-31)

Branch `remediation` from `f2e65f5` + working tree snapshot `wip: pre-remediation snapshot (unreviewed)`.

- Python 3.14.10, Node v26.15.1
- `python3 -m unittest discover -s tests`: **76 tests, 3 failures, 2 errors** in 0.64s.
  - All 3 failures and 2 errors were in `tests/test_metrics_routing.py`, which tested dead
    routing stubs (`route_call`, `get_provider_targets`) and patched the wrong module
    attribute. Phase 1.2 deletes that file and the stubs.
- `tests/test_e2e.py` was 3 bytes. The 45-test suite is restored at `tests/e2e/test_e2e.py`
  from `test_e2e.py.new.bak` (the newer copy; it adds `start_plan_and_approve`).
- `git ls-files hive3d/` = 0 files (dist ignored); `supercode-main/` was deleted in the snapshot.
- `wc -l freehive/*.py`: 27,105 lines total (at snapshot).
