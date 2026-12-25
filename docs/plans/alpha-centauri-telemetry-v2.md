# Implementation Plan: Alpha-Centauri Telemetry Scaling Engine (v2.0)

## 1. Executive Summary

Upgrade sensor ingestion from 100 to 10,000+ active nodes by moving from synchronous direct writes to an asynchronous, buffered pipeline with a distributed message queue, worker pool, dynamic configuration, and columnar/relational storage sinks.

## 2. Gap Analysis

| Feature | Existing (v1.2) | Target (v2.0) | Gap to Resolve |
| --- | --- | --- | --- |
| Concurrency | Sync, 1-thread | Async, concurrent | Scale peak bursts without blocking event loops |
| Buffer | None (direct API) | Distributed Message Queue + DLQ | Prevent data loss during outages and isolate poison pills |
| Storage | Flat JSON | Columnar / Partitioned Analytical Store | Faster range queries and lower storage footprint |
| Config | Load on launch | Dynamic polling / hot reload | Update batching and retry parameters without restarts |

## 3. Architecture

```mermaid
flowchart LR
    S1["Sensor Nodes (100 -> 10,000+)"] --> LB["Load Balancer"]
    LB --> IG["Ingestion Gateway"]
    IG --> MQ["Distributed Message Queue"]
    MQ --> WP["Async Worker Pool"]
    MQ --> DLQ["Dead-Letter Queue"]
    WP --> ST["Analytical Store (PostgreSQL / ClickHouse)"]
    CS["Dynamic Config Service"] -.-> IG
    CS -.-> WP
