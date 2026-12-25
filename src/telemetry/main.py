import asyncio
import os

from telemetry.observability import install_signal_handlers, start_metrics_server
from telemetry.producer import BatchKafkaProducer
from telemetry.sinks import PostgresTelemetrySink
from telemetry.worker import BatchConsumerWorker


async def main() -> None:
    brokers = os.getenv("KAFKA_BROKERS", "localhost:9092")
    dsn = os.getenv("PG_DSN", "postgresql://postgres:postgres@localhost:5432/telemetry")
    topic = "sensor-telemetry"
    dlq_topic = "sensor-telemetry-dlq"

    start_metrics_server(port=8000)
    loop = asyncio.get_running_loop()
    stop_event = asyncio.Event()
    install_signal_handlers(loop, stop_event)

    producer = BatchKafkaProducer(bootstrap_servers=brokers, topic=topic)
    sink = PostgresTelemetrySink(dsn=dsn)
    worker = BatchConsumerWorker(
        bootstrap_servers=brokers,
        source_topic=topic,
        dlq_topic=dlq_topic,
        group_id="telemetry-workers-v1",
        sink=sink,
        stop_event=stop_event,
    )

    await producer.start()
    await worker.start()
    worker_task = asyncio.create_task(worker.run())
    try:
        idx = 0
        while not stop_event.is_set():
            payload = {
                "sensor_id": f"node-{idx % 5}",
                "timestamp": 1700000000.0 + idx,
                "value": 20.0 + idx,
            }
            await producer.enqueue(payload, key=payload["sensor_id"])
            idx += 1
            try:
                await asyncio.wait_for(stop_event.wait(), timeout=0.05)
            except TimeoutError:
                continue
    finally:
        await producer.stop()
        await worker_task
        await worker.stop()


if __name__ == "__main__":
    asyncio.run(main())
