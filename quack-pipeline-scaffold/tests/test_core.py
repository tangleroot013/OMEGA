from quack_service.config import Config
from quack_service.core import build_status


def test_default_placeholders_loaded() -> None:
    cfg = Config()
    status = build_status(cfg)
    assert status["project"] == "quack-service"
    assert status["owner"] == "bilbywilby"
    assert status["branch"] == "main"
    assert status["state"] == "ready-to-swim"
