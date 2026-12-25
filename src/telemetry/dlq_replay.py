import argparse
import asyncio
import json
import logging
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from aiokafka import AIOKafkaConsumer, AIOKafkaProducer

logger = logging.getLogger("telemetry.dlq_replay")


@dataclass
class ReplayStats:
    inspected: int = 0
    matched: int = 0
    exported: int = 0
    replayed: int = 0
    skipped: int = 0


def parse_dlq_envelope(raw_value: bytes | None) -> dict[str, Any] | None:
    if not raw_value:
        return None
    try:
        data = json.loads(raw_value.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None
    return data if isinstance(data, dict) else None


def extract_replay_payload(envelope: dict[str, Any]) -> tuple[str | None, dict[str, Any] | None]:
    raw_payload = envelope.get("raw_payload")
    if not isinstance(raw_payload, str) or not raw_payload.strip():
        return None, None
    try:
        payload = json.loads(raw_payload)
    except json.JSONDecodeError:
        return None, None
    if not isinstance(payload, dict):
        return None, None
    sensor_id = payload.get("sensor_id")
    key = str(sensor_id) if sensor_id is not None else None
    return key, payload


def _append_jsonl(export_path: Path, record: dict[str, Any]) -> None:
    export_path.parent.mkdir(parents=True, exist_ok=True)
    with export_path.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(record, separators=(",", ":")) + "\n")


async def replay_dlq_messages(
    bootstrap_servers: str,
    dlq_topic: str,
    target_topic: str,
    group_id: str,
    reason_filter: str | None = None,
    limit: int | None = None,
    dry_run: bool = True,
    commit_offsets: bool = False,
    export_jsonl: str | Path | None = None,
) -> ReplayStats:
    stats = ReplayStats()
    export_path = Path(export_jsonl) if export_jsonl is not None else None

    consumer = AIOKafkaConsumer(
        dlq_topic,
        bootstrap_servers=bootstrap_servers,
        group_id=group_id,
        enable_auto_commit=False,
        auto_offset_reset="earliest",
    )
    producer: AIOKafkaProducer | None = None
    if not dry_run:
        producer = AIOKafkaProducer(
            bootstrap_servers=bootstrap_servers,
            key_serializer=lambda k: k.encode("utf-8") if k else None,
            value_serializer=lambda v: json.dumps(v).encode("utf-8"),
            acks="all",
            enable_idempotence=True,
        )

    await consumer.start()
    if producer is not None:
        await producer.start()

    try:
        while limit is None or stats.inspected < limit:
            batch_map = await consumer.getmany(timeout_ms=250, max_records=100)
            if not batch_map:
                break
            messages = [msg for msgs in batch_map.values() for msg in msgs]
            if not messages:
                break

            for msg in messages:
                if limit is not None and stats.inspected >= limit:
                    break
                stats.inspected += 1

                envelope = parse_dlq_envelope(msg.value)
                if envelope is None:
                    stats.skipped += 1
                    continue

                err_text = str(envelope.get("error", ""))
                if reason_filter and reason_filter.lower() not in err_text.lower():
                    stats.skipped += 1
                    continue

                key, payload = extract_replay_payload(envelope)
                if payload is None:
                    stats.skipped += 1
                    continue

                stats.matched += 1
                if export_path is not None:
                    export_record = {
                        **envelope,
                        "dlq_offset": msg.offset,
                        "replay_key": key,
                        "parsed_payload": payload,
                    }
                    _append_jsonl(export_path, export_record)
                    stats.exported += 1

                if dry_run:
                    logger.info(
                        "[dry-run] Would replay offset=%d key=%s to %s",
                        msg.offset,
                        key,
                        target_topic,
                    )
                    stats.replayed += 1
                else:
                    assert producer is not None
                    await producer.send_and_wait(target_topic, value=payload, key=key)
                    stats.replayed += 1

            if commit_offsets and not dry_run:
                await consumer.commit()
    finally:
        await consumer.stop()
        if producer is not None:
            await producer.stop()

    return stats


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Inspect and replay DLQ telemetry messages.")
    parser.add_argument("--brokers", default="localhost:9092", help="Kafka bootstrap servers")
    parser.add_argument("--dlq-topic", default="sensor-telemetry-dlq", help="Source DLQ topic")
    parser.add_argument("--target-topic", default="sensor-telemetry", help="Target replay topic")
    parser.add_argument("--group-id", default="omega-dlq-replay-v1", help="Consumer group ID")
    parser.add_argument("--reason", default=None, help="Filter DLQ entries by error substring")
    parser.add_argument("--limit", type=int, default=None, help="Maximum DLQ messages to inspect")
    parser.add_argument(
        "--export-jsonl", default=None, help="Export matched DLQ envelopes to JSONL file"
    )
    parser.add_argument(
        "--execute", action="store_true", help="Publish replayed messages instead of dry-run"
    )
    parser.add_argument(
        "--commit", action="store_true", help="Commit consumer offsets after replay"
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    args = build_parser().parse_args(argv)
    stats = asyncio.run(
        replay_dlq_messages(
            bootstrap_servers=args.brokers,
            dlq_topic=args.dlq_topic,
            target_topic=args.target_topic,
            group_id=args.group_id,
            reason_filter=args.reason,
            limit=args.limit,
            dry_run=not args.execute,
            commit_offsets=args.commit,
            export_jsonl=args.export_jsonl,
        )
    )
    print(json.dumps(stats.__dict__, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
