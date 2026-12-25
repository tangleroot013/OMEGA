"""Dead-letter queue (DLQ) replay utility for OMEGA telemetry."""

from __future__ import annotations

import argparse
import asyncio
import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from aiokafka import AIOKafkaConsumer, AIOKafkaProducer

from telemetry.cli_hints import print_banner, report_and_exit
from telemetry.interactive_prompt import confirm_action


@dataclass
class ReplayStats:
    """Summary counters for a DLQ replay run."""

    inspected: int = 0
    matched: int = 0
    exported: int = 0
    replayed: int = 0
    skipped: int = 0
    failed: int = 0

    def to_dict(self) -> dict[str, int]:
        return {
            "inspected": self.inspected,
            "matched": self.matched,
            "exported": self.exported,
            "replayed": self.replayed,
            "skipped": self.skipped,
            "failed": self.failed,
        }


def parse_dlq_envelope(
    raw: bytes | bytearray | str | dict[str, Any] | None,
) -> dict[str, Any] | None:
    """Parse a raw DLQ message payload into an envelope dictionary."""
    if raw is None:
        return None
    if isinstance(raw, dict):
        return raw
    if isinstance(raw, (bytes, bytearray)):
        text = raw.decode("utf-8", errors="replace")
    else:
        text = str(raw)
    try:
        parsed = json.loads(text)
    except ValueError:
        return None
    return parsed if isinstance(parsed, dict) else None


def extract_replay_payload(envelope: dict[str, Any]) -> tuple[str | None, dict[str, Any] | Any]:
    """Extract the partition/replay key and decoded payload from a DLQ envelope."""
    raw_payload = envelope.get("raw_payload", envelope.get("payload", envelope))
    if isinstance(raw_payload, (bytes, bytearray)):
        raw_payload = raw_payload.decode("utf-8", errors="replace")
    if isinstance(raw_payload, str):
        try:
            payload: Any = json.loads(raw_payload)
        except ValueError:
            payload = raw_payload
    else:
        payload = raw_payload

    key: str | None = None
    if isinstance(payload, dict):
        for candidate in ("sensor_id", "device_id", "key", "id"):
            val = payload.get(candidate)
            if val is not None:
                key = str(val)
                break
    return key, payload


def _matches_reason(envelope: dict[str, Any], reason_filter: str | None) -> bool:
    if not reason_filter:
        return True
    error_text = str(envelope.get("error", ""))
    return reason_filter in error_text


def _build_export_record(msg: Any, envelope: dict[str, Any]) -> dict[str, Any]:
    key, payload = extract_replay_payload(envelope)
    return {
        "dlq_offset": getattr(msg, "offset", None),
        "source_topic": envelope.get("source_topic"),
        "error": envelope.get("error"),
        "replay_key": key,
        "parsed_payload": payload,
    }


async def _create_replay_clients(
    bootstrap_servers: str,
    dlq_topic: str,
    group_id: str,
    *,
    dry_run: bool,
) -> tuple[AIOKafkaConsumer, AIOKafkaProducer | None]:
    consumer = AIOKafkaConsumer(
        dlq_topic,
        bootstrap_servers=bootstrap_servers,
        group_id=group_id,
        enable_auto_commit=False,
    )
    producer: AIOKafkaProducer | None = None
    if not dry_run:
        producer = AIOKafkaProducer(bootstrap_servers=bootstrap_servers)
    try:
        await consumer.start()
        if producer is not None:
            await producer.start()
    except (OSError, ValueError, RuntimeError) as exc:
        raise RuntimeError(f"Failed to connect to Kafka at {bootstrap_servers}: {exc}") from exc
    return consumer, producer


async def _publish_envelope(
    producer: AIOKafkaProducer,
    target_topic: str,
    envelope: dict[str, Any],
) -> bool:
    key, payload = extract_replay_payload(envelope)
    encoded_value = (
        json.dumps(payload).encode("utf-8")
        if isinstance(payload, (dict, list))
        else str(payload).encode("utf-8")
    )
    encoded_key = key.encode("utf-8") if key is not None else None
    try:
        await producer.send_and_wait(target_topic, value=encoded_value, key=encoded_key)
        return True
    except (OSError, ValueError, RuntimeError):
        return False


async def _process_single_message(
    msg: Any,
    *,
    target_topic: str,
    reason_filter: str | None,
    dry_run: bool,
    export_fh: Any,
    producer: AIOKafkaProducer | None,
    stats: ReplayStats,
) -> None:
    stats.inspected += 1
    envelope = parse_dlq_envelope(getattr(msg, "value", None))
    if envelope is None or not _matches_reason(envelope, reason_filter):
        stats.skipped += 1
        return

    stats.matched += 1
    if export_fh is not None:
        export_fh.write(json.dumps(_build_export_record(msg, envelope)) + "\n")
        stats.exported += 1

    if dry_run:
        stats.replayed += 1
        return

    if producer is not None and await _publish_envelope(producer, target_topic, envelope):
        stats.replayed += 1
    else:
        stats.failed += 1


async def replay_dlq_messages(
    bootstrap_servers: str,
    dlq_topic: str,
    target_topic: str,
    *,
    group_id: str = "omega-dlq-replay",
    reason_filter: str | None = None,
    dry_run: bool = False,
    export_jsonl: str | Path | None = None,
    max_messages: int | None = None,
) -> ReplayStats:
    stats = ReplayStats()
    consumer, producer = await _create_replay_clients(
        bootstrap_servers, dlq_topic, group_id, dry_run=dry_run
    )
    export_path = Path(export_jsonl) if export_jsonl is not None else None
    export_fh = export_path.open("a", encoding="utf-8") if export_path is not None else None
    try:
        while max_messages is None or stats.replayed < max_messages:
            try:
                batches = await consumer.getmany(timeout_ms=100)
            except (StopIteration, StopAsyncIteration, RuntimeError):
                break
            if not batches:
                continue
            for messages in batches.values():
                for msg in messages:
                    if max_messages is not None and stats.replayed >= max_messages:
                        break
                    await _process_single_message(
                        msg,
                        target_topic=target_topic,
                        reason_filter=reason_filter,
                        dry_run=dry_run,
                        export_fh=export_fh,
                        producer=producer,
                        stats=stats,
                    )
    finally:
        if export_fh is not None:
            export_fh.close()
        if producer is not None:
            await producer.stop()
        await consumer.stop()
    return stats


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Replay messages from a Kafka DLQ topic.")
    parser.add_argument("--bootstrap-servers", default="localhost:9092")
    parser.add_argument("--dlq-topic", required=True)
    parser.add_argument("--target-topic", required=True)
    parser.add_argument("--group-id", default="omega-dlq-replay")
    parser.add_argument("--reason-filter", default=None)
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument(
        "-y",
        "--yes",
        action="store_true",
        help="Skip interactive confirmation before publishing",
    )
    parser.add_argument("--export-jsonl", default=None)
    parser.add_argument("--max-messages", type=int, default=None)
    return parser


def main(argv: list[str] | None = None) -> int:
    args = _build_parser().parse_args(argv)
    if args.dry_run:
        print_banner(
            "OMEGA DLQ Replay (Dry Run)",
            ["No messages will be published; remove --dry-run to replay live"],
        )
    elif not args.yes:
        approved = confirm_action(
            f"replaying '{args.dlq_topic}' -> '{args.target_topic}' on {args.bootstrap_servers}",
            hint="Type 'y' to publish matching DLQ payloads, or pass --dry-run / --yes",
        )
        if not approved:
            print("Replay cancelled. Next step: run with --dry-run to inspect payloads safely.")
            return 0

    export_arg = str(args.export_jsonl) if args.export_jsonl is not None else None
    try:
        result = asyncio.run(
            replay_dlq_messages(
                args.bootstrap_servers,
                args.dlq_topic,
                args.target_topic,
                group_id=args.group_id,
                reason_filter=args.reason_filter,
                dry_run=args.dry_run,
                export_jsonl=export_arg,
                max_messages=args.max_messages,
            )
        )
    except (OSError, ValueError, RuntimeError) as exc:
        return report_and_exit(
            f"DLQ replay failed: {exc}",
            "Verify Kafka broker connectivity, topic names, or pass --dry-run",
            code=1,
        )
    payload = result.to_dict() if isinstance(result, ReplayStats) else ReplayStats().to_dict()
    print(json.dumps(payload, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
