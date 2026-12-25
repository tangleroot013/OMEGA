import asyncio
import logging
import signal

from prometheus_client import Counter, Gauge, Histogram, start_http_server

logger = logging.getLogger("telemetry.observability")

BATCH_SIZE = Histogram(
    "telemetry_batch_size",
    "Number of records processed or flushed per batch",
    labelnames=["component", "topic"],
    buckets=(1, 5, 10, 25, 50, 100, 250, 500, 1000),
)

RETRY_ATTEMPTS = Counter(
    "telemetry_retry_attempts_total",
    "Total retry attempts triggered",
    labelnames=["component", "topic", "reason"],
)

DLQ_VOLUME = Counter(
    "telemetry_dlq_messages_total",
    "Total messages routed to the dead-letter queue",
    labelnames=["source_topic", "dlq_topic", "reason"],
)

CONSUMER_LAG = Gauge(
    "telemetry_consumer_lag",
    "Estimated consumer lag in messages per topic partition",
    labelnames=["group_id", "topic", "partition"],
)


def start_metrics_server(port: int = 8000, addr: str = "0.0.0.0") -> None:
    start_http_server(port, addr=addr)


def install_signal_handlers(loop: asyncio.AbstractEventLoop, stop_event: asyncio.Event) -> None:
    def _on_signal(sig: signal.Signals) -> None:
        logger.info("Received %s, shutting down", sig.name)
        stop_event.set()

    for sig in (signal.SIGINT, signal.SIGTERM):
        try:
            loop.add_signal_handler(sig, _on_signal, sig)
        except NotImplementedError:
            signal.signal(sig, lambda _s, _f: loop.call_soon_threadsafe(stop_event.set))
