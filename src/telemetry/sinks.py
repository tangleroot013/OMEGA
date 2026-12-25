import asyncio
from datetime import UTC, datetime
from typing import Any, Protocol


class TelemetrySink(Protocol):
    async def start(self) -> None: ...
    async def write_batch(self, records: list[dict[str, Any]]) -> None: ...
    async def stop(self) -> None: ...


class PostgresTelemetrySink:
    def __init__(self, dsn: str, min_size: int = 1, max_size: int = 10) -> None:
        self._dsn = dsn
        self._min_size = min_size
        self._max_size = max_size
        self._pool: Any = None

    async def start(self) -> None:
        import asyncpg

        self._pool = await asyncpg.create_pool(
            dsn=self._dsn, min_size=self._min_size, max_size=self._max_size
        )

    async def write_batch(self, records: list[dict[str, Any]]) -> None:
        if not records:
            return
        rows = [
            (
                str(r["sensor_id"]),
                datetime.fromtimestamp(float(r["timestamp"]), tz=UTC),
                float(r["value"]),
                bool(r.get("enriched", True)),
                datetime.fromtimestamp(float(r["processed_at"]), tz=UTC),
            )
            for r in records
        ]
        sql = """
        INSERT INTO telemetry_readings (sensor_id, event_ts, value, enriched, processed_at)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (sensor_id, event_ts) DO UPDATE SET
            value = EXCLUDED.value,
            enriched = EXCLUDED.enriched,
            processed_at = GREATEST(telemetry_readings.processed_at, EXCLUDED.processed_at);
        """
        async with self._pool.acquire() as conn, conn.transaction():
            await conn.executemany(sql, rows)

    async def stop(self) -> None:
        if self._pool:
            await self._pool.close()


class ClickHouseTelemetrySink:
    def __init__(
        self,
        host: str = "localhost",
        port: int = 8123,
        username: str = "default",
        password: str = "",
        database: str = "default",
    ) -> None:
        self._host = host
        self._port = port
        self._username = username
        self._password = password
        self._database = database
        self._client: Any = None

    async def start(self) -> None:
        import clickhouse_connect

        self._client = await asyncio.to_thread(
            clickhouse_connect.get_client,
            host=self._host,
            port=self._port,
            username=self._username,
            password=self._password,
            database=self._database,
        )

    async def write_batch(self, records: list[dict[str, Any]]) -> None:
        if not records:
            return
        cols = ["sensor_id", "event_ts", "value", "enriched", "processed_at", "version"]
        rows = [
            [
                str(r["sensor_id"]),
                datetime.fromtimestamp(float(r["timestamp"]), tz=UTC),
                float(r["value"]),
                bool(r.get("enriched", True)),
                datetime.fromtimestamp(float(r["processed_at"]), tz=UTC),
                int(float(r["processed_at"]) * 1_000_000),
            ]
            for r in records
        ]
        await asyncio.to_thread(self._client.insert, "telemetry_readings", rows, column_names=cols)

    async def stop(self) -> None:
        if self._client is not None:
            await asyncio.to_thread(self._client.close)
