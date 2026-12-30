"""Per-provider credential storage in the operating system keychain.

Credentials are kept in the desktop keyring through ``secret-tool`` (libsecret)
under the service name ``freehive`` and the username ``provider-<id>`` for the
default key, or ``provider-<id>@<account>`` for extra named accounts. They
are never written to the database, logs or command lines. Environment
variables are accepted as a session-only fallback when the keychain has no
entry for that provider.
"""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
from pathlib import Path

from .common import PROVIDER_ID_RE, data_dir

KEYRING_SERVICE = "freehive"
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


def keyring_username(provider_id: str, account: str = DEFAULT_ACCOUNT) -> str:
    provider = _check_provider(provider_id)
    acct = check_account_name(account)
    base = f"provider-{provider}"
    return base if acct == DEFAULT_ACCOUNT else f"{base}@{acct}"


def keyring_label(provider_id: str, account: str = DEFAULT_ACCOUNT) -> str:
    provider = _check_provider(provider_id)
    acct = check_account_name(account)
    if acct == DEFAULT_ACCOUNT:
        return f"FreeHive API key: {provider}"
    return f"FreeHive API key: {provider} ({acct})"


def _store_path() -> Path | None:
    raw = os.environ.get("FH_KEYSTORE_FILE", "").strip()
    if not raw:
        return None
    return Path(raw).expanduser()


def stored_source() -> str:
    """Name of the active local credential store (keychain or file keystore)."""
    return "keystore" if _store_path() is not None else "keychain"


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
    with_suppress = getattr(os, "chmod", None)
    if with_suppress is not None:
        try:
            os.chmod(path.parent, 0o700)
        except OSError:
            pass
    fd = os.open(str(path), os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    try:
        os.write(fd, (json.dumps(data, ensure_ascii=False) + "\n").encode("utf-8"))
    finally:
        os.close(fd)
    try:
        os.chmod(path, 0o600)
    except OSError:
        pass


def _index_path() -> Path:
    return data_dir() / "key-accounts.json"


def _read_index() -> dict[str, list[str]]:
    """Return provider -> named account list (names only, never key values)."""
    try:
        raw = json.loads(_index_path().read_text(encoding="utf-8"))
    except Exception:
        return {}
    if not isinstance(raw, dict):
        return {}
    out: dict[str, list[str]] = {}
    for key, value in raw.items():
        if not isinstance(key, str) or not isinstance(value, list):
            continue
        names: list[str] = []
        for item in value:
            try:
                account = check_account_name(str(item))
            except KeychainError:
                continue
            if account != DEFAULT_ACCOUNT and account not in names:
                names.append(account)
        if names:
            out[key] = sorted(names)
    return out


def _write_index(data: dict[str, list[str]]) -> None:
    path = _index_path()
    try:
        path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
        fd = os.open(str(path), os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        try:
            os.write(fd, (json.dumps(data, ensure_ascii=False) + "\n").encode("utf-8"))
        finally:
            os.close(fd)
        try:
            os.chmod(path, 0o600)
        except OSError:
            pass
    except OSError:
        pass


def _remember_account(provider: str, account: str) -> None:
    if account == DEFAULT_ACCOUNT:
        return
    data = _read_index()
    names = data.get(provider) or []
    if account not in names:
        names.append(account)
        data[provider] = sorted(names)
        _write_index(data)


def _forget_account(provider: str, account: str) -> None:
    if account == DEFAULT_ACCOUNT:
        return
    data = _read_index()
    if provider not in data:
        return
    names = [item for item in data[provider] if item != account]
    if names:
        data[provider] = names
    else:
        data.pop(provider, None)
    _write_index(data)


def keychain_available() -> bool:
    if _store_path() is not None:
        return True
    return shutil.which("secret-tool") is not None


def _run(args: list[str], stdin_data: bytes | None = None, timeout: float = 8.0) -> subprocess.CompletedProcess[bytes]:
    try:
        return subprocess.run(
            args,
            input=stdin_data,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            timeout=timeout,
            check=False,
        )
    except FileNotFoundError as exc:
        raise KeychainError("secret-tool is not installed; the system keychain is not available") from exc
    except subprocess.TimeoutExpired as exc:
        raise KeychainError("the system keychain did not answer in time") from exc


def set_key(provider_id: str, key: str, name: str | None = None) -> None:
    provider = _check_provider(provider_id)
    account = check_account_name(name)
    if not key:
        raise KeychainError("API key is empty")
    store = _store_path()
    if store is not None:
        try:
            data = _read_store(store)
            data[_storage_id(provider, account)] = key
            _write_store(store, data)
        except OSError as exc:
            raise KeychainError(f"could not store the key in the local keystore: {exc}") from exc
        return
    if not keychain_available():
        raise KeychainError("secret-tool is not installed; set FH_KEYSTORE_FILE to use a local keystore file")
    result = _run(
        [
            "secret-tool",
            "store",
            "--label",
            keyring_label(provider, account),
            "service",
            KEYRING_SERVICE,
            "username",
            keyring_username(provider, account),
        ],
        stdin_data=key.encode("utf-8"),
    )
    if result.returncode != 0:
        detail = result.stderr.decode("utf-8", "replace").strip()
        raise KeychainError(f"could not store the key in the system keychain: {detail or 'unknown error'}")
    _remember_account(provider, account)


def get_keychain_key(provider_id: str, name: str | None = None) -> str | None:
    provider = _check_provider(provider_id)
    account = check_account_name(name)
    store = _store_path()
    if store is not None:
        return _read_store(store).get(_storage_id(provider, account)) or None
    if not keychain_available():
        return None
    try:
        result = _run(
            [
                "secret-tool",
                "lookup",
                "service",
                KEYRING_SERVICE,
                "username",
                keyring_username(provider, account),
            ]
        )
    except KeychainError:
        return None
    if result.returncode != 0:
        return None
    key = result.stdout.decode("utf-8", "replace").strip()
    return key or None


def list_stored_keys(provider_id: str) -> list[tuple[str, str]]:
    """Return ordered (account_name, key) pairs, default account first."""
    provider = _check_provider(provider_id)
    store = _store_path()
    out: list[tuple[str, str]] = []
    if store is not None:
        data = _read_store(store)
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
    if not keychain_available():
        return out
    default_key = get_keychain_key(provider)
    if default_key:
        out.append((DEFAULT_ACCOUNT, default_key))
    for account in sorted(_read_index().get(provider) or []):
        if account == DEFAULT_ACCOUNT:
            continue
        key = get_keychain_key(provider, account)
        if key:
            out.append((account, key))
    return out


def _delete_one(provider: str, account: str) -> bool:
    if not keychain_available():
        return False
    try:
        result = _run(
            [
                "secret-tool",
                "clear",
                "service",
                KEYRING_SERVICE,
                "username",
                keyring_username(provider, account),
            ]
        )
    except KeychainError:
        return False
    return result.returncode == 0


def delete_key(provider_id: str, name: str | None = None) -> bool:
    """Delete one named key, or all keys for the provider when name is None."""
    provider = _check_provider(provider_id)
    store = _store_path()
    if store is not None:
        data = _read_store(store)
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
                _write_store(store, data)
            except OSError:
                return False
        return removed
    if name is not None:
        account = check_account_name(name)
        removed = _delete_one(provider, account)
        _forget_account(provider, account)
        return removed
    accounts = [DEFAULT_ACCOUNT] + sorted(_read_index().get(provider) or [])
    removed = False
    for account in accounts:
        if _delete_one(provider, account):
            removed = True
        _forget_account(provider, account)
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
    """Keychain first, environment fallback. Never logs the value."""
    key = get_keychain_key(provider_id)
    if key:
        return key
    key, _ = env_key(env_names)
    return key


def credential_source(
    provider_id: str, env_names: list[str] | tuple[str, ...] | None = None
) -> tuple[str | None, str | None]:
    """Return (source, detail).

    ``source`` is ``"keychain"``, ``"keystore"``, ``"environment"`` or ``None``.
    ``detail`` is the environment variable name for environment credentials.
    """
    if get_keychain_key(provider_id):
        return stored_source(), None
    key, var = env_key(env_names)
    if key:
        return "environment", var
    return None, None
