"""Packaging checks: bundled adapter and static asset fallback."""

from __future__ import annotations

import unittest
from pathlib import Path
from unittest.mock import patch

from freehive import common


class PackagingTests(unittest.TestCase):
    def test_bundled_adapter_matches_source(self) -> None:
        root = Path(__file__).resolve().parent.parent
        source = root / "adapter" / "agent.mjs"
        bundled = root / "freehive" / "adapter" / "agent.mjs"
        self.assertTrue(source.is_file())
        self.assertTrue(bundled.is_file())
        self.assertEqual(source.read_bytes(), bundled.read_bytes())

    def test_adapter_dir_falls_back_to_package_copy(self) -> None:
        with patch.object(common, "package_root", return_value=Path("/nonexistent/freehive-root")):
            directory = common.adapter_dir()
        self.assertEqual(directory, Path(common.__file__).resolve().parent / "adapter")
        self.assertTrue((directory / "agent.mjs").is_file())


if __name__ == "__main__":
    unittest.main()
