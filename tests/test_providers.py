"""Tests for provider HTTP helpers, error classification and config merging."""

from __future__ import annotations

import http.client
import json
import time
import unittest
import urllib.error
import urllib.request
from email.message import Message
from unittest.mock import patch

from freehive import providers
from freehive.providers import (
    ModelCallError,
    ProviderRegistry,
    _build_provider,
    _classify_http_error,
    _http_json,
    _parse_reset_seconds,
    _SafeRedirectHandler,
    chat_completion,
    parse_rate_limit_headers,
)


class FakeResponse:
    def __init__(self, status: int, body: bytes, headers: dict[str, str] | None = None) -> None:
        self.status = status
        self._body = body
        self.headers = Message()
        for key, value in (headers or {}).items():
            self.headers[key] = value

    def read(self) -> bytes:
        return self._body

    def __enter__(self) -> "FakeResponse":
        return self

    def __exit__(self, *exc: object) -> None:
        return None


class ClassifyTests(unittest.TestCase):
    def test_http_error_kinds(self) -> None:
        cases = [
            (401, "auth"),
            (403, "auth"),
            (402, "quota"),
            (404, "http"),
            (429, "rate_limit"),
            (500, "server"),
            (503, "server"),
        ]
        for status, kind in cases:
            err = _classify_http_error("p", None, status, b"{}", {})
            self.assertEqual(err.kind, kind, status)
        model_err = _classify_http_error("p", "m1", 404, b"{}", {})
        self.assertEqual(model_err.kind, "model_not_found")

    def test_retry_after_header(self) -> None:
        err = _classify_http_error("p", "m", 429, b"{}", {"Retry-After": "7"})
        self.assertEqual(err.kind, "rate_limit")
        self.assertEqual(err.retry_after, 7.0)


class RateLimitTests(unittest.TestCase):
    def test_parse_rate_limit_headers(self) -> None:
        result = parse_rate_limit_headers(
            {
                "x-ratelimit-limit-tokens-minute": "6000",
                "x-ratelimit-remaining-tokens-minute": "5900",
                "x-ratelimit-reset-tokens-minute": "8s",
                "Retry-After": "3",
            }
        )
        self.assertIsNotNone(result)
        assert result is not None
        self.assertEqual(result["groups"]["tokens_minute"]["limit"], 6000)
        self.assertEqual(result["groups"]["tokens_minute"]["remaining"], 5900)
        self.assertEqual(result["groups"]["tokens_minute"]["reset"], "8s")
        self.assertEqual(result["groups"]["tokens_minute"]["reset_seconds"], 8.0)
        self.assertEqual(result["retry_after_s"], 3.0)
        self.assertIsNone(parse_rate_limit_headers(None))
        self.assertIsNone(parse_rate_limit_headers({}))

    def test_parse_reset_seconds_formats(self) -> None:
        self.assertEqual(_parse_reset_seconds("8"), 8.0)
        self.assertEqual(_parse_reset_seconds("1m30s"), 90.0)
        self.assertEqual(_parse_reset_seconds("PT1H30M"), 5400.0)
        self.assertIsNone(_parse_reset_seconds("nan"))
        self.assertIsNone(_parse_reset_seconds(""))
        self.assertIsNone(_parse_reset_seconds("soon"))
        epoch = time.time() + 120
        seconds = _parse_reset_seconds(str(int(epoch)))
        self.assertIsNotNone(seconds)
        assert seconds is not None
        self.assertTrue(100 <= seconds <= 125, seconds)


class HttpJsonTests(unittest.TestCase):
    def test_rejects_missing_timeout(self) -> None:
        with self.assertRaises(ModelCallError) as ctx:
            _http_json("GET", "https://example.com/v1/models", {}, None, None, "p")
        self.assertEqual(ctx.exception.kind, "config")

    def test_requires_https_except_loopback(self) -> None:
        with self.assertRaises(ModelCallError) as ctx:
            _http_json("GET", "http://example.com/v1/models", {}, None, 5.0, "p")
        self.assertEqual(ctx.exception.kind, "config")
        with patch.object(providers, "_http_open", return_value=FakeResponse(200, b"{}")):
            status, _headers, raw = _http_json("GET", "http://127.0.0.1:9/v1/models", {}, None, 5.0, "p")
        self.assertEqual((status, raw), (200, b"{}"))

    def test_http_exception_becomes_network_error(self) -> None:
        with patch.object(providers, "_http_open", side_effect=http.client.BadStatusLine("bad")):
            with self.assertRaises(ModelCallError) as ctx:
                _http_json("GET", "https://example.com/v1/models", {}, None, 5.0, "p")
        self.assertEqual(ctx.exception.kind, "network")

    def test_redirect_handler_strips_auth_cross_host(self) -> None:
        handler = _SafeRedirectHandler()
        request = urllib.request.Request(
            "https://one.example/v1/chat",
            headers={"Authorization": "Bearer secret", "X-Other": "1"},
        )
        redirected = handler.redirect_request(
            request, None, 302, "Found", Message(), "https://two.example/v1/chat"
        )
        assert redirected is not None
        names = {name.lower(): value for name, value in redirected.headers.items()}
        self.assertNotIn("authorization", names)
        self.assertEqual(names.get("x-other"), "1")
        same = handler.redirect_request(
            request, None, 302, "Found", Message(), "https://one.example/v2/chat"
        )
        assert same is not None
        same_names = {name.lower(): value for name, value in same.headers.items()}
        self.assertEqual(same_names.get("authorization"), "Bearer secret")

    def test_redirect_handler_blocks_unsafe_scheme(self) -> None:
        handler = _SafeRedirectHandler()
        request = urllib.request.Request("https://one.example/v1/chat")
        with self.assertRaises(urllib.error.URLError):
            handler.redirect_request(request, None, 302, "Found", Message(), "http://evil.example/x")


class ChatCompletionTests(unittest.TestCase):
    def _target(self) -> dict:
        return {
            "provider": "p",
            "model": "m",
            "base_url": "https://127.0.0.1/v1",
            "api_key": "k",
            "keyless": False,
            "chat_path": "/chat/completions",
        }

    def test_text_content_and_usage(self) -> None:
        payload = {
            "choices": [{"message": {"content": "hello"}, "finish_reason": "stop"}],
            "usage": {"prompt_tokens": 3, "completion_tokens": 2, "total_tokens": 5},
        }
        response = FakeResponse(200, json.dumps(payload).encode("utf-8"))
        with patch.object(providers, "_http_open", return_value=response):
            result = chat_completion(self._target(), [{"role": "user", "content": "hi"}], 5.0)
        self.assertEqual(result["content"], "hello")
        self.assertEqual(result["finish_reason"], "stop")
        self.assertEqual(result["usage"]["total_tokens"], 5)

    def test_list_content_parts(self) -> None:
        payload = {
            "choices": [{"message": {"content": [{"text": "a"}, "b"]}, "finish_reason": "stop"}],
        }
        response = FakeResponse(200, json.dumps(payload).encode("utf-8"))
        with patch.object(providers, "_http_open", return_value=response):
            result = chat_completion(self._target(), [{"role": "user", "content": "hi"}], 5.0)
        self.assertEqual(result["content"], "ab")
        self.assertIsNone(result["usage"])

    def test_empty_content_is_bad_response(self) -> None:
        payload = {"choices": [{"message": {"content": "  "}}]}
        response = FakeResponse(200, json.dumps(payload).encode("utf-8"))
        with patch.object(providers, "_http_open", return_value=response):
            with self.assertRaises(ModelCallError) as ctx:
                chat_completion(self._target(), [{"role": "user", "content": "hi"}], 5.0)
        self.assertEqual(ctx.exception.kind, "bad_response")

    def test_http_error_status_raises_classified_error(self) -> None:
        response = FakeResponse(429, b"{}", {"Retry-After": "2"})
        with patch.object(providers, "_http_open", return_value=response):
            with self.assertRaises(ModelCallError) as ctx:
                chat_completion(self._target(), [{"role": "user", "content": "hi"}], 5.0)
        self.assertEqual(ctx.exception.kind, "rate_limit")


class ProviderConfigTests(unittest.TestCase):
    def test_override_models_merge_and_replace(self) -> None:
        base = {
            "label": "Kilo",
            "base_url": "https://example.com/v1",
            "keyless": True,
            "api_key_env": [],
            "default_model": "builtin-default",
            "models": ["builtin-default", "builtin-other"],
            "roles": ["general"],
            "enabled": True,
            "aliases": {},
            "rates": {},
            "flavor": "openai",
        }
        merged = _build_provider("kilo", base, {"models": ["my-model"]})
        self.assertEqual(merged["models"][0], "my-model")
        self.assertIn("builtin-default", merged["models"])
        replaced = _build_provider("kilo", base, {"models": ["my-model"], "models_replace": True})
        self.assertEqual(replaced["models"], ["my-model"])

    def test_registry_guards_invalid_provider_ids(self) -> None:
        registry = ProviderRegistry({"providers": {"bad id!": {}, "custom": {"base_url": "https://example.com/v1", "models": ["m"]}}})
        self.assertNotIn("bad id!", registry.providers)
        self.assertIn("custom", registry.providers)
        self.assertTrue(any("invalid provider id" in warning for warning in registry.warnings))


if __name__ == "__main__":
    unittest.main()
