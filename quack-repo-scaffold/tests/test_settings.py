from quack_worker import load_placeholders


def test_default_placeholders() -> None:
    cfg = load_placeholders()
    assert cfg.project_slug == "quack-worker"
    assert cfg.owner_handle == "bilbywilby"
    assert cfg.default_branch == "main"
    assert cfg.python_version == "3.12"
    assert cfg.api_base_url == "https://api.github.com"
    assert cfg.secret_env_var == "QUACK_API_TOKEN"
