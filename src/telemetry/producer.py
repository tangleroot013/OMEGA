import asyncio
import json
import logging
import time
from typing import Any

from aiokafka import AIOKafkaProducer
from aiokafka.errors import KafkaError

from telemetry.observability import BATCH_SIZE, RETRY_ATTEMPTS

logger = logging.getLogger("telemetry.producer")


class BatchKafkaProducer:
    def __init__(
        self,
        bootstrap_servers: str,
        topic: str,
        batch_size: int = 100,
        flush_interval: float = 0.5,
        max_retries: int = 3,
        base_backoff: float = 0.2,
    ) -> None:
        self.bootstrap_servers = bootstrap_servers
        self.topic = topic
        self.batch_size = batch_size
        self.flush_interval = flush_interval
        self.max_retries = max_retries
        self.base_backoff = base_backoff
        self._producer: AIOKafkaProducer | None = None
        self._queue: asyncio.Queue[tuple[str | None, dict[str, Any]]] = asyncio.Queue()
        self._flush_task: asyncio.Task[None] | None = None
        self._closed = False

    async def start(self) -> None:
        self._producer = AIOKafkaProducer(
            bootstrap_servers=self.bootstrap_servers,
            key_serializer=lambda k: k.encode("utf-8") if k else None,
            value_serializer=lambda v: json.dumps(v).encode("utf-8"),
            acks="all",
            enable_idempotence=True,
        )
        await self._producer.start()
        self._flush_task = asyncio.create_task(self._flush_loop())

    async def enqueue(self, payload: dict[str, Any], key: str | None = None) -> None:
        if self._closed:
            raise RuntimeError("Producer is closed")
        await self._queue.put((key, payload))

    async def _send_with_retry(self, key: str | None, payload: dict[str, Any]) -> None:
        assert self._producer is not None
        for attempt in range(self.max_retries + 1):
            try:
                await self._producer.send_and_wait(self.topic, value=payload, key=key)
                return
            except KafkaError:
                if attempt == self.max_retries:
                    raise
                RETRY_ATTEMPTS.labels(
                    component="producer", topic=self.topic, reason="kafka_error"
                ).inc()
                await asyncio.sleep(self.base_backoff * (2**attempt))

    async def _flush_batch(self, batch: list[tuple[str | None, dict[str, Any]]]) -> None:
        if not batch:
            return
        BATCH_SIZE.labels(component="producer", topic=self.topic).observe(len(batch))
        await asyncio.gather(
            *(self._send_with_retry(key, payload) for key, payload in batch),
            return_exceptions=True,
        )

    async def _flush_loop(self) -> None:
        batch: list[tuple[str | None, dict[str, Any]]] = []
        deadline = time.monotonic() + self.flush_interval
        while not self._closed or not self._queue.empty():
            timeout = max(0.0, deadline - time.monotonic())
            try:
                item = await asyncio.wait_for(self._queue.get(), timeout=timeout)
                batch.append(item)
                self._queue.task_done()
                if len(batch) >= self.batch_size:
                    await self._flush_batch(batch)
                    batch.clear()
                    deadline = time.monotonic() + self.flush_interval
            except TimeoutError:
                if batch:
                    await self._flush_batch(batch)
                    batch.clear()
                deadline = time.monotonic() + self.flush_interval
        if batch:
            await self._flush_batch(batch)

    async def stop(self) -> None:
        if self._closed:
            return
        self._closed = True
        if self._flush_task:
            await self._flush_task
        if self._producer:
            await self._producer.stop()
