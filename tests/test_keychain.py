"""Atomic local keystore tests."""

from __future__ import annotations

import json
import os
import stat
import tempfile
import threading
import unittest
from pathlib import Path
from unittest.mock import patch

from freehive import keychain


class KeychainTests(unittest.TestCase):
    def test_missing_store_is_empty_and_corrupt_store_raises(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "keystore.json"
            with patch.dict(os.environ, {"FH_KEYSTORE_FILE": str(path)}):
                self.assertIsNone(keychain.get_keychain_key("kilo"))
                path.write_text("{not json", encoding="utf-8")
                with self.assertRaises(keychain.KeychainError):
                    keychain.get_keychain_key("kilo")
                # A corrupt store must not be silently overwritten.
                with self.assertRaises(keychain.KeychainError):
                    keychain.set_key("kilo", "secret")
                self.assertEqual(path.read_text(encoding="utf-8"), "{not json")
                path.write_text("[]", encoding="utf-8")
                with self.assertRaises(keychain.KeychainError):
                    keychain.list_stored_keys("kilo")

    def test_concurrent_set_key_persists_both_keys(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "keystore.json"
            with patch.dict(os.environ, {"FH_KEYSTORE_FILE": str(path)}):
                barrier = threading.Barrier(2)
                errors: list[BaseException] = []

                def worker(provider: str, key: str) -> None:
                    try:
                        barrier.wait(timeout=5)
                        keychain.set_key(provider, key)
                    except BaseException as exc:  # pragma: no cover - test failure detail
                        errors.append(exc)

                threads = [
                    threading.Thread(target=worker, args=("kilo", "k1")),
                    threading.Thread(target=worker, args=("groq", "k2")),
                ]
                for thread in threads:
                    thread.start()
                for thread in threads:
                    thread.join(timeout=10)
                self.assertEqual(errors, [])
                data = json.loads(path.read_text(encoding="utf-8"))
                self.assertEqual(data, {"kilo": "k1", "groq": "k2"})
                mode = stat.S_IMODE(path.stat().st_mode)
                self.assertEqual(mode, 0o600)
                self.assertEqual(keychain.delete_key("kilo"), True)
                self.assertFalse(keychain.delete_key("kilo"))

    def test_delete_preserves_other_providers(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "keystore.json"
            with patch.dict(os.environ, {"FH_KEYSTORE_FILE": str(path)}):
                keychain.set_key("kilo", "k1", "work")
                keychain.set_key("kilo", "k2")
                keychain.set_key("groq", "k3")
                self.assertTrue(keychain.delete_key("kilo"))
                self.assertEqual(keychain.list_stored_keys("kilo"), [])
                self.assertEqual(keychain.get_keychain_key("groq"), "k3")


if __name__ == "__main__":
    unittest.main()
