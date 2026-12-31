"""Free-tier provider registry and OpenAI-compatible HTTP helpers for FreeHive.

The registry merges built-in free providers with the user's ``providers``
config. It resolves credentials (local keystore first, environment fallback), model
IDs, and ordered routing candidates for ``--provider auto``.
"""

from __future__ import annotations

import contextlib
import copy
import hashlib
import http.client
import json
import os
import re
import socket
import time
import urllib.error
import urllib.parse
import urllib.request
from email.utils import parsedate_to_datetime
from typing import Any, Callable

from . import keychain
from .common import (
    APP_NAME,
    DEFAULT_PROVIDER,
    _as_bool as _common_as_bool,
    _as_list as _as_str_list,
    DEFAULT_ROLE,
    EXIT_ERROR,
    EXIT_USAGE,
    FREEBUFF_FREE_DEFAULT_MODEL,
    FREEBUFF_FREE_MODEL_ALIASES,
    FREEBUFF_FREE_MODEL_RATES,
    FREEBUFF_FREE_MODELS,
    PROVIDER_ID_RE,
    VERSION,
    dedupe,
    iso_time,
)

USER_AGENT = f"{APP_NAME}/{VERSION}"
BUILTIN_ORDER = [
    "kilo",
    "groq",
    "zai",
    "qwen-portal",
    "openrouter",
    "stencil",
    "gemini",
    "cohere",
    "nvidia",
    "cloudflare",
    "sea-lion",
    "typhoon",
    "freeinference",
    "ovhcloud",
    "mixlayer",
    "pollinations",
    "ai-horde",
    "databricks",
    "novai",
    "ollama",
    "freebuff",
]
MODEL_CACHE_SECONDS = 60.0
MODEL_ERROR_CACHE_SECONDS = 10.0


class ProviderError(RuntimeError):
    """A routing or configuration error that maps to an RPC error."""

    def __init__(
        self,
        message: str,
        *,
        kind: str = "provider_error",
        exit_code: int = EXIT_ERROR,
        hint: str | None = None,
        data: dict[str, Any] | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.kind = kind
        self.exit_code = exit_code
        self.hint = hint
        self.data = dict(data or {})


class ModelCallError(RuntimeError):
    """A failed model or model-list request to one provider."""

    def __init__(
        self,
        message: str,
        *,
        kind: str = "provider_error",
        provider: str | None = None,
        model: str | None = None,
        status: int | None = None,
        retry_after: float | None = None,
        hint: str | None = None,
        rate_limit: dict[str, Any] | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.kind = kind
        self.provider = provider
        self.model = model
        self.status = status
        self.retry_after = retry_after
        self.hint = hint
        self.rate_limit = rate_limit


# ---------------------------------------------------------------------------
# Built-in free providers
# ---------------------------------------------------------------------------


def _builtin_providers() -> dict[str, dict[str, Any]]:
    return {
        "kilo": {
            "label": "Kilo AI Gateway",
            "base_url": "https://ai-gateway.kilo.ai/api/v1",
            "keyless": True,
            "api_key_env": ["KILO_API_KEY"],
            "default_model": "nvidia/nemotron-3.5-lightning:free",
            "models": ["nvidia/nemotron-3.5-lightning:free", "kilo-auto/free"],
            "roles": ["general", "coder", "reviewer", "critic", "summarizer"],
            "enabled": True,
            "dynamic_models": False,
            "model_filter": None,
            "aliases": {},
            "rates": {},
            "flavor": "openai",
            "key_url": "https://app.kilo.ai/profile",
            "notes": "Keyless free models, rate-limited per IP. An optional Kilo personal access token (kilo_pat_...) raises limits.",
        },
        "groq": {
            "label": "Groq",
            "base_url": "https://api.groq.com/openai/v1",
            "keyless": False,
            "api_key_env": ["GROQ_API_KEY"],
            "default_model": "openai/gpt-oss-120b",
            "models": ["openai/gpt-oss-120b", "openai/gpt-oss-20b", "qwen/qwen3.8-27b"],
            "roles": ["general", "coder", "reviewer", "critic", "summarizer"],
            "enabled": True,
            "dynamic_models": False,
            "model_filter": None,
            "aliases": {},
            "rates": {},
            "flavor": "openai",
            "key_url": "https://console.groq.com/keys",
            "notes": "Free tier: 10 requests/min, 100 requests/day, 200K tokens/day per model (December 2026).",
        },
        "zai": {
            "label": "Z.ai (GLM)",
            "base_url": "https://api.z.ai/api/paas/v4",
            "keyless": False,
            "api_key_env": ["ZAI_API_KEY", "ZAI_GLM_API_KEY"],
            "default_model": "glm-4.7-flash",
            "models": ["glm-4.7-flash", "glm-4.5-flash", "glm-4.6v-flash"],
            "roles": ["general", "coder", "reviewer", "researcher", "planner", "critic", "summarizer"],
            "enabled": True,
            "dynamic_models": False,
            "model_filter": None,
            "aliases": {},
            "rates": {},
            "flavor": "openai",
            "key_url": "https://z.ai/manage-apikey/apikey-list",
            "notes": "GLM-4.7-Flash, GLM-4.5-Flash and GLM-4.6V-Flash are free; limits are shown in the Z.ai console. Use a Standard API key.",
        },
        "qwen-portal": {
            "label": "Qwen Portal",
            "base_url": "https://portal.qwen.ai/v1",
            "keyless": False,
            "api_key_env": ["QWEN_PORTAL_API_KEY", "QWEN_API_KEY"],
            "default_model": "coder-model",
            "models": ["coder-model", "vision-model"],
            "roles": ["general", "coder", "reviewer", "summarizer"],
            "enabled": True,
            "dynamic_models": False,
            "model_filter": None,
            "aliases": {},
            "rates": {},
            "flavor": "openai",
            "key_url": "https://chat.qwen.ai/",
            "notes": "OpenAI-compatible portal endpoint. Qwen Code's free OAuth tier ended 2026-04-15; use a portal token.",
        },
        "openrouter": {
            "label": "OpenRouter",
            "base_url": "https://openrouter.ai/api/v1",
            "keyless": False,
            "api_key_env": ["OPENROUTER_API_KEY"],
            "default_model": "",
            "models": [],
            "roles": ["general", "reviewer", "researcher", "planner", "critic", "summarizer"],
            "enabled": True,
            "dynamic_models": True,
            "model_filter": ":free",
            "aliases": {},
            "rates": {},
            "flavor": "openai",
            "key_url": "https://openrouter.ai/keys",
            "quota_path": "/key",
            "notes": "Discovers models ending in ':free' from the live model list. Free tier: 20 req/min and 50 req/day (1,000/day after $10 credits).",
        },
        "stencil": {
            "label": "Stencil Cloud",
            "base_url": "https://cloud.stencil.so/v1",
            "keyless": False,
            "api_key_env": ["STENCIL_API_KEY"],
            "default_model": "meta/muse-glimmer-1.5",
            "models": ["meta/muse-glimmer-1.5"],
            "roles": ["general", "coder", "reviewer", "researcher", "planner", "critic", "summarizer"],
            "enabled": True,
            "dynamic_models": True,
            "model_filter": None,
            "aliases": {},
            "rates": {},
            "flavor": "openai",
            "key_url": "https://stencil.so/",
            "notes": "Muse Glimmer 1.5 is free with a Stencil account; other models need Core. API keys start with sk-omp-.",
        },
        "gemini": {
            "label": "Google AI Studio (Gemini)",
            "base_url": "https://generativelanguage.googleapis.com/v1beta/openai",
            "keyless": False,
            "api_key_env": ["GEMINI_API_KEY", "GOOGLE_API_KEY"],
            "default_model": "gemini-3.8-flash",
            "models": ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite"],
            "roles": ["general", "coder", "reviewer", "researcher", "planner", "critic", "summarizer"],
            "enabled": True,
            "dynamic_models": False,
            "model_filter": None,
            "aliases": {},
            "rates": {},
            "flavor": "openai",
            "key_url": "https://aistudio.google.com/apikey",
            "notes": "Free tier for Flash and Gemma models; per-project limits appear in AI Studio. Free-tier prompts may be used to improve Google products.",
        },
        "cohere": {
            "label": "Cohere",
            "base_url": "https://api.cohere.ai/compatibility/v1",
            "keyless": False,
            "api_key_env": ["COHERE_API_KEY"],
            "default_model": "command-a-03-2025",
            "models": ["command-a-03-2025", "command-r-plus-08-2024", "command-r7b-12-2024"],
            "roles": ["general", "coder", "reviewer", "summarizer"],
            "enabled": True,
            "dynamic_models": True,
            "model_filter": None,
            "aliases": {},
            "rates": {},
            "flavor": "openai",
            "key_url": "https://dashboard.cohere.com/api-keys",
            "notes": "Trial keys are free: 20 requests/min, 1,000 API calls/month, for evaluation.",
        },
        "nvidia": {
            "label": "NVIDIA NIM",
            "base_url": "https://integrate.api.nvidia.com/v1",
            "keyless": False,
            "api_key_env": ["NVIDIA_API_KEY", "NVIDIA_NIM_API_KEY"],
            "default_model": "openai/gpt-oss-120b",
            "models": ["openai/gpt-oss-120b"],
            "roles": ["general", "coder", "reviewer", "planner", "critic", "summarizer"],
            "enabled": True,
            "dynamic_models": True,
            "model_filter": None,
            "aliases": {},
            "rates": {},
            "flavor": "openai",
            "key_url": "https://build.nvidia.com/",
            "notes": "Free developer key for models marked Free Endpoint on build.nvidia.com; about 40 requests/min.",
        },
        "cloudflare": {
            "label": "Cloudflare Workers AI",
            "base_url": "https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/ai/v1",
            "keyless": False,
            "api_key_env": ["CLOUDFLARE_API_TOKEN"],
            "default_model": "@cf/openai/gpt-oss-120b",
            "models": [
                "@cf/openai/gpt-oss-120b",
                "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
                "@cf/google/gemma-4-26b-a4b-it",
                "@cf/qwen/qwen3.8-27b",
                "@cf/zai-org/glm-4.7-flash",
            ],
            "roles": ["general", "coder", "reviewer", "researcher", "planner", "critic", "summarizer"],
            "enabled": True,
            "dynamic_models": False,
            "model_filter": None,
            "aliases": {},
            "rates": {},
            "flavor": "openai",
            "key_url": "https://dash.cloudflare.com/profile/api-tokens",
            "notes": "Free tier: 10,000 Neurons/day, reset at 00:00 UTC. Set CLOUDFLARE_ACCOUNT_ID and a Workers AI API token. Curated free models only; paid-only models are excluded.",
        },
        "sea-lion": {
            "label": "SEA-LION (AI Singapore)",
            "base_url": "https://api.sea-lion.ai/v1",
            "keyless": False,
            "api_key_env": ["SEA_LION_API_KEY"],
            "default_model": "aisingapore/Qwen-SEA-LION-v5-27B",
            "models": [
                "aisingapore/Qwen-SEA-LION-v5-27B",
                "aisingapore/Qwen-SEA-LION-v4.5-27B-IT",
                "aisingapore/Llama-SEA-LION-v3.5-70B-R",
            ],
            "roles": ["general", "coder", "reviewer", "researcher", "planner", "critic", "summarizer"],
            "enabled": True,
            "dynamic_models": True,
            "model_filter": None,
            "aliases": {},
            "rates": {},
            "flavor": "openai",
            "key_url": "https://playground.sea-lion.ai/key-manager",
            "notes": "Free proof-of-concept API: 10 requests/min per user. Sign in with Google to create a trial key. Light usage only; /models is the authoritative model list.",
        },
        "typhoon": {
            "label": "Typhoon (SCB 10X)",
            "base_url": "https://api.opentyphoon.ai/v1",
            "keyless": False,
            "api_key_env": ["TYPHOON_API_KEY", "OPENTYPHOON_API_KEY"],
            "default_model": "typhoon-v2.5-30b-a3b-instruct",
            "models": ["typhoon-v2.5-30b-a3b-instruct"],
            "roles": ["general", "coder", "reviewer", "summarizer"],
            "enabled": True,
            "dynamic_models": False,
            "model_filter": None,
            "aliases": {},
            "rates": {},
            "flavor": "openai",
            "key_url": "https://playground.opentyphoon.ai/api-key",
            "notes": "Free research showcase: 5 requests/s and 200 requests/min for the text model. Usage data is collected to improve the model and API.",
        },
        "freeinference": {
            "label": "FreeInference (Harvard SEAS)",
            "base_url": "https://freeinference.org/v1",
            "keyless": False,
            "api_key_env": ["FREEINFERENCE_API_KEY"],
            "default_model": "glm-5.3-flash",
            "models": ["glm-5.3-flash", "deepseek-v4-flash", "qwen3.6-35b"],
            "roles": ["general", "coder", "reviewer", "researcher", "planner", "critic", "summarizer"],
            "enabled": True,
            "dynamic_models": False,
            "model_filter": None,
            "aliases": {},
            "rates": {},
            "flavor": "openai",
            "key_url": "https://freeinference.org/signup",
            "notes": "Free research and education API; email signup, no card. Free models: glm-5.3-flash, deepseek-v4-flash, qwen3.6-35b. Daily quota varies; prompts and responses are logged for research and onboarding may be paused.",
        },
        "ovhcloud": {
            "label": "OVHcloud AI Endpoints",
            "base_url": "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1",
            "keyless": True,
            "api_key_env": ["OVHCLOUD_AI_API_KEY"],
            "default_model": "Qwen3.8-27B",
            "models": [
                "Qwen3.8-27B",
                "DeepSeek-V4.1-Flash-1017",
                "Qwen3.5-397B-A17B",
                "gpt-oss-120b",
                "Meta-Llama-3_3-70B-Instruct",
                "Mistral-Small-3.2-24B-Instruct-2506",
                "Qwen3.6-27B",
                "gemma-4-26b-a4b",
                "qwen3.6-35b-a3b",
                "Qwen3.5-9B",
                "gpt-oss-20b",
            ],
            "roles": ["general", "coder", "reviewer", "researcher", "planner", "critic", "summarizer"],
            "enabled": True,
            "dynamic_models": False,
            "model_filter": None,
            "aliases": {},
            "rates": {},
            "flavor": "openai",
            "key_url": None,
            "notes": "Keyless anonymous access: 2 requests/min per IP per model. An optional OVHcloud API key needs a Public Cloud project with a payment method, so it is not needed for free use. Curated text models; the live catalog also lists TTS, vision and embedding models.",
        },
        "mixlayer": {
            "label": "Mixlayer",
            "base_url": "https://mixlayer.ai/v1",
            "keyless": False,
            "api_key_env": ["MIXLAYER_API_KEY"],
            "default_model": "qwen/qwen3.5-4b-free",
            "models": ["qwen/qwen3.5-4b-free"],
            "roles": ["general", "coder", "reviewer", "critic", "summarizer"],
            "enabled": True,
            "dynamic_models": False,
            "model_filter": None,
            "aliases": {},
            "rates": {},
            "flavor": "openai",
            "key_url": "https://console.mixlayer.com/app/api-keys",
            "notes": "Free qwen/qwen3.5-4b-free model; signup and API key required, no prepaid credit needed for the free model. Other models are paid.",
        },
        "pollinations": {
            "label": "Pollinations Classic",
            "base_url": "https://text.pollinations.ai",
            "keyless": True,
            "api_key_env": ["POLLINATIONS_API_KEY"],
            "default_model": "openai-fast",
            "models": ["openai-fast"],
            "roles": ["general", "coder", "reviewer", "critic", "summarizer"],
            "enabled": True,
            "dynamic_models": True,
            "model_filter": None,
            "aliases": {},
            "rates": {},
            "flavor": "openai",
            "chat_path": "/openai",
            "models_path": "/models",
            "key_url": None,
            "notes": "Keyless Classic endpoint with one anonymous model (openai-fast, reportedly Nemotron 3.5 Lightning). Limits: one request per 45 seconds, 100 replies/day/IP and 16K-character prompts. The newer gen.pollinations.ai API needs a key and balance.",
        },
        "ai-horde": {
            "label": "AI Horde",
            "base_url": "https://oai.aihorde.net/v1",
            "keyless": True,
            "api_key_env": ["AI_HORDE_API_KEY"],
            "default_model": "Qwen/Qwen3.8-Flash-Next",
            "models": ["Qwen/Qwen3.8-Flash-Next", "Qwen/Qwen4-35B-A3B", "lmstudio/Qwen3.5-9B"],
            "roles": ["general", "coder", "reviewer", "critic", "summarizer"],
            "enabled": True,
            "dynamic_models": True,
            "model_filter": None,
            "aliases": {},
            "rates": {},
            "flavor": "openai",
            "key_url": "https://aihorde.net/register",
            "notes": "Keyless anonymous access to volunteer-hosted models; variable latency. Output is 512-4096 tokens depending on load. Optional key raises priority and limits. Use /models for the live catalog.",
        },
        "databricks": {
            "label": "Databricks Free Edition",
            "base_url": "https://${DATABRICKS_HOST}/ai-gateway/mlflow/v1",
            "keyless": False,
            "api_key_env": ["DATABRICKS_TOKEN", "DATABRICKS_API_TOKEN"],
            "default_model": "system.ai.gpt-oss-120b",
            "models": [
                "system.ai.gpt-oss-120b",
                "system.ai.gpt-oss-20b",
                "system.ai.meta-llama-3-3-70b-instruct",
                "system.ai.glm-5-3-flash",
            ],
            "roles": ["general", "coder", "reviewer", "researcher", "planner", "critic", "summarizer"],
            "enabled": True,
            "dynamic_models": False,
            "model_filter": None,
            "aliases": {},
            "rates": {},
            "flavor": "openai",
            "key_url": "https://databricks.com/signup/free-edition",
            "notes": "Free Edition workspace, non-commercial use with daily fair-use limits; Databricks may train on your data. Set DATABRICKS_HOST to the workspace URL or hostname and store a personal access token as DATABRICKS_TOKEN. Model names vary by workspace; copy a model service name from AI Gateway > Models.",
        },
        "novai": {
            "label": "NovAI",
            "base_url": "https://aiapi-pro.com/v1",
            "keyless": False,
            "api_key_env": ["NOVAI_API_KEY"],
            "default_model": "glm-4.7-flash",
            "models": ["glm-4.7-flash", "glm-4.6v-flash", "glm-4.1v-thinking-flash"],
            "roles": ["general", "coder", "reviewer", "summarizer"],
            "enabled": True,
            "dynamic_models": False,
            "model_filter": None,
            "aliases": {},
            "rates": {},
            "flavor": "openai",
            "key_url": "https://aiapi-pro.com/register",
            "notes": "Free email signup key (nvai-), no card. 10 free-model calls/day and 5 requests/min before any top-up; resets 00:00 UTC+8. Free models share the daily cap. Small gateway; use with caution.",
        },
        "ollama": {
            "label": "Ollama (local)",
            "base_url": "http://127.0.0.1:11434/v1",
            "keyless": True,
            "api_key_env": ["OLLAMA_API_KEY"],
            "default_model": "",
            "models": [],
            "roles": ["general", "coder", "reviewer", "researcher", "planner", "critic", "summarizer"],
            "enabled": True,
            "dynamic_models": True,
            "model_filter": None,
            "aliases": {},
            "rates": {},
            "flavor": "openai",
            "key_url": "https://ollama.com/",
            "notes": "Uses models you have pulled locally. No network or key is needed.",
        },
        "freebuff": {
            "label": "Freebuff free API",
            "base_url": "https://api.freebuff.page/v1",
            "keyless": False,
            "api_key_env": ["FREEBUFF_FREE_API_KEY"],
            "default_model": FREEBUFF_FREE_DEFAULT_MODEL,
            "models": list(FREEBUFF_FREE_MODELS),
            "roles": ["general", "coder", "reviewer"],
            "enabled": True,
            "dynamic_models": False,
            "model_filter": None,
            "aliases": dict(FREEBUFF_FREE_MODEL_ALIASES),
            "rates": dict(FREEBUFF_FREE_MODEL_RATES),
            "flavor": "freebuff",
            "key_url": None,
            "notes": "Freebuff's free gateway with short model aliases. The endpoint returned HTTP 404 in December 2026.",
        },
    }


# ---------------------------------------------------------------------------
# Normalization helpers
# ---------------------------------------------------------------------------


def _as_str_dict(value: Any) -> dict[str, str]:
    if not isinstance(value, dict):
        return {}
    return {str(k): str(v) for k, v in value.items() if str(k)}


def _default_env(provider_id: str) -> str:
    return "FH_" + re.sub(r"[^A-Z0-9]+", "_", provider_id.upper()) + "_API_KEY"


_ENV_PLACEHOLDER_RE = re.compile(r"\$\{([A-Za-z_][A-Za-z0-9_]*)\}")


def _expand_url_env(value: str) -> tuple[str, list[str]]:
    """Expand ${VAR} placeholders in a base URL and report missing variables."""
    missing: list[str] = []

    def repl(match: re.Match[str]) -> str:
        name = match.group(1)
        raw = os.environ.get(name, "").strip()
        if not raw:
            missing.append(name)
            return match.group(0)
        return raw.rstrip("/")

    expanded = _ENV_PLACEHOLDER_RE.sub(repl, value)
    expanded = re.sub(r"^(https?://)(https?://)", r"\2", expanded)
    return expanded, dedupe(missing)


def _source_for(p: dict[str, Any], models: list[str]) -> str:
    if p["builtin"] and models:
        return "builtin"
    if models:
        return "config"
    return "none"


def _build_provider(pid: str, base: dict[str, Any] | None, override: dict[str, Any]) -> dict[str, Any]:
    if base is not None:
        p = copy.deepcopy(base)
    else:
        p = {
            "label": pid,
            "base_url": "",
            "keyless": False,
            "api_key_env": [],
            "default_model": "",
            "models": [],
            "roles": [DEFAULT_ROLE],
            "enabled": True,
            "dynamic_models": None,
            "model_filter": None,
            "aliases": {},
            "rates": {},
            "flavor": "openai",
            "quota_path": None,
            "key_url": None,
            "session_header": None,
            "extra_headers": {},
            "chat_path": "/chat/completions",
            "models_path": "/models",
            "notes": "",
        }
    for key in ("label", "base_url", "default_model", "model_filter", "notes"):
        if key in override and override[key] is not None:
            p[key] = str(override[key])
    if "key_url" in override:
        raw_key_url = override.get("key_url")
        p["key_url"] = str(raw_key_url).strip() if raw_key_url is not None else ""
    else:
        p["key_url"] = str(p.get("key_url") or "").strip()
    p["key_url"] = str(p.get("key_url") or "").strip() or None
    if "session_header" in override:
        raw_header = override.get("session_header")
        p["session_header"] = str(raw_header).strip() if raw_header is not None else ""
    else:
        p["session_header"] = str(p.get("session_header") or "").strip()
    p["session_header"] = str(p.get("session_header") or "").strip() or None
    if "extra_headers" in override and isinstance(override.get("extra_headers"), dict):
        p["extra_headers"] = _as_str_dict(override["extra_headers"])
    else:
        p["extra_headers"] = _as_str_dict(p.get("extra_headers") or {})
    if "label" in override and not str(p.get("label") or "").strip():
        p["label"] = pid
    if "flavor" in override and override["flavor"] is not None:
        p["flavor"] = "freebuff" if str(override["flavor"]).strip().lower() == "freebuff" else "openai"
    if "keyless" in override:
        p["keyless"] = _common_as_bool(override["keyless"], bool(p.get("keyless")))
    if "enabled" in override:
        p["enabled"] = _common_as_bool(override["enabled"], True)
    if "models" in override and override["models"] is not None:
        custom_models = _as_str_list(override["models"])
        if override.get("models_replace") is True:
            p["models"] = custom_models
        else:
            base_models = [str(m).strip() for m in (p.get("models") or []) if str(m).strip()]
            p["models"] = dedupe(custom_models + base_models)
    if "roles" in override and override["roles"] is not None:
        roles = [r.lower() for r in _as_str_list(override["roles"])]
        p["roles"] = dedupe(roles) or [DEFAULT_ROLE]
    else:
        p["roles"] = dedupe([str(r).lower() for r in (p.get("roles") or []) if str(r)]) or [DEFAULT_ROLE]
    if "aliases" in override and override["aliases"] is not None:
        p["aliases"] = _as_str_dict(override["aliases"])
    else:
        p["aliases"] = _as_str_dict(p.get("aliases") or {})
    if "rates" in override and override["rates"] is not None:
        p["rates"] = _as_str_dict(override["rates"])
    else:
        p["rates"] = _as_str_dict(p.get("rates") or {})
    if "quota_path" in override:
        raw_quota = override.get("quota_path")
        quota_path = str(raw_quota).strip() if raw_quota is not None else ""
        if quota_path and not quota_path.startswith("/"):
            quota_path = "/" + quota_path
        p["quota_path"] = quota_path or None
    else:
        quota_path = str(p.get("quota_path") or "").strip()
        p["quota_path"] = quota_path or None
    if "api_key_env" in override and override["api_key_env"] is not None:
        envs = _as_str_list(override["api_key_env"])
    else:
        envs = list(p.get("api_key_env") or [])
    p["models"] = dedupe([str(m).strip() for m in (p.get("models") or []) if str(m).strip()])
    p["api_key_env"] = dedupe(envs + [_default_env(pid)])
    for path_key, path_default in (("chat_path", "/chat/completions"), ("models_path", "/models")):
        if path_key in override and override[path_key] is not None:
            path_value = str(override[path_key]).strip()
        else:
            path_value = str(p.get(path_key) or path_default).strip()
        if not path_value:
            path_value = path_default
        if not path_value.startswith("/"):
            path_value = "/" + path_value
        p[path_key] = path_value

    base_url = str(p.get("base_url") or "").strip().rstrip("/")
    base_url, missing_url_env = _expand_url_env(base_url)
    if not base_url.startswith(("http://", "https://")):
        raise ValueError("base_url must start with http:// or https://")
    p["base_url"] = base_url
    p["missing_url_env"] = missing_url_env

    if "dynamic_models" in override and override["dynamic_models"] is not None:
        p["dynamic_models"] = _common_as_bool(override["dynamic_models"], True)
    elif base is None:
        p["dynamic_models"] = not bool(p["models"])
    p["dynamic_models"] = bool(p.get("dynamic_models"))

    default_model = str(p.get("default_model") or "").strip()
    p["default_model"] = default_model or (p["models"][0] if p["models"] else "")
    filter_value = p.get("model_filter")
    p["model_filter"] = str(filter_value).strip() if filter_value else None
    p["notes"] = str(p.get("notes") or "")
    p["label"] = str(p.get("label") or pid)
    p["flavor"] = "freebuff" if str(p.get("flavor") or "") == "freebuff" else "openai"
    p["keyless"] = bool(p.get("keyless"))
    p["enabled"] = bool(p.get("enabled", True))
    p["builtin"] = base is not None
    p["id"] = pid
    return p


# ---------------------------------------------------------------------------
# HTTP helpers (sync; call from a worker thread)
# ---------------------------------------------------------------------------


def _extract_error_detail(raw: bytes) -> str:
    text = raw.decode("utf-8", "replace").strip()
    if not text:
        return ""
    try:
        payload = json.loads(text)
    except Exception:
        return " ".join(text.split())[:300]
    detail: Any = None
    if isinstance(payload, dict):
        err = payload.get("error")
        if isinstance(err, dict):
            detail = err.get("message") or err.get("code") or err.get("type")
        elif isinstance(err, str):
            detail = err
        elif isinstance(payload.get("message"), str):
            detail = payload["message"]
        elif isinstance(payload.get("detail"), str):
            detail = payload["detail"]
    if detail is None:
        detail = text
    return " ".join(str(detail).split())[:300]


def _retry_after_seconds(headers: Any) -> float | None:
    if headers is None:
        return None
    value = headers.get("Retry-After") if hasattr(headers, "get") else None
    if not value:
        return None
    text = str(value).strip()
    try:
        seconds = float(text)
        return max(0.0, seconds) if seconds == seconds else None
    except ValueError:
        pass
    try:
        parsed = parsedate_to_datetime(text)
        if parsed is not None:
            return max(0.0, parsed.timestamp() - time.time())
    except Exception:
        pass
    return None


_RATE_LIMIT_FIELDS = ("limit", "remaining", "reset")
_RATE_LIMIT_METRICS = ("requests", "tokens", "credits")
_RATE_LIMIT_WINDOWS = ("second", "minute", "hour", "day", "week", "month")


def _parse_reset_seconds(value: str) -> float | None:
    text = value.strip()
    if not text:
        return None
    try:
        seconds = float(text)
    except ValueError:
        pass
    else:
        if seconds != seconds or seconds in (float("inf"), float("-inf")):
            return None
        if seconds > 1_000_000_000:
            return max(0.0, seconds - time.time())
        return max(0.0, seconds)
    iso = re.fullmatch(
        r"P(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?",
        text,
        re.IGNORECASE,
    )
    if iso and any(part is not None for part in iso.groups()):
        days, hours, minutes, secs = (float(part or 0) for part in iso.groups())
        return days * 86400.0 + hours * 3600.0 + minutes * 60.0 + secs
    compact = re.sub(r"\s+", "", text)
    factors = {"ms": 0.001, "s": 1.0, "m": 60.0, "h": 3600.0, "d": 86400.0, "w": 604800.0}
    total = 0.0
    pos = 0
    for match in re.finditer(r"(\d+(?:\.\d+)?)(ms|[smhdw])", compact, re.IGNORECASE):
        if match.start() != pos:
            return None
        total += float(match.group(1)) * factors[match.group(2).lower()]
        pos = match.end()
    if compact and pos == len(compact):
        return total
    return None


def _rate_number(text: str) -> Any:
    stripped = text.strip()
    try:
        value = float(stripped)
    except ValueError:
        return stripped
    if value != value:
        return stripped
    return int(value) if value.is_integer() else value


def parse_rate_limit_headers(headers: Any) -> dict[str, Any] | None:
    """Normalize x-ratelimit-* / ratelimit-* response headers from a provider."""
    if headers is None:
        return None
    try:
        items = list(headers.items())
    except Exception:
        return None
    raw: dict[str, str] = {}
    groups: dict[str, dict[str, Any]] = {}
    retry_after_s: float | None = None
    for key, value in items:
        name = str(key).lower()
        text = str(value)
        if name == "retry-after":
            raw[name] = text
            parsed = _retry_after_seconds(headers)
            if parsed is not None:
                retry_after_s = parsed
            continue
        if name.startswith("x-ratelimit-"):
            rest = name[len("x-ratelimit-") :]
        elif name.startswith("ratelimit-"):
            rest = name[len("ratelimit-") :]
        else:
            continue
        raw[name] = text
        parts = [part for part in rest.split("-") if part]
        if not parts or parts[0] not in _RATE_LIMIT_FIELDS:
            continue
        field = parts[0]
        metric = next((part for part in parts[1:] if part in _RATE_LIMIT_METRICS), "general")
        window = next((part for part in parts[1:] if part in _RATE_LIMIT_WINDOWS), None)
        bucket_name = f"{metric}_{window}" if window else metric
        bucket = groups.setdefault(bucket_name, {})
        if field == "reset":
            bucket["reset"] = text
            seconds = _parse_reset_seconds(text)
            if seconds is not None:
                bucket["reset_seconds"] = seconds
        else:
            bucket[field] = _rate_number(text)
    if not raw:
        return None
    return {"headers": raw, "groups": groups, "retry_after_s": retry_after_s}


_LOOPBACK_HOSTS = {"127.0.0.1", "localhost", "::1"}


def _safe_provider_url(url: str, provider: str, model: str | None = None) -> None:
    parsed = urllib.parse.urlsplit(str(url or ""))
    scheme = parsed.scheme.lower()
    host = (parsed.hostname or "").lower()
    if not host or scheme not in ("https", "http") or (scheme == "http" and host not in _LOOPBACK_HOSTS):
        raise ModelCallError(
            f"Provider '{provider}' URL must use https:// (http:// is allowed only for loopback).",
            kind="config",
            provider=provider,
            model=model,
        )


class _SafeRedirectHandler(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):  # type: ignore[override]
        old = urllib.parse.urlsplit(req.full_url)
        new = urllib.parse.urlsplit(newurl)
        scheme = new.scheme.lower()
        host = (new.hostname or "").lower()
        if not host or scheme not in ("https", "http") or (scheme == "http" and host not in _LOOPBACK_HOSTS):
            raise urllib.error.URLError("redirect to an unsafe URL was blocked")
        new_req = super().redirect_request(req, fp, code, msg, headers, newurl)
        if new_req is not None and (new.hostname != old.hostname or new.port != old.port):
            for name in list(new_req.headers):
                if name.lower() in ("authorization", "x-api-key", "api-key", "cookie"):
                    del new_req.headers[name]
        return new_req


def _http_open(request: urllib.request.Request, timeout: float | None) -> Any:
    opener = urllib.request.build_opener(_SafeRedirectHandler())
    return opener.open(request, timeout=timeout)


def _http_json(
    method: str,
    url: str,
    headers: dict[str, str],
    body: dict[str, Any] | None,
    timeout: float | None,
    provider: str,
    model: str | None = None,
) -> tuple[int, Any, bytes]:
    if timeout is None or timeout != timeout or timeout <= 0:
        raise ModelCallError(
            f"Provider '{provider}' request needs a finite positive timeout.",
            kind="config",
            provider=provider,
            model=model,
        )
    try:
        _safe_provider_url(url, provider, model)
    except ModelCallError:
        raise
    data = json.dumps(body, ensure_ascii=False).encode("utf-8") if body is not None else None
    req_headers = {"Accept": "application/json", "User-Agent": USER_AGENT}
    req_headers.update(headers)
    if data is not None:
        req_headers["Content-Type"] = "application/json"
    request = urllib.request.Request(url, data=data, headers=req_headers, method=method)
    try:
        with _http_open(request, timeout=timeout) as response:
            raw = response.read()
            return int(response.status), response.headers, raw
    except urllib.error.HTTPError as exc:
        raw = b""
        try:
            raw = exc.read()
        except Exception:
            pass
        return int(exc.code), exc.headers, raw
    except (http.client.HTTPException, ValueError) as exc:
        raise ModelCallError(
            f"Provider '{provider}' returned an invalid HTTP response: {exc}",
            kind="network",
            provider=provider,
            model=model,
        ) from exc
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        reason = getattr(exc, "reason", exc)
        timed_out = isinstance(exc, (TimeoutError, socket.timeout)) or isinstance(
            reason, (TimeoutError, socket.timeout)
        )
        if not timed_out and "timed out" in str(reason).lower():
            timed_out = True
        if timed_out:
            message = (
                f"Provider '{provider}' timed out."
                if timeout is None
                else f"Provider '{provider}' timed out after {timeout:.1f}s."
            )
            raise ModelCallError(
                message,
                kind="timeout",
                provider=provider,
                model=model,
            ) from exc
        raise ModelCallError(
            f"Could not reach provider '{provider}': {reason}",
            kind="network",
            provider=provider,
            model=model,
        ) from exc


def _classify_http_error(
    provider: str,
    model: str | None,
    status: int,
    raw: bytes,
    headers: Any,
    *,
    keyless: bool = False,
) -> ModelCallError:
    detail = _extract_error_detail(raw)
    suffix = f": {detail}" if detail else ""
    retry_after = _retry_after_seconds(headers)
    rate_limit = parse_rate_limit_headers(headers)
    if status in (401, 403):
        hint = (
            "Check the provider's access policy or remove the stored key with: "
            f"fh auth remove --provider {provider}"
            if keyless
            else f"Check the key and store it again with: fh auth set --provider {provider}"
        )
        return ModelCallError(
            f"Provider '{provider}' rejected the credential (HTTP {status}){suffix}.",
            kind="auth",
            provider=provider,
            model=model,
            status=status,
            hint=hint,
            rate_limit=rate_limit,
        )
    if status == 402:
        return ModelCallError(
            f"Provider '{provider}' has no remaining quota (HTTP 402){suffix}.",
            kind="quota",
            provider=provider,
            model=model,
            status=status,
            hint="The account is out of quota or needs payment. Try another provider.",
            rate_limit=rate_limit,
        )
    if status == 404:
        hint = (
            f"Run 'fh models --provider {provider} --json' to list models."
            if model
            else f"Run 'fh providers test {provider} --json' to check the endpoint."
        )
        return ModelCallError(
            f"Provider '{provider}' returned HTTP 404"
            + (f" for model '{model}'" if model else "")
            + f"{suffix}.",
            kind="model_not_found" if model else "http",
            provider=provider,
            model=model,
            status=status,
            hint=hint,
            rate_limit=rate_limit,
        )
    if status == 429:
        wait_text = f" Retry after {int(retry_after)}s." if retry_after is not None else ""
        return ModelCallError(
            f"Provider '{provider}' rate limit reached (HTTP 429){suffix}.{wait_text}",
            kind="rate_limit",
            provider=provider,
            model=model,
            status=status,
            retry_after=retry_after,
            hint="Retry later, pass --provider to pick another provider, or let auto routing cool down this one.",
            rate_limit=rate_limit,
        )
    if status >= 500:
        return ModelCallError(
            f"Provider '{provider}' failed with HTTP {status}{suffix}.",
            kind="server",
            provider=provider,
            model=model,
            status=status,
            hint="Try again later or use another provider.",
            rate_limit=rate_limit,
        )
    return ModelCallError(
        f"Provider '{provider}' returned HTTP {status}{suffix}.",
        kind="http",
        provider=provider,
        model=model,
        status=status,
        hint="Check the provider configuration and model ID.",
        rate_limit=rate_limit,
    )


def _auth_headers(key: str | None) -> dict[str, str]:
    return {"Authorization": f"Bearer {key}"} if key else {}


def _provider_headers(p: dict[str, Any], api_key: str | None) -> dict[str, str]:
    headers = _auth_headers(api_key)
    extra = p.get("extra_headers")
    if isinstance(extra, dict):
        for key, value in extra.items():
            if str(key).strip():
                headers[str(key)] = str(value)
    return headers


def _conversation_session_id(messages: list[dict[str, str]]) -> str:
    """Return a stable per-conversation ID for providers that require a session header."""
    first_user = ""
    for message in messages:
        if isinstance(message, dict) and message.get("role") == "user":
            content = message.get("content")
            if isinstance(content, str):
                first_user = content
            else:
                with contextlib.suppress(Exception):
                    first_user = json.dumps(content, sort_keys=True, ensure_ascii=False)
            break
    if not first_user:
        return "freehive"
    return hashlib.sha256(first_user.encode("utf-8", "replace")).hexdigest()[:32]


def _as_limit_int(value: Any) -> int | None:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    number = int(value)
    return number if number > 0 else None


def _extract_model_limits(item: dict[str, Any]) -> dict[str, Any]:
    """Extract context/output limits and pricing metadata from a /models item."""
    sources: list[dict[str, Any]] = [item]
    for nested in ("top_provider", "limits", "limit", "architecture"):
        value = item.get(nested)
        if isinstance(value, dict):
            sources.append(value)
    limits: dict[str, Any] = {}
    for source in sources:
        if "context_length" not in limits:
            for key in ("context_length", "context_window", "max_context_length"):
                number = _as_limit_int(source.get(key))
                if number is not None:
                    limits["context_length"] = number
                    break
        if "max_output_tokens" not in limits:
            for key in ("max_completion_tokens", "max_output_tokens", "max_tokens"):
                number = _as_limit_int(source.get(key))
                if number is not None:
                    limits["max_output_tokens"] = number
                    break
    pricing = item.get("pricing")
    if isinstance(pricing, dict) and pricing:
        limits["pricing"] = {
            str(k): v
            for k, v in pricing.items()
            if v is None or isinstance(v, (str, int, float, bool))
        }
    return limits


def _fetch_model_catalog_response(
    p: dict[str, Any], api_key: str | None, timeout: float = 6.0
) -> tuple[list[dict[str, Any]], Any]:
    """GET <base_url><models_path> and return [{id, limits}] plus the response headers."""
    pid = p["id"]
    models_path = str(p.get("models_path") or "/models")
    if not models_path.startswith("/"):
        models_path = "/" + models_path
    url = f"{str(p['base_url']).rstrip('/')}{models_path}"
    status, headers, raw = _http_json("GET", url, _provider_headers(p, api_key), None, timeout, pid)
    if status >= 400:
        raise _classify_http_error(pid, None, status, raw, headers, keyless=p["keyless"])
    try:
        payload = json.loads(raw.decode("utf-8", "replace"))
    except Exception as exc:
        raise ModelCallError(
            f"Provider '{pid}' returned invalid JSON for its model list.",
            kind="bad_response",
            provider=pid,
        ) from exc
    if isinstance(payload, dict) and isinstance(payload.get("data"), list):
        data = payload["data"]
    elif isinstance(payload, list):
        data = payload
    else:
        data = None
    if not isinstance(data, list):
        raise ModelCallError(
            f"Provider '{pid}' returned no model list.",
            kind="bad_response",
            provider=pid,
        )
    suffix = p.get("model_filter")
    catalog: list[dict[str, Any]] = []
    seen: dict[str, dict[str, Any]] = {}
    for item in data:
        raw_id = None
        if isinstance(item, dict):
            raw_id = item.get("id") if isinstance(item.get("id"), str) else item.get("name")
        if isinstance(raw_id, str) and raw_id.strip():
            model_id = raw_id.strip()
            limits = _extract_model_limits(item)
        elif isinstance(item, str) and item.strip():
            model_id = item.strip()
            limits = {}
        else:
            continue
        if suffix and not model_id.endswith(str(suffix)):
            continue
        if model_id in seen:
            if limits and not seen[model_id]["limits"]:
                seen[model_id]["limits"] = limits
            continue
        entry = {"id": model_id, "limits": limits}
        seen[model_id] = entry
        catalog.append(entry)
    return catalog, headers


def fetch_model_catalog(p: dict[str, Any], api_key: str | None, timeout: float = 6.0) -> list[dict[str, Any]]:
    catalog, _headers = _fetch_model_catalog_response(p, api_key, timeout)
    return catalog


def chat_completion(
    target: dict[str, Any], messages: list[dict[str, str]], timeout: float | None = 120.0
) -> dict[str, Any]:
    """POST <base_url><chat_path> and return the assistant text and usage."""
    pid = str(target["provider"])
    model = str(target["model"])
    chat_path = str(target.get("chat_path") or "/chat/completions")
    if not chat_path.startswith("/"):
        chat_path = "/" + chat_path
    url = f"{str(target['base_url']).rstrip('/')}{chat_path}"
    body = {"model": model, "messages": messages, "stream": False}
    request_headers = _provider_headers(target, target.get("api_key") or None)
    session_header = str(target.get("session_header") or "").strip()
    if session_header:
        request_headers[session_header] = _conversation_session_id(messages)
    status, headers, raw = _http_json(
        "POST",
        url,
        request_headers,
        body,
        timeout,
        pid,
        model=model,
    )
    if status >= 400:
        raise _classify_http_error(
            pid, model, status, raw, headers, keyless=bool(target.get("keyless"))
        )
    rate_limit = parse_rate_limit_headers(headers)
    try:
        payload = json.loads(raw.decode("utf-8", "replace"))
    except Exception as exc:
        raise ModelCallError(
            f"Provider '{pid}' returned invalid JSON for model '{model}'.",
            kind="bad_response",
            provider=pid,
            model=model,
            rate_limit=rate_limit,
        ) from exc
    if isinstance(payload, dict) and payload.get("error"):
        err = payload["error"]
        detail = err.get("message") if isinstance(err, dict) else str(err)
        raise ModelCallError(
            f"Provider '{pid}' error: {str(detail)[:300]}",
            kind="provider_error",
            provider=pid,
            model=model,
            rate_limit=rate_limit,
        )
    choice = payload.get("choices", [None])[0] if isinstance(payload, dict) and isinstance(payload.get("choices"), list) and payload.get("choices") else None
    if not isinstance(choice, dict):
        raise ModelCallError(
            f"Provider '{pid}' returned no choices for model '{model}'.",
            kind="bad_response",
            provider=pid,
            model=model,
            rate_limit=rate_limit,
        )
    raw_message = choice.get("message")
    message: dict[str, Any] = raw_message if isinstance(raw_message, dict) else {}
    content = message.get("content")
    if isinstance(content, list):
        parts = []
        for part in content:
            if isinstance(part, str):
                parts.append(part)
            elif isinstance(part, dict) and isinstance(part.get("text"), str):
                parts.append(part["text"])
        text = "".join(parts)
    elif isinstance(content, str):
        text = content
    else:
        text = str(choice.get("text") or "")
    if not text.strip():
        raise ModelCallError(
            f"Provider '{pid}' returned an empty response for model '{model}'.",
            kind="bad_response",
            provider=pid,
            model=model,
            rate_limit=rate_limit,
        )
    usage_raw = payload.get("usage") if isinstance(payload.get("usage"), dict) else {}
    usage: dict[str, int] = {}
    for key in ("prompt_tokens", "completion_tokens", "total_tokens"):
        value = usage_raw.get(key)
        if isinstance(value, (int, float)) and not isinstance(value, bool):
            usage[key] = int(value)
    return {
        "content": text,
        "finish_reason": choice.get("finish_reason"),
        "usage": usage or None,
        "rate_limit": rate_limit,
    }


# ---------------------------------------------------------------------------
# Registry
# ---------------------------------------------------------------------------


class ProviderRegistry:
    """Resolved provider configuration plus credentials and model discovery."""

    def __init__(self, cfg: dict[str, Any]) -> None:
        self.cfg = cfg
        self.warnings: list[str] = []
        builtins = _builtin_providers()
        raw_cfg_value = cfg.get("providers")
        raw_cfg: dict[str, Any] = raw_cfg_value if isinstance(raw_cfg_value, dict) else {}
        normalized_raw: dict[str, dict[str, Any]] = {}
        for key, value in raw_cfg.items():
            lower = str(key).strip().lower()
            if not PROVIDER_ID_RE.match(lower):
                self.warnings.append(f"ignored provider '{key}': invalid provider id")
                continue
            if isinstance(value, dict):
                normalized_raw[lower] = value
            elif value is not None:
                self.warnings.append(f"ignored provider '{key}': config must be an object")

        providers: dict[str, dict[str, Any]] = {}
        for pid, base in builtins.items():
            override = normalized_raw.get(pid, {})
            try:
                providers[pid] = _build_provider(pid, base, override)
            except ValueError as exc:
                self.warnings.append(f"ignored provider '{pid}': {exc}")
        for pid, override in normalized_raw.items():
            if pid in builtins:
                continue
            try:
                providers[pid] = _build_provider(pid, None, override)
            except ValueError as exc:
                self.warnings.append(f"ignored provider '{pid}': {exc}")
        self.providers = providers
        self._model_cache: dict[str, dict[str, Any]] = {}
        self._quota_cache: dict[str, dict[str, Any]] = {}
        self.refresh_order()

    def refresh_order(self) -> None:
        """Recompute provider order from the current config and providers."""
        order: list[str] = []
        for pid in self.cfg.get("provider_order") or []:
            value = str(pid).strip().lower()
            if value in self.providers:
                order.append(value)
        order.extend([pid for pid in BUILTIN_ORDER if pid in self.providers])
        order.extend(self.providers.keys())
        self.order = dedupe(order)

    # -- basics ------------------------------------------------------------

    def ordered_ids(self) -> list[str]:
        return list(self.order)

    def get(self, provider_id: str) -> dict[str, Any] | None:
        return self.providers.get(str(provider_id).strip().lower())

    @staticmethod
    def account_id(provider_id: str, name: str = keychain.DEFAULT_ACCOUNT) -> str:
        return f"{provider_id}::{name or keychain.DEFAULT_ACCOUNT}"

    def credentials(self, provider_id: str) -> list[dict[str, Any]]:
        """Return all resolved credentials for a provider in account order.

        Stored named keys come first (default account first). Environment
        variables are used as a fallback when no stored key exists.
        """
        p = self.providers[provider_id]
        creds: list[dict[str, Any]] = []
        seen: set[str] = set()
        source = keychain.stored_source()
        try:
            stored = keychain.list_stored_keys(provider_id)
        except keychain.KeychainError:
            stored = []
        for name, key in stored:
            if not key or key in seen:
                continue
            seen.add(key)
            creds.append(
                {
                    "key": key,
                    "source": source,
                    "env_var": None,
                    "name": name,
                    "id": self.account_id(provider_id, name),
                }
            )
        if not creds:
            env_key, env_var = keychain.env_key(p["api_key_env"])
            if env_key:
                creds.append(
                    {
                        "key": env_key,
                        "source": "environment",
                        "env_var": env_var,
                        "name": keychain.DEFAULT_ACCOUNT,
                        "id": self.account_id(provider_id, keychain.DEFAULT_ACCOUNT),
                    }
                )
        return creds

    def credential(self, provider_id: str) -> dict[str, Any]:
        creds = self.credentials(provider_id)
        if creds:
            return creds[0]
        return {"key": None, "source": None, "env_var": None, "name": None, "id": None}

    def _effective_accounts(self, provider_id: str, p: dict[str, Any]) -> list[dict[str, Any]]:
        creds = self.credentials(provider_id)
        if creds:
            return creds
        if p.get("keyless"):
            return [
                {
                    "key": "",
                    "source": None,
                    "env_var": None,
                    "name": keychain.DEFAULT_ACCOUNT,
                    "id": self.account_id(provider_id, keychain.DEFAULT_ACCOUNT),
                }
            ]
        return []

    @staticmethod
    def auth_hint(provider_id: str, p: dict[str, Any]) -> str:
        envs = p.get("api_key_env") or []
        env_hint = f"set {envs[0]}" if envs else "set the provider's API key environment variable"
        hint = f"Run 'fh auth set --provider {provider_id}' or {env_hint}."
        missing = list(p.get("missing_url_env") or [])
        if missing:
            hint += " Also set " + ", ".join(missing) + f" or set providers.{provider_id}.base_url in the config."
        return hint

    def _status_for(self, provider_id: str, p: dict[str, Any], cred: dict[str, Any], health: dict[str, Any] | None) -> tuple[str, str | None]:
        if not p["enabled"]:
            return "disabled", f"Set providers.{provider_id}.enabled to true in the FreeHive config."
        if not p["keyless"] and not cred["key"]:
            return "needs_key", self.auth_hint(provider_id, p)
        missing = list(p.get("missing_url_env") or [])
        if missing:
            return "needs_config", (
                f"Set {', '.join(missing)} (or providers.{provider_id}.base_url in the config) and restart the service."
            )
        if health and float(health.get("cooldown_until") or 0.0) > time.time():
            until = iso_time(float(health["cooldown_until"]))
            return "cooldown", f"Cooling down until {until}. Clear it with: fh providers reset {provider_id}"
        if not p["default_model"] and not p["models"] and not p["dynamic_models"]:
            return "no_model", f"Pass --model <id> or run 'fh models --provider {provider_id} --json'."
        return "ready", None

    def provider_view(
        self,
        provider_id: str,
        health: dict[str, Any] | None = None,
        account_health: dict[str, dict[str, Any]] | None = None,
    ) -> dict[str, Any]:
        p = self.providers[provider_id]
        creds = self.credentials(provider_id)
        cred = creds[0] if creds else {"key": None, "source": None, "env_var": None, "name": None, "id": None}
        effective = creds or self._effective_accounts(provider_id, p)
        account_health = account_health or {}
        now = time.time()
        accounts_view: list[dict[str, Any]] = []
        cooling_until: list[float] = []
        for c in creds:
            ah = account_health.get(c["id"]) or {}
            cd = float(ah.get("cooldown_until") or 0.0)
            if cd > now:
                cooling_until.append(cd)
            accounts_view.append(
                {
                    "name": c["name"],
                    "source": c["source"],
                    "env_var": c["env_var"],
                    "cooldown_until": iso_time(cd) if cd > now else None,
                    "last_error": ah.get("last_error"),
                    "last_error_type": ah.get("last_error_type"),
                    "last_error_at": iso_time(ah.get("last_error_at")),
                    "last_success_at": iso_time(ah.get("last_success_at")),
                }
            )
        if not creds and effective:
            ah = account_health.get(effective[0]["id"]) or {}
            cd = float(ah.get("cooldown_until") or 0.0)
            if cd > now:
                cooling_until.append(cd)
        effective_health = dict(health or {})
        provider_cooldown = float(effective_health.get("cooldown_until") or 0.0)
        if effective and cooling_until and len(cooling_until) >= len(effective):
            max_cd = max(cooling_until)
            if max_cd > provider_cooldown or provider_cooldown <= now:
                effective_health["cooldown_until"] = max_cd
                if not effective_health.get("last_error"):
                    for c in effective:
                        ah = account_health.get(c["id"]) or {}
                        if ah.get("last_error"):
                            effective_health["last_error"] = ah.get("last_error")
                            effective_health["last_error_type"] = ah.get("last_error_type")
                            effective_health["last_error_at"] = ah.get("last_error_at")
                            break
        elif provider_cooldown and provider_cooldown <= now:
            effective_health["cooldown_until"] = 0.0
        status, hint = self._status_for(provider_id, p, cred, effective_health)
        view: dict[str, Any] = {
            "id": provider_id,
            "label": p["label"],
            "base_url": p["base_url"],
            "missing_url_env": list(p.get("missing_url_env") or []),
            "builtin": p["builtin"],
            "enabled": p["enabled"],
            "keyless": p["keyless"],
            "configured": bool(p["keyless"] or cred["key"]),
            "credential_source": cred["source"],
            "credential_env_var": cred["env_var"],
            "env_vars": list(p["api_key_env"]),
            "key_count": len(creds),
            "accounts": accounts_view,
            "status": status,
            "ready": status == "ready",
            "hint": hint,
            "roles": list(p["roles"]),
            "default_model": p["default_model"] or None,
            "models": list(p["models"]),
            "chat_path": p.get("chat_path") or "/chat/completions",
            "models_path": p.get("models_path") or "/models",
            "dynamic_models": p["dynamic_models"],
            "model_filter": p["model_filter"],
            "aliases": dict(p["aliases"]),
            "rates": dict(p["rates"]),
            "quota_path": p.get("quota_path"),
            "key_url": p.get("key_url"),
            "notes": p["notes"],
        }
        health = effective_health
        cooldown_until = float(health.get("cooldown_until") or 0.0)
        view.update(
            {
                "cooldown_until": iso_time(cooldown_until) if cooldown_until > now else None,
                "cooldown_epoch": cooldown_until if cooldown_until > now else None,
                "consecutive_failures": int(health.get("consecutive_failures") or 0),
                "last_error": health.get("last_error"),
                "last_error_type": health.get("last_error_type"),
                "last_error_at": iso_time(health.get("last_error_at")),
                "last_success_at": iso_time(health.get("last_success_at")),
                "last_model": health.get("last_model"),
            }
        )
        return view

    def all_views(
        self,
        health_map: dict[str, dict[str, Any]] | None = None,
        account_health: dict[str, dict[str, Any]] | None = None,
    ) -> list[dict[str, Any]]:
        health_map = health_map or {}
        account_health = account_health or {}
        return [
            self.provider_view(pid, health_map.get(pid), account_health)
            for pid in self.order
        ]

    # -- model discovery ---------------------------------------------------

    def _cached_or_fetch(
        self,
        provider_id: str,
        *,
        refresh: bool = False,
        timeout: float = 6.0,
    ) -> dict[str, Any]:
        p = self.providers[provider_id]
        static = list(p["models"])
        if not p["dynamic_models"]:
            return {"models": static, "source": _source_for(p, static), "warning": None, "ok": True, "details": {}}
        if not p["enabled"]:
            return {
                "models": static,
                "source": _source_for(p, static),
                "warning": "Provider is disabled.",
                "ok": False,
                "details": {},
            }
        missing = list(p.get("missing_url_env") or [])
        if missing:
            return {
                "models": static,
                "source": _source_for(p, static),
                "warning": f"Provider '{provider_id}' needs {', '.join(missing)}.",
                "ok": False,
                "details": {},
            }
        cred = self.credential(provider_id)
        if not p["keyless"] and not cred["key"]:
            return {
                "models": static,
                "source": _source_for(p, static),
                "warning": f"Provider '{provider_id}' needs an API key. {self.auth_hint(provider_id, p)}",
                "ok": False,
                "details": {},
            }
        now = time.time()
        cached = self._model_cache.get(provider_id)
        if not refresh and cached:
            ttl = MODEL_CACHE_SECONDS if cached.get("ok") else MODEL_ERROR_CACHE_SECONDS
            if now - float(cached.get("ts") or 0.0) < ttl:
                return dict(cached)
        try:
            catalog = fetch_model_catalog(p, cred["key"], timeout=timeout)
            live = [entry["id"] for entry in catalog]
            details = {entry["id"]: entry["limits"] for entry in catalog if entry.get("limits")}
            models = dedupe(static + live)
            warning = None
            if not live:
                warning = f"Provider '{provider_id}' returned no matching models."
            result = {
                "models": models,
                "details": details,
                "source": "live" if live else _source_for(p, static),
                "warning": warning,
                "ok": True,
                "ts": now,
            }
        except ModelCallError as exc:
            result = {
                "models": static,
                "details": {},
                "source": _source_for(p, static),
                "warning": exc.message + (f" {exc.hint}" if exc.hint else ""),
                "ok": False,
                "ts": now,
            }
        self._model_cache[provider_id] = dict(result)
        return result

    def _resolve_model_for(
        self,
        provider_id: str,
        p: dict[str, Any],
        cred: dict[str, Any],
        *,
        refresh: bool = False,
        timeout: float = 6.0,
    ) -> str:
        if p["default_model"]:
            return p["aliases"].get(p["default_model"], p["default_model"])
        if p["models"]:
            return p["aliases"].get(p["models"][0], p["models"][0])
        if p["dynamic_models"]:
            res = self._cached_or_fetch(provider_id, refresh=refresh, timeout=timeout)
            if res["models"]:
                return res["models"][0]
            detail = f" {res['warning']}" if res.get("warning") else ""
            raise ProviderError(
                f"Provider '{provider_id}' has no available model.{detail}",
                kind="no_model",
                exit_code=EXIT_USAGE,
                hint=f"Pass --model <id>, or run 'fh models --provider {provider_id} --json'.",
            )
        raise ProviderError(
            f"Provider '{provider_id}' has no model set.",
            kind="no_model",
            exit_code=EXIT_USAGE,
            hint=f"Pass --model <id> or run 'fh models --provider {provider_id} --json'.",
        )

    def _make_target(self, p: dict[str, Any], cred: dict[str, Any], model: str) -> dict[str, Any]:
        account = str(cred.get("name") or keychain.DEFAULT_ACCOUNT)
        return {
            "provider": p["id"],
            "label": p["label"],
            "base_url": p["base_url"],
            "api_key": cred.get("key") or "",
            "account": account,
            "account_id": cred.get("id") or self.account_id(p["id"], account),
            "model": model,
            "roles": list(p["roles"]),
            "keyless": bool(p["keyless"]),
            "flavor": p["flavor"],
            "chat_path": p.get("chat_path") or "/chat/completions",
            "session_header": p.get("session_header"),
            "extra_headers": dict(p.get("extra_headers") or {}),
        }

    # -- routing -----------------------------------------------------------

    def _resolve_explicit(self, provider_id: str, model: str | None, timeout: float) -> list[dict[str, Any]]:
        p = self.get(provider_id)
        if p is None:
            raise ProviderError(
                f"Unknown provider '{provider_id}'.",
                kind="unknown_provider",
                exit_code=EXIT_USAGE,
                hint="Available providers: " + ", ".join(self.order) + ". Run 'fh providers list --json'.",
                data={"available": self.order},
            )
        if not p["enabled"]:
            raise ProviderError(
                f"Provider '{provider_id}' is disabled.",
                kind="provider_disabled",
                hint=f"Set providers.{provider_id}.enabled to true in the FreeHive config and restart the service.",
            )
        creds = self.credentials(provider_id)
        if not creds and not p["keyless"]:
            raise ProviderError(
                f"Provider '{provider_id}' needs an API key.",
                kind="needs_key",
                hint=self.auth_hint(provider_id, p),
                data={"provider": provider_id, "env_vars": list(p["api_key_env"])},
            )
        missing = list(p.get("missing_url_env") or [])
        if missing:
            raise ProviderError(
                f"Provider '{provider_id}' needs environment variable(s): {', '.join(missing)}.",
                kind="needs_config",
                hint=f"Set {', '.join(missing)} or providers.{provider_id}.base_url in the config and restart the service.",
                data={"provider": provider_id, "missing_url_env": missing},
            )
        effective = creds or self._effective_accounts(provider_id, p)
        if model:
            resolved = p["aliases"].get(model, model)
        else:
            resolved = self._resolve_model_for(provider_id, p, creds[0] if creds else {}, timeout=timeout)
        return [self._make_target(p, cred, resolved) for cred in effective]

    def resolve(
        self,
        provider: str | None = None,
        model: str | None = None,
        role: str | None = None,
        *,
        is_cooling: Callable[[str], bool] | None = None,
        timeout: float = 6.0,
    ) -> list[dict[str, Any]]:
        """Return ordered routing targets for one provider or the auto pool.

        Each target contains the provider's credentials. Never send a target
        object to a client without stripping ``api_key``.
        """
        requested_provider = str(provider or self.cfg.get("default_provider") or DEFAULT_PROVIDER).strip().lower()
        requested_provider = requested_provider or DEFAULT_PROVIDER
        requested_model = str(model).strip() if model is not None and str(model).strip() else None
        requested_role = str(role).strip().lower() if role else None

        if requested_provider != "auto":
            return self._resolve_explicit(requested_provider, requested_model, timeout)

        targets: list[dict[str, Any]] = []
        reasons: list[str] = []
        for pid in self.order:
            p = self.providers[pid]
            if not p["enabled"]:
                reasons.append(f"{pid}: disabled")
                continue
            creds = self.credentials(pid)
            if not creds and not p["keyless"]:
                env_hint = p["api_key_env"][0] if p["api_key_env"] else "an API key"
                reasons.append(f"{pid}: needs API key ({env_hint})")
                continue
            missing = list(p.get("missing_url_env") or [])
            if missing:
                reasons.append(f"{pid}: needs {', '.join(missing)}")
                continue
            if is_cooling is not None and is_cooling(pid):
                reasons.append(f"{pid}: cooling down")
                continue
            effective = creds or self._effective_accounts(pid, p)
            available = [
                cred
                for cred in effective
                if not (is_cooling is not None and is_cooling(cred["id"]))
            ]
            if not available:
                reasons.append(f"{pid}: cooling down")
                continue
            if requested_model:
                resolved = p["aliases"].get(requested_model, requested_model)
                known = list(p["models"])
                if resolved not in known and p["dynamic_models"]:
                    mres = self._cached_or_fetch(pid, timeout=timeout)
                    known = dedupe(known + list(mres["models"]))
                if resolved not in known:
                    reasons.append(f"{pid}: does not list model '{resolved}'")
                    continue
                for cred in available:
                    targets.append(self._make_target(p, cred, resolved))
            else:
                try:
                    resolved_model = self._resolve_model_for(
                        pid, p, creds[0] if creds else {}, timeout=timeout
                    )
                except ProviderError as exc:
                    reasons.append(f"{pid}: {exc.message}")
                    continue
                for cred in available:
                    targets.append(self._make_target(p, cred, resolved_model))

        if requested_role:
            targets.sort(
                key=lambda t: 0 if requested_role in self.providers[t["provider"]]["roles"] else 1
            )
        if not targets:
            if requested_model:
                raise ProviderError(
                    f"No ready free provider lists model '{requested_model}'.",
                    kind="model_not_found",
                    exit_code=EXIT_USAGE,
                    hint=(
                        "Run 'fh models --json' to see provider/model pairs, or pass "
                        "--provider <id> --model <id> to send a model ID directly."
                    ),
                    data={"reasons": reasons, "model": requested_model},
                )
            raise ProviderError(
                "No free provider is ready for this request.",
                kind="no_provider",
                exit_code=EXIT_ERROR,
                hint=(
                    "Run 'fh providers list --json' to see provider status. "
                    "Add a key with 'fh auth set --provider <id>' or add a custom provider to the FreeHive config."
                ),
                data={"reasons": reasons},
            )
        return targets

    # -- models listing / probing -----------------------------------------

    def list_models(
        self,
        provider: str | None = None,
        *,
        refresh: bool = False,
        timeout: float = 6.0,
    ) -> dict[str, Any]:
        requested = str(provider).strip().lower() if provider else None
        if requested and requested not in self.providers:
            raise ProviderError(
                f"Unknown provider '{requested}'.",
                kind="unknown_provider",
                exit_code=EXIT_USAGE,
                hint="Available providers: " + ", ".join(self.order) + ".",
                data={"available": self.order},
            )
        ids = [requested] if requested else [pid for pid in self.order if self.providers[pid]["enabled"]]
        entries: list[dict[str, Any]] = []
        provider_views: list[dict[str, Any]] = []
        for pid in ids:
            p = self.providers[pid]
            creds = self.credentials(pid)
            cred = creds[0] if creds else {"key": None, "source": None, "env_var": None, "name": None, "id": None}
            configured = bool(p["keyless"] or cred["key"])
            details: dict[str, Any] = {}
            if p["dynamic_models"] and p["enabled"]:
                mres = self._cached_or_fetch(pid, refresh=refresh, timeout=timeout)
                models = list(mres["models"])
                details = dict(mres.get("details") or {})
                source = mres["source"]
                warning = mres.get("warning")
            else:
                models = list(p["models"])
                source = _source_for(p, models)
                warning = None
                if not p["enabled"]:
                    warning = "Provider is disabled."
                elif not configured:
                    warning = f"Provider '{pid}' needs an API key. {self.auth_hint(pid, p)}"
                elif p.get("missing_url_env"):
                    warning = f"Provider '{pid}' needs {', '.join(p['missing_url_env'])}."
            status, hint = self._status_for(pid, p, cred, None)
            if warning and not hint:
                hint = warning
            available = bool(configured and p["enabled"] and not p.get("missing_url_env"))
            provider_views.append(
                {
                    "id": pid,
                    "label": p["label"],
                    "base_url": p["base_url"],
                    "missing_url_env": list(p.get("missing_url_env") or []),
                    "builtin": p["builtin"],
                    "enabled": p["enabled"],
                    "keyless": p["keyless"],
                    "configured": configured,
                    "credential_source": cred["source"],
                    "key_count": len(creds),
                    "accounts": [
                        {"name": c["name"], "source": c["source"], "env_var": c["env_var"]}
                        for c in creds
                    ],
                    "status": status,
                    "hint": hint,
                    "roles": list(p["roles"]),
                    "default_model": p["default_model"] or None,
                    "models": models,
                    "chat_path": p.get("chat_path") or "/chat/completions",
                    "models_path": p.get("models_path") or "/models",
                    "aliases": dict(p["aliases"]),
                    "rates": dict(p["rates"]),
                    "quota_path": p.get("quota_path"),
                    "key_url": p.get("key_url"),
                    "source": source,
                    "warning": warning,
                    "notes": p["notes"],
                }
            )
            for model_id in models:
                entry: dict[str, Any] = {
                    "provider": pid,
                    "id": model_id,
                    "default": bool(p["default_model"] and model_id == p["default_model"]),
                    "roles": list(p["roles"]),
                    "source": source,
                    "available": available,
                    "limits": dict(details.get(model_id) or {}),
                }
                if model_id in p["rates"]:
                    entry["rate"] = p["rates"][model_id]
                entries.append(entry)
        return {
            "default_provider": self.cfg.get("default_provider") or DEFAULT_PROVIDER,
            "models": entries,
            "providers": provider_views,
            "warnings": list(self.warnings),
        }

    def probe(self, provider_id: str, timeout: float = 8.0, *, mode: str = "health") -> dict[str, Any]:
        mode = str(mode).strip().lower()
        if mode not in ("health", "full"):
            raise ProviderError(
                f"Unknown provider test mode '{mode}'.",
                kind="invalid_params",
                exit_code=EXIT_USAGE,
                hint="Use 'health' (GET /models only) or 'full' (also send a test prompt).",
            )
        pid = str(provider_id).strip().lower()
        p = self.get(pid)
        if p is None:
            raise ProviderError(
                f"Unknown provider '{pid}'.",
                kind="unknown_provider",
                exit_code=EXIT_USAGE,
                hint="Available providers: " + ", ".join(self.order) + ".",
                data={"available": self.order},
            )
        if not p["enabled"]:
            return {
                "provider": pid,
                "ok": False,
                "status": "disabled",
                "mode": mode,
                "error": f"Provider '{pid}' is disabled.",
                "hint": f"Set providers.{pid}.enabled to true in the FreeHive config.",
                "latency_ms": None,
                "models": [],
            }
        creds = self.credentials(pid)
        if not creds and not p["keyless"]:
            return {
                "provider": pid,
                "ok": False,
                "status": "needs_key",
                "mode": mode,
                "error": f"Provider '{pid}' needs an API key.",
                "hint": self.auth_hint(pid, p),
                "latency_ms": None,
                "models": [],
                "accounts": [],
            }
        missing = list(p.get("missing_url_env") or [])
        if missing:
            return {
                "provider": pid,
                "ok": False,
                "status": "needs_config",
                "mode": mode,
                "error": f"Provider '{pid}' needs environment variable(s): {', '.join(missing)}.",
                "hint": f"Set {', '.join(missing)} or providers.{pid}.base_url in the config and restart the service.",
                "latency_ms": None,
                "models": [],
                "accounts": [],
            }
        effective = creds or self._effective_accounts(pid, p)
        account_results: list[dict[str, Any]] = []
        for cred in effective:
            account_name = str(cred.get("name") or keychain.DEFAULT_ACCOUNT)
            started = time.time()
            models: list[str] = []
            tested_model: str | None = None
            try:
                catalog, headers = _fetch_model_catalog_response(p, cred["key"], timeout=timeout)
                if not p["dynamic_models"]:
                    models = list(p["models"])
                else:
                    models = [entry["id"] for entry in catalog]
                rate_limit = parse_rate_limit_headers(headers)
                if mode == "full":
                    candidates = [
                        (model_id, p["aliases"].get(model_id, model_id))
                        for model_id in models
                    ]
                    if not candidates:
                        raise ModelCallError(
                            f"Provider '{pid}' has no model to test with a prompt.",
                            kind="no_model",
                            provider=pid,
                            hint=(
                                f"Add a model to providers.{pid}.models in the config or "
                                f"run 'fh models --provider {pid} --json'."
                            ),
                        )
                    default_model = p["default_model"]
                    selected = next(
                        (item for item in candidates if item[0] == default_model),
                        candidates[0],
                    )
                    tested_model = selected[1]
                    chat_result = chat_completion(
                        self._make_target(p, cred, tested_model),
                        [{"role": "user", "content": "Reply with OK."}],
                        timeout,
                    )
                    if chat_result.get("rate_limit"):
                        rate_limit = chat_result["rate_limit"]
                latency_ms = int(max(0.0, time.time() - started) * 1000)
                account_result: dict[str, Any] = {
                    "name": account_name,
                    "ok": True,
                    "status": "ok",
                    "models": models,
                    "model_count": len(models),
                    "latency_ms": latency_ms,
                    "http_status": 200,
                }
                if tested_model:
                    account_result["tested_model"] = tested_model
                if rate_limit:
                    account_result["rate_limit"] = rate_limit
            except ModelCallError as exc:
                latency_ms = int(max(0.0, time.time() - started) * 1000)
                account_result = {
                    "name": account_name,
                    "ok": False,
                    "status": "error",
                    "error": exc.message,
                    "error_type": exc.kind,
                    "latency_ms": latency_ms,
                    "models": models,
                    "model_count": len(models),
                }
                if tested_model:
                    account_result["tested_model"] = tested_model
                if exc.status is not None:
                    account_result["http_status"] = exc.status
                if exc.hint:
                    account_result["hint"] = exc.hint
                if exc.rate_limit:
                    account_result["rate_limit"] = exc.rate_limit
                if exc.retry_after is not None:
                    account_result["retry_after"] = exc.retry_after
            account_results.append(account_result)
        first_ok = next((item for item in account_results if item.get("ok")), None)
        primary = first_ok or (account_results[0] if account_results else {})
        ok = first_ok is not None
        result: dict[str, Any] = {
            "provider": pid,
            "ok": ok,
            "status": "ok" if ok else "error",
            "mode": mode,
            "models": list(primary.get("models") or []),
            "model_count": len(primary.get("models") or []),
            "latency_ms": primary.get("latency_ms"),
            "http_status": primary.get("http_status"),
            "accounts": account_results,
        }
        if not ok:
            if primary.get("error"):
                result["error"] = primary["error"]
            if primary.get("error_type"):
                result["error_type"] = primary["error_type"]
            if primary.get("hint"):
                result["hint"] = primary["hint"]
        if primary.get("rate_limit"):
            result["rate_limit"] = primary["rate_limit"]
        if primary.get("tested_model"):
            result["tested_model"] = primary["tested_model"]
        if primary.get("retry_after") is not None:
            result["retry_after"] = primary["retry_after"]
        if ok and any(not item.get("ok") for item in account_results):
            result["partial"] = True
        return result

    # -- quotas / rate-limit state ----------------------------------------

    def fetch_quota(
        self,
        provider_id: str,
        *,
        refresh: bool = False,
        timeout: float = 6.0,
    ) -> dict[str, Any] | None:
        """Query the provider's quota endpoint (if configured) and cache briefly."""
        p = self.providers.get(provider_id)
        if p is None or not p.get("quota_path"):
            return None
        now = time.time()
        cached = self._quota_cache.get(provider_id)
        if not refresh and cached and now - float(cached.get("_ts") or 0.0) < MODEL_CACHE_SECONDS:
            return {k: copy.deepcopy(v) for k, v in cached.items() if not k.startswith("_")}
        result = self._fetch_quota_live(provider_id, p, timeout)
        result["_ts"] = now
        self._quota_cache[provider_id] = result
        return {k: copy.deepcopy(v) for k, v in result.items() if not k.startswith("_")}

    def _fetch_quota_live(self, provider_id: str, p: dict[str, Any], timeout: float) -> dict[str, Any]:
        now = time.time()
        path = str(p["quota_path"])
        base: dict[str, Any] = {
            "ok": False,
            "source": "endpoint",
            "path": path,
            "fetched_at": iso_time(now),
            "fetched_epoch": now,
            "latency_ms": None,
        }
        if not p["enabled"]:
            return {**base, "error": f"Provider '{provider_id}' is disabled.", "error_type": "disabled"}
        cred = self.credential(provider_id)
        if not p["keyless"] and not cred["key"]:
            return {
                **base,
                "error": f"Provider '{provider_id}' needs an API key.",
                "error_type": "needs_key",
                "hint": self.auth_hint(provider_id, p),
            }
        url = f"{p['base_url'].rstrip('/')}{path}"
        started = time.time()
        try:
            status, headers, raw = _http_json(
                "GET", url, _provider_headers(p, cred["key"]), None, timeout, provider_id
            )
            latency_ms = int(max(0.0, time.time() - started) * 1000)
            if status >= 400:
                err = _classify_http_error(
                    provider_id, None, status, raw, headers, keyless=p["keyless"]
                )
                result: dict[str, Any] = {
                    **base,
                    "latency_ms": latency_ms,
                    "http_status": status,
                    "error": err.message,
                    "error_type": err.kind,
                }
                if err.hint:
                    result["hint"] = err.hint
                return result
            try:
                payload = json.loads(raw.decode("utf-8", "replace"))
            except Exception:
                return {
                    **base,
                    "latency_ms": latency_ms,
                    "error": f"Provider '{provider_id}' returned invalid JSON for its quota endpoint.",
                    "error_type": "bad_response",
                }
            data: Any = payload.get("data") if isinstance(payload, dict) and "data" in payload else payload
            result = {
                **base,
                "ok": True,
                "latency_ms": latency_ms,
                "http_status": status,
                "data": data,
            }
            rate_limit = parse_rate_limit_headers(headers)
            if rate_limit:
                result["rate_limit"] = rate_limit
            return result
        except ModelCallError as exc:
            latency_ms = int(max(0.0, time.time() - started) * 1000)
            result = {
                **base,
                "latency_ms": latency_ms,
                "error": exc.message,
                "error_type": exc.kind,
            }
            if exc.hint:
                result["hint"] = exc.hint
            return result

