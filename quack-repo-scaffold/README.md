# quack-worker

🦆 Repository scaffold maintained by **@bilbywilby**.

## Default Placeholders
* **Project Slug:** `quack-worker` (package: `quack_worker`)
* **Owner Handle:** `bilbywilby`
* **Default Branch:** `main`
* **Python Version:** `3.12`
* **API Base URL:** `https://api.github.com`
* **Secret Env Var:** `QUACK_API_TOKEN`

## Local Setup
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -U pip pytest ruff
ruff check src tests
pytest -q
```
