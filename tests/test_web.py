"""Tests for the web server path jail, auth and error handling."""

from __future__ import annotations

import contextlib
import http.client
import json
import socket
import subprocess
import tempfile
import threading
import unittest
from pathlib import Path
from unittest.mock import patch

from freehive import web


class Hive3DJailTests(unittest.TestCase):
    def test_path_jail_blocks_parent_traversal_and_serves_index(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp, "dist")
            root.mkdir()
            (root / "index.html").write_text("<html>ok</html>", encoding="utf-8")
            (Path(tmp) / "secret.txt").write_text("secret", encoding="utf-8")
            with patch.dict("os.environ", {"FH_HIVE3D_DIR": str(root)}):
                body, content_type = web.load_hive3d_asset(["hive3d"])
                self.assertIn(b"ok", body)
                self.assertEqual(content_type, "text/html; charset=utf-8")
                body, _ = web.load_hive3d_asset(["hive3d", "index.html"])
                self.assertIn(b"ok", body)
                for segs in (
                    ["hive3d", "..", "secret.txt"],
                    ["hive3d", "..", "..", "secret.txt"],
                    ["hive3d", "missing.html"],
                ):
                    with self.assertRaises(web.ApiError) as ctx:
                        web.load_hive3d_asset(segs)
                    self.assertEqual(ctx.exception.status, 404)

    def test_not_built_returns_503(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            with patch.dict("os.environ", {"FH_HIVE3D_DIR": str(Path(tmp, "missing"))}):
                with self.assertRaises(web.ApiError) as ctx:
                    web.load_hive3d_asset(["hive3d"])
                self.assertEqual(ctx.exception.status, 503)


class ErrorShapeTests(unittest.TestCase):
    def test_api_error_payload_shape(self) -> None:
        err = web.ApiError(400, "bad input", {"hint": "do it", "exit_code": 2, "kind": "ignored"}, kind="invalid_params")
        payload = err.payload()
        self.assertEqual(payload, {"error": "bad input", "kind": "invalid_params", "hint": "do it"})

    def test_build_web_url(self) -> None:
        self.assertEqual(web.build_web_url("0.0.0.0", 8787), "http://127.0.0.1:8787/")
        self.assertEqual(web.build_web_url("::1", 80), "http://[::1]:80/")


class _ServerFixture:
    def __init__(self) -> None:
        self.server = web.WebServer(host="127.0.0.1", port=0, token="test-token", verbose=False)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    def close(self) -> None:
        self.server.shutdown()

    def raw(self, request: bytes) -> bytes:
        with socket.create_connection(("127.0.0.1", self.server.port), timeout=5.0) as sock:
            sock.sendall(request)
            chunks: list[bytes] = []
            while True:
                data = sock.recv(65536)
                if not data:
                    break
                chunks.append(data)
        return b"".join(chunks)


class WebServerTests(unittest.TestCase):
    def setUp(self) -> None:
        self.fixture = _ServerFixture()
        self.addCleanup(self.fixture.close)

    def test_health_needs_no_token_and_reports_dead_service(self) -> None:
        with patch.object(web, "rpc", side_effect=RuntimeError("service down")):
            conn = http.client.HTTPConnection("127.0.0.1", self.fixture.server.port, timeout=5)
            conn.request("GET", "/api/health")
            response = conn.getresponse()
            body = json.loads(response.read().decode("utf-8"))
            conn.close()
        self.assertEqual(response.status, 503)
        self.assertEqual(body["ok"], False)
        self.assertEqual(body["service"], "unavailable")

    def test_health_ok_when_service_answers(self) -> None:
        with patch.object(web, "rpc", return_value={"running": True}):
            conn = http.client.HTTPConnection("127.0.0.1", self.fixture.server.port, timeout=5)
            conn.request("GET", "/api/health")
            response = conn.getresponse()
            body = json.loads(response.read().decode("utf-8"))
            conn.close()
        self.assertEqual(response.status, 200)
        self.assertEqual(body["ok"], True)

    def test_missing_token_is_unauthorized(self) -> None:
        conn = http.client.HTTPConnection("127.0.0.1", self.fixture.server.port, timeout=5)
        conn.request("GET", "/api/settings")
        response = conn.getresponse()
        body = json.loads(response.read().decode("utf-8"))
        self.assertEqual(response.status, 401)
        self.assertEqual(body["kind"], "unauthorized")
        conn.close()

    def test_negative_content_length_is_rejected(self) -> None:
        request = (
            "POST /api/settings HTTP/1.1\r\n"
            "Host: 127.0.0.1\r\n"
            "X-FH-Token: test-token\r\n"
            "Content-Length: -1\r\n"
            "Connection: close\r\n\r\n"
        ).encode("ascii")
        raw = self.fixture.raw(request)
        head, _, body = raw.partition(b"\r\n\r\n")
        self.assertIn(b" 400 ", head.split(b"\r\n")[0])
        payload = json.loads(body.decode("utf-8"))
        self.assertEqual(payload["kind"], "invalid_params")

    def test_oversized_body_is_rejected(self) -> None:
        request = (
            "POST /api/settings HTTP/1.1\r\n"
            "Host: 127.0.0.1\r\n"
            "X-FH-Token: test-token\r\n"
            f"Content-Length: {web.MAX_BODY + 1}\r\n"
            "Connection: close\r\n\r\n"
        ).encode("ascii")
        raw = self.fixture.raw(request)
        self.assertIn(b" 413 ", raw.split(b"\r\n")[0])


class WebSecurityTests(unittest.TestCase):
    def setUp(self) -> None:
        self.fixture = _ServerFixture()
        self.addCleanup(self.fixture.close)

    def _request(
        self, method: str, path: str, *, headers: dict[str, str] | None = None, body: dict | None = None
    ) -> tuple[int, dict[str, str], bytes]:
        conn = http.client.HTTPConnection("127.0.0.1", self.fixture.server.port, timeout=5)
        payload = json.dumps(body).encode("utf-8") if body is not None else None
        req_headers = dict(headers or {})
        if payload is not None:
            req_headers.setdefault("Content-Type", "application/json")
        conn.request(method, path, body=payload, headers=req_headers)
        response = conn.getresponse()
        data = response.read()
        resp_headers = {key.lower(): value for key, value in response.getheaders()}
        conn.close()
        return response.status, resp_headers, data

    def test_index_csp_and_external_assets(self) -> None:
        status, headers, body = self._request("GET", "/")
        html = body.decode("utf-8")
        self.assertEqual(status, 200)
        csp = headers.get("content-security-policy", "")
        self.assertIn("script-src 'self'", csp)
        self.assertIn("style-src 'self'", csp)
        self.assertNotIn("unsafe-inline", csp)
        self.assertIn("/static/app.css", html)
        self.assertIn("/static/app.js", html)
        self.assertNotIn("<script>", html)
        self.assertNotIn("<style>", html)
        app_js = (web.STATIC_DIR / "app.js").read_text(encoding="utf-8")
        self.assertEqual(app_js.count("onclick="), 0)
        self.assertEqual(app_js.count('style="'), 0)
        self.assertNotIn("localStorage.getItem('fh_token')", app_js)
        self.assertEqual(html.count("onclick="), 0)

    def test_query_token_is_rejected_and_cookie_session_works(self) -> None:
        status, _headers, _body = self._request("GET", "/api/settings?token=test-token")
        self.assertEqual(status, 401)
        status, _headers, _body = self._request(
            "POST", "/api/session", body={"token": "wrong-token"}
        )
        self.assertEqual(status, 401)
        status, headers, body = self._request("POST", "/api/session", body={"token": "test-token"})
        self.assertEqual(status, 200, body)
        cookie = headers.get("set-cookie", "")
        self.assertIn("HttpOnly", cookie)
        self.assertIn("SameSite=Lax", cookie)
        self.assertIn("Max-Age=", cookie)
        pair = cookie.split(";", 1)[0]
        with patch.object(web, "rpc", return_value={"ok": True}):
            status, _headers, body = self._request("GET", "/api/settings", headers={"Cookie": pair})
        self.assertEqual(status, 200, body)
        status, headers, _body = self._request("DELETE", "/api/session", headers={"Cookie": pair})
        self.assertEqual(status, 200)
        self.assertIn("Max-Age=0", headers.get("set-cookie", ""))
        status, _headers, _body = self._request("GET", "/api/settings", headers={"Cookie": pair})
        self.assertEqual(status, 401)

    def test_auth_failures_are_throttled(self) -> None:
        for _ in range(web.AUTH_FAILURE_LIMIT):
            status, _headers, _body = self._request(
                "GET", "/api/settings", headers={"X-FH-Token": "wrong-token"}
            )
            self.assertEqual(status, 401)
        status, _headers, body = self._request(
            "GET", "/api/settings", headers={"X-FH-Token": "wrong-token"}
        )
        self.assertEqual(status, 429)
        self.assertEqual(json.loads(body)["kind"], "rate_limited")

    def test_static_assets_use_etag_and_jail(self) -> None:
        status, headers, body = self._request("GET", "/static/app.js")
        self.assertEqual(status, 200)
        self.assertIn(b"use strict", body)
        etag = headers.get("etag", "")
        self.assertTrue(etag)
        self.assertIn("no-cache", headers.get("cache-control", ""))
        status, _headers, body = self._request(
            "GET", "/static/app.js", headers={"If-None-Match": etag}
        )
        self.assertEqual(status, 304)
        self.assertEqual(body, b"")
        status, _headers, _body = self._request("GET", "/static/../web.py")
        self.assertEqual(status, 404)

    def test_hive3d_assets_use_etag_and_immutable_cache(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp, "dist")
            root.mkdir()
            (root / "index.html").write_text("<html>hive</html>", encoding="utf-8")
            with patch.dict("os.environ", {"FH_HIVE3D_DIR": str(root)}):
                status, headers, body = self._request("GET", "/hive3d/")
                self.assertEqual(status, 200)
                etag = headers.get("etag", "")
                self.assertTrue(etag)
                self.assertIn("immutable", headers.get("cache-control", ""))
                status, _headers, body = self._request(
                    "GET", "/hive3d/", headers={"If-None-Match": etag}
                )
                self.assertEqual(status, 304)
                self.assertEqual(body, b"")

    def test_xss_payload_renders_inert_in_action_markup(self) -> None:
        script = """
const fs = require('fs');
const vm = require('vm');
const src = fs.readFileSync(process.argv[1], 'utf8');
const start = src.indexOf('function esc(');
const end = src.indexOf('function toast(');
const ctx = {};
vm.createContext(ctx);
const code = src.slice(start, end) + "\\nthis.out = act('open-run-modal', { id: " + JSON.stringify(process.argv[2]) + " });";
vm.runInContext(code, ctx);
process.stdout.write(ctx.out);
"""
        proc = subprocess.run(
            ["node", "-e", script, str(web.STATIC_DIR / "app.js"), "');alert(1)//"],
            capture_output=True,
            text=True,
            timeout=10,
            check=True,
        )
        markup = proc.stdout
        self.assertIn('data-action="open-run-modal"', markup)
        self.assertIn("data-id=\"&#39;);alert(1)//\"", markup)
        self.assertNotIn("onclick", markup)
        self.assertNotIn("');", markup)
        self.assertEqual(markup.count('data-id="'), 1)

    def test_non_loopback_bind_requires_opt_in(self) -> None:
        with self.assertRaises(ValueError):
            web.WebServer(host="0.0.0.0", port=0, token="test-token")
        self.assertTrue(web.is_loopback_host("127.0.0.1"))
        self.assertTrue(web.is_loopback_host("::1"))
        self.assertFalse(web.is_loopback_host("0.0.0.0"))


class HandlerDispatchErrorTests(unittest.TestCase):
    def test_unexpected_error_returns_generic_500(self) -> None:
        fixture = _ServerFixture()
        self.addCleanup(fixture.close)
        with patch.object(web, "handle_get", side_effect=RuntimeError("secret detail")):
            conn = http.client.HTTPConnection("127.0.0.1", fixture.server.port, timeout=5)
            conn.request("GET", "/api/health?", headers={"X-FH-Token": "test-token"})
            # /api/health bypasses auth but still calls handle_get
            response = conn.getresponse()
            body = json.loads(response.read().decode("utf-8"))
            conn.close()
        self.assertEqual(response.status, 500)
        self.assertEqual(body["error"], "internal error")
        self.assertNotIn("secret detail", json.dumps(body))
        self.assertIn("request_id", body)


if __name__ == "__main__":
    unittest.main()
