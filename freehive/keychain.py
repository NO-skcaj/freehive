"""Per-provider credential storage in a local JSON keystore file.

Credentials are kept in a mode-0600 JSON file under the FreeHive data
directory (``<data_dir>/keystore.json`` by default, or the file given by
``FH_KEYSTORE_FILE``). The store maps ``<id>`` for the default key and
``<id>@<account>`` for extra named accounts to key values. Environment
variables are accepted as a session-only fallback when the store has no
entry for that provider. No desktop keyring, wallet daemon, or external
tool is required.
"""

from __future__ import annotations

import json
import os
import re
from pathlib import Path

from .common import PROVIDER_ID_RE, data_dir

DEFAULT_ACCOUNT = "default"
ACCOUNT_NAME_RE = re.compile(r"^[a-z0-9][a-z0-9._-]{0,31}$")


class KeychainError(RuntimeError):
    pass


def _check_provider(provider_id: str) -> str:
    value = str(provider_id or "").strip().lower()
    if not PROVIDER_ID_RE.match(value):
        raise KeychainError(f"invalid provider id '{provider_id}'")
    return value


def check_account_name(name: str | None) -> str:
    """Normalize and validate an account name. Empty means the default account."""
    value = str(name or "").strip().lower()
    if not value:
        return DEFAULT_ACCOUNT
    if not ACCOUNT_NAME_RE.match(value):
        raise KeychainError(
            f"invalid account name '{name}': use lowercase letters, digits, "
            "'.', '_' or '-' (max 32 chars)"
        )
    return value


def _storage_id(provider_id: str, account: str) -> str:
    return provider_id if account == DEFAULT_ACCOUNT else f"{provider_id}@{account}"


def store_path() -> Path:
    """Path of the local JSON keystore file."""
    raw = os.environ.get("FH_KEYSTORE_FILE", "").strip()
    if raw:
        return Path(raw).expanduser()
    return data_dir() / "keystore.json"


def stored_source() -> str:
    """Name of the active credential store."""
    return "keystore"


def _read_store(path: Path) -> dict[str, str]:
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return {}
    if not isinstance(raw, dict):
        return {}
    return {str(k): str(v) for k, v in raw.items() if isinstance(k, str) and isinstance(v, str) and v}


def _write_store(path: Path, data: dict[str, str]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    chmod = getattr(os, "chmod", None)
    if chmod is not None:
        try:
            chmod(path.parent, 0o700)
        except OSError:
            pass
    fd = os.open(str(path), os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    try:
        os.write(fd, (json.dumps(data, ensure_ascii=False) + "\n").encode("utf-8"))
    finally:
        os.close(fd)
    if chmod is not None:
        try:
            chmod(path, 0o600)
        except OSError:
            pass


def set_key(provider_id: str, key: str, name: str | None = None) -> None:
    provider = _check_provider(provider_id)
    account = check_account_name(name)
    if not key:
        raise KeychainError("API key is empty")
    path = store_path()
    try:
        data = _read_store(path)
        data[_storage_id(provider, account)] = key
        _write_store(path, data)
    except OSError as exc:
        raise KeychainError(f"could not store the key in the local keystore: {exc}") from exc


def get_keychain_key(provider_id: str, name: str | None = None) -> str | None:
    provider = _check_provider(provider_id)
    account = check_account_name(name)
    return _read_store(store_path()).get(_storage_id(provider, account)) or None


def list_stored_keys(provider_id: str) -> list[tuple[str, str]]:
    """Return ordered (account_name, key) pairs, default account first."""
    provider = _check_provider(provider_id)
    data = _read_store(store_path())
    out: list[tuple[str, str]] = []
    default_key = data.get(provider)
    if default_key:
        out.append((DEFAULT_ACCOUNT, default_key))
    prefix = provider + "@"
    named: list[tuple[str, str]] = []
    for storage, value in data.items():
        if not value or not storage.startswith(prefix):
            continue
        try:
            account = check_account_name(storage[len(prefix):])
        except KeychainError:
            continue
        if account == DEFAULT_ACCOUNT:
            continue
        named.append((account, value))
    named.sort(key=lambda item: item[0])
    out.extend(named)
    return out


def delete_key(provider_id: str, name: str | None = None) -> bool:
    """Delete one named key, or all keys for the provider when name is None."""
    provider = _check_provider(provider_id)
    path = store_path()
    data = _read_store(path)
    removed = False
    if name is not None:
        account = check_account_name(name)
        storage = _storage_id(provider, account)
        if storage not in data:
            return False
        data.pop(storage, None)
        removed = True
    else:
        prefix = provider + "@"
        for storage in list(data):
            if storage == provider or storage.startswith(prefix):
                data.pop(storage, None)
                removed = True
    if removed:
        try:
            _write_store(path, data)
        except OSError:
            return False
    return removed


def env_key(env_names: list[str] | tuple[str, ...] | None) -> tuple[str | None, str | None]:
    """Return (key, env_var_name) from the environment, if set."""
    for name in env_names or ():
        if not name:
            continue
        value = os.environ.get(str(name))
        if value and value.strip():
            return value.strip(), str(name)
    return None, None


def resolve_key(provider_id: str, env_names: list[str] | tuple[str, ...] | None = None) -> str | None:
    """Stored key first, environment fallback. Never logs the value."""
    key = get_keychain_key(provider_id)
    if key:
        return key
    key, _ = env_key(env_names)
    return key


def credential_source(
    provider_id: str, env_names: list[str] | tuple[str, ...] | None = None
) -> tuple[str | None, str | None]:
    """Return (source, detail).

    ``source`` is ``"keystore"``, ``"environment"`` or ``None``.
    ``detail`` is the environment variable name for environment credentials.
    """
    if get_keychain_key(provider_id):
        return stored_source(), None
    key, var = env_key(env_names)
    if key:
        return "environment", var
    return None, None
