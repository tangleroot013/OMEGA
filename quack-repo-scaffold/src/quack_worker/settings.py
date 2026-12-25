"""Default placeholder configuration for quack-worker."""

from dataclasses import dataclass
import os


@dataclass(frozen=True)
class DefaultPlaceholders:
    project_slug: str = "quack-worker"
    owner_handle: str = "bilbywilby"
    default_branch: str = "main"
    python_version: str = "3.12"
    api_base_url: str = "https://api.github.com"
    secret_env_var: str = "QUACK_API_TOKEN"

    @property
    def runtime_api_url(self) -> str:
        return os.getenv("API_BASE_URL", self.api_base_url)

    @property
    def has_secret_configured(self) -> bool:
        return bool(os.getenv(self.secret_env_var, "").strip())


def load_placeholders() -> DefaultPlaceholders:
    return DefaultPlaceholders()
