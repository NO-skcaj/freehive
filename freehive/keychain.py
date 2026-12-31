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

import contextlib
import json
import os
import re
import tempfile
from pathlib import Path

from .common import PROVIDER_ID_RE, data_dir

try:
    import fcntl
except ImportError:  # pragma: no cover - Windows fallback
    fcntl = None  # type: ignore[assignment]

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
        text = path.read_text(encoding="utf-8")
    except FileNotFoundError:
        return {}
    except OSError as exc:
        raise KeychainError(f"could not read the local keystore: {exc}") from exc
    try:
        raw = json.loads(text)
    except (ValueError, json.JSONDecodeError) as exc:
        raise KeychainError(f"local keystore is not valid JSON: {path}") from exc
    if not isinstance(raw, dict):
        raise KeychainError(f"local keystore must be a JSON object: {path}")
    return {str(k): str(v) for k, v in raw.items() if isinstance(k, str) and isinstance(v, str) and v}


@contextlib.contextmanager
def _store_lock(path: Path):
    if fcntl is None:
        yield
        return
    lock_path = path.with_name(path.name + ".lock")
    lock_path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    fd = os.open(str(lock_path), os.O_CREAT | os.O_RDWR, 0o600)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX)
        yield
    finally:
        with contextlib.suppress(OSError):
            fcntl.flock(fd, fcntl.LOCK_UN)
        os.close(fd)


def _write_store(path: Path, data: dict[str, str]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    chmod = getattr(os, "chmod", None)
    if chmod is not None:
        with contextlib.suppress(OSError):
            chmod(path.parent, 0o700)
    fd, tmp_name = tempfile.mkstemp(prefix=f".{path.name}.", dir=str(path.parent))
    try:
        if chmod is not None:
            with contextlib.suppress(OSError):
                chmod(tmp_name, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            handle.write(json.dumps(data, ensure_ascii=False) + "\n")
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(tmp_name, path)
        if chmod is not None:
            with contextlib.suppress(OSError):
                chmod(path, 0o600)
        with contextlib.suppress(OSError):
            dir_fd = os.open(str(path.parent), os.O_RDONLY)
            try:
                os.fsync(dir_fd)
            finally:
                os.close(dir_fd)
    except BaseException:
        with contextlib.suppress(OSError):
            os.unlink(tmp_name)
        raise


def set_key(provider_id: str, key: str, name: str | None = None) -> None:
    provider = _check_provider(provider_id)
    account = check_account_name(name)
    if not key:
        raise KeychainError("API key is empty")
    path = store_path()
    try:
        with _store_lock(path):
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
    removed = False
    with _store_lock(path):
        data = _read_store(path)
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
