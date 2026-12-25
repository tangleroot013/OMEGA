"""Configuration placeholders for quack-service."""

from dataclasses import dataclass
import os


@dataclass(frozen=True)
class Config:
    project_name: str = "quack-service"
    owner: str = "bilbywilby"
    default_branch: str = "main"
    api_base_url: str = os.getenv("API_BASE_URL", "https://api.github.com")
    secret_env_name: str = "PIPELINE_API_TOKEN"

    def has_secret(self) -> bool:
        return bool(os.getenv(self.secret_env_name, "").strip())
