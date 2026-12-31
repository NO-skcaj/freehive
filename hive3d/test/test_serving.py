"""Serving tests for /hive3d static assets in freehive.web (no service needed)."""

from __future__ import annotations

import http.client
import json
import os
import sys
import tempfile
import threading
import unittest
from http.server import ThreadingHTTPServer
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from freehive.web import HIVE3D_CSP, hive3d_dist_dir, make_handler  # noqa: E402


class Hive3dServingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.app = SimpleNamespace(token="secret-token", verbose=False)
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), make_handler(cls.app))
        cls.port = cls.server.server_address[1]
        cls.thread = threading.Thread(
            target=cls.server.serve_forever, kwargs={"poll_interval": 0.05}, daemon=True
        )
        cls.thread.start()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.shutdown()
        cls.server.server_close()

    def request(self, method: str, path: str, headers: dict | None = None):
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=10)
        try:
            conn.request(method, path, headers=headers or {})
            res = conn.getresponse()
            body = res.read()
            return res.status, {k.lower(): v for k, v in res.getheaders()}, body
        finally:
            conn.close()

    def test_index_and_assets_are_served(self) -> None:
        dist = hive3d_dist_dir()
        self.assertTrue((dist / "index.html").is_file(), "run npm run build in hive3d/")
        for path in ("/hive3d/", "/hive3d"):
            status, headers, body = self.request("GET", path)
            self.assertEqual(status, 200, path)
            self.assertIn("text/html", headers.get("content-type", ""))
            self.assertEqual(headers.get("content-security-policy"), HIVE3D_CSP)
            self.assertIn(b'id="scene"', body)
            self.assertIn(b"/hive3d/assets/", body)
        assets = sorted((dist / "assets").glob("*.js"))
        self.assertTrue(assets)
        status, headers, body = self.request("GET", f"/hive3d/assets/{assets[0].name}")
        self.assertEqual(status, 200)
        self.assertIn("javascript", headers.get("content-type", ""))
        self.assertEqual(headers.get("x-content-type-options"), "nosniff")
        self.assertGreater(len(body), 1000)

    def test_missing_asset_is_404_and_traversal_is_blocked(self) -> None:
        status, _, _ = self.request("GET", "/hive3d/assets/does-not-exist.js")
        self.assertEqual(status, 404)
        paths = (
            "/hive3d/%2e%2e/freehive/web.py",
            "/hive3d/..%2ffreehive%2fweb.py",
            "/hive3d/assets/%2e%2e/%2e%2e/README.md",
        )
        for path in paths:
            status, _, body = self.request("GET", path)
            self.assertEqual(status, 404, path)
            self.assertNotIn(b"FreeHive web dashboard", body)

    def test_dashboard_exposes_hive3d_view(self) -> None:
        status, headers, body = self.request("GET", "/")
        self.assertEqual(status, 200)
        self.assertIn("frame-src 'self'", headers.get("content-security-policy", ""))
        for needle in (
            b'data-tab="hive3d"',
            b"renderHive3d",
            b"hive3d-frame",
            b"Open 3D Hive view",
            b'allow="fullscreen; pointer-lock"',
            b"allowfullscreen",
        ):
            self.assertIn(needle, body)

    def test_missing_build_returns_503_with_hint(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            with mock.patch.dict(os.environ, {"FH_HIVE3D_DIR": tmp}):
                status, _, body = self.request("GET", "/hive3d/")
        self.assertEqual(status, 503)
        payload = json.loads(body.decode("utf-8"))
        self.assertEqual(payload.get("kind"), "hive3d_not_built")
        self.assertIn("npm run build", payload.get("hint", ""))

    def test_api_still_requires_token(self) -> None:
        status, _, body = self.request("GET", "/api/projects")
        self.assertEqual(status, 401)
        self.assertIn(b"token", body)
        status, _, _ = self.request("GET", "/api/health")
        self.assertEqual(status, 200)


if __name__ == "__main__":
    unittest.main()
