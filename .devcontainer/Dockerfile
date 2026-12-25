FROM mcr.microsoft.com/devcontainers/python:3.11

ENV PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

RUN apt-get update && apt-get install -y --no-install-recommends \
    git \
    gnupg \
    rclone \
    curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /workspace
