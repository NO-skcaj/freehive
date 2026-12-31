"""Shared credential-status items for the CLI and the service."""

from __future__ import annotations

from typing import Any, Callable

from . import keychain
from .agents import (
    agent_credential,
    agentic_provider,
    agentic_provider_available,
    is_agentic_provider,
)
from .providers import ProviderRegistry


def auth_status_item(
    registry: ProviderRegistry,
    provider_id: str,
    *,
    health: dict[str, Any] | None = None,
    account_health: dict[str, dict[str, Any]] | None = None,
    agentic_available: Callable[[str], bool] | None = None,
) -> dict[str, Any]:
    """Build the credential view for one provider, agentic provider or agent."""
    p = registry.get(provider_id)
    if p is not None:
        view = registry.provider_view(provider_id, health, account_health)
        return {
            "provider": provider_id,
            "label": p["label"],
            "kind": "provider",
            "configured": bool(view["configured"]),
            "source": view["credential_source"],
            "key_count": int(view.get("key_count") or 0),
            "accounts": list(view.get("accounts") or []),
            "keyless": bool(p["keyless"]),
            "env_vars": list(p["api_key_env"]),
            "status": view["status"],
            "key_url": p.get("key_url"),
            "notes": p.get("notes") or "",
        }
    if is_agentic_provider(provider_id):
        meta = agentic_provider(provider_id) or {}
        available = (
            bool(agentic_available(provider_id))
            if agentic_available is not None
            else agentic_provider_available(provider_id)
        )
        return {
            "provider": provider_id,
            "label": meta.get("label") or provider_id,
            "kind": "agentic",
            "configured": True,
            "source": None,
            "key_count": 0,
            "accounts": [],
            "keyless": True,
            "env_vars": [],
            "status": "ready" if available else "unavailable",
            "key_url": None,
            "notes": meta.get("notes") or "",
        }
    agent_meta = agent_credential(provider_id)
    if agent_meta is None:
        raise ValueError(f"Unknown provider '{provider_id}'.")
    stored = keychain.get_keychain_key(provider_id)
    source: str | None = keychain.stored_source() if stored else None
    if not stored:
        env_key, _var = keychain.env_key(agent_meta.get("api_key_env") or [])
        if env_key:
            source = "environment"
    configured = bool(stored or source == "environment")
    return {
        "provider": provider_id,
        "label": agent_meta["label"],
        "kind": "agent",
        "configured": configured,
        "source": source,
        "key_count": 1 if configured else 0,
        "accounts": (
            [{"name": "default", "source": source, "env_var": None}] if configured else []
        ),
        "keyless": False,
        "env_vars": list(agent_meta.get("api_key_env") or []),
        "status": "ready" if configured else "needs_key",
        "key_url": agent_meta.get("key_url"),
        "notes": agent_meta.get("notes") or "",
    }
