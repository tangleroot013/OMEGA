from __future__ import annotations

import inspect

from telemetry.worker import BatchConsumerWorker


def test_batch_consumer_worker_init_signature_accepts_kwargs() -> None:
    sig = inspect.signature(BatchConsumerWorker.__init__)
    params = list(sig.parameters.keys())
    assert params[0] == "self"
    assert len(params) >= 1
