"""Dead-letter queue (DLQ) replay utility for OMEGA telemetry."""

from __future__ import annotations

import argparse
import asyncio
import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from aiokafka import AIOKafkaConsumer, AIOKafkaProducer


@dataclass
class ReplayStats:
    """Summary counters for a DLQ replay run."""

    replayed: int = 0
    skipped: int = 0
    failed: int = 0

    def to_dict(self) -> dict[str, int]:
        return {
            "replayed": self.replayed,
            "skipped": self.skipped,
            "failed": self.failed,
        }


def _extract_retry_count(msg: Any) -> int:
    headers = getattr(msg, "headers", None) or ()
    for key, value in headers:
        if key == "retry-count" and value is not None:
            raw = value.decode("utf-8", errors="ignore") if isinstance(value, bytes) else str(value)
            try:
                return int(raw)
            except ValueError:
                return 0
    return 0


def extract_replay_payload(msg: Any) -> Any:
    """Extract the replay payload from a DLQ message or record object."""
    raw_value = getattr(msg, "value", msg)
    if isinstance(raw_value, (bytes, bytearray)):
        text = raw_value.decode("utf-8", errors="replace")
        try:
            return json.loads(text)
        except ValueError:
            return text
    return raw_value


def _can_replay(msg: Any, max_retries: int | None) -> bool:
    if getattr(msg, "value", None) is None:
        return False
    return not (max_retries is not None and _extract_retry_count(msg) >= max_retries)


def _serialize_record_for_export(msg: Any) -> str:
    record = {
        "topic": getattr(msg, "topic", None),
        "partition": getattr(msg, "partition", None),
        "offset": getattr(msg, "offset", None),
        "key": (
            msg.key.decode("utf-8", errors="replace")
            if isinstance(getattr(msg, "key", None), bytes)
            else getattr(msg, "key", None)
        ),
        "value": (
            msg.value.decode("utf-8", errors="replace")
            if isinstance(getattr(msg, "value", None), bytes)
            else getattr(msg, "value", None)
        ),
    }
    return json.dumps(record)


async def _create_clients(
    bootstrap_servers: str,
    dlq_topic: str,
    group_id: str,
) -> tuple[AIOKafkaConsumer, AIOKafkaProducer]:
    consumer = AIOKafkaConsumer(
        dlq_topic,
        bootstrap_servers=bootstrap_servers,
        group_id=group_id,
        enable_auto_commit=False,
    )
    producer = AIOKafkaProducer(bootstrap_servers=bootstrap_servers)
    await consumer.start()
    await producer.start()
    return consumer, producer


async def _publish_one(
    producer: AIOKafkaProducer,
    target_topic: str,
    msg: Any,
) -> bool:
    try:
        await producer.send_and_wait(
            target_topic,
            value=getattr(msg, "value"),
            key=getattr(msg, "key", None),
            headers=getattr(msg, "headers", None),
        )
        return True
    except (OSError, ValueError, RuntimeError):
        return False


async def replay_dlq_messages(
    bootstrap_servers: str,
    dlq_topic: str,
    target_topic: str,
    *,
    group_id: str = "omega-dlq-replay",
    max_messages: int | None = None,
    max_retries: int | None = None,
    export_jsonl: Path | None = None,
) -> ReplayStats:
    stats = ReplayStats()
    consumer, producer = await _create_clients(bootstrap_servers, dlq_topic, group_id)
    export_fh = export_jsonl.open("a", encoding="utf-8") if export_jsonl is not None else None
    try:
        async for msg in consumer:
            if max_messages is not None and stats.replayed >= max_messages:
                break
            if export_fh is not None:
                export_fh.write(_serialize_record_for_export(msg) + "\n")
            if not _can_replay(msg, max_retries):
                stats.skipped += 1
                continue
            if await _publish_one(producer, target_topic, msg):
                stats.replayed += 1
                await consumer.commit()
            else:
                stats.failed += 1
    finally:
        if export_fh is not None:
            export_fh.close()
        await producer.stop()
        await consumer.stop()
    return stats


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Replay messages from a Kafka DLQ topic.")
    parser.add_argument("--bootstrap-servers", default="localhost:9092")
    parser.add_argument("--dlq-topic", required=True)
    parser.add_argument("--target-topic", required=True)
    parser.add_argument("--group-id", default="omega-dlq-replay")
    parser.add_argument("--max-messages", type=int, default=None)
    parser.add_argument("--max-retries", type=int, default=None)
    parser.add_argument("--export-jsonl", type=Path, default=None)
    return parser


def main(argv: list[str] | None = None) -> int:
    args = _build_parser().parse_args(argv)
    stats = asyncio.run(
        replay_dlq_messages(
            args.bootstrap_servers,
            args.dlq_topic,
            args.target_topic,
            group_id=args.group_id,
            max_messages=args.max_messages,
            max_retries=args.max_retries,
            export_jsonl=args.export_jsonl,
        )
    )
    payload = stats.to_dict() if hasattr(stats, "to_dict") else vars(stats)
    print(json.dumps(payload, indent=2, default=str))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
