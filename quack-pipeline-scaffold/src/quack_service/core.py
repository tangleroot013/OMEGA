"""Core pipeline helpers."""

from .config import Config


def build_status(cfg: Config | None = None) -> dict[str, str]:
    active = cfg or Config()
    return {
        "project": active.project_name,
        "owner": active.owner,
        "branch": active.default_branch,
        "endpoint": active.api_base_url,
        "state": "ready-to-swim",
    }
