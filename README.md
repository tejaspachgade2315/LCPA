# Order Execution Engine (Mock, Market Orders)

This project implements a mock Solana DEX order execution engine for **market orders** with DEX routing between **Raydium** and **Meteora**, plus WebSocket streaming of order status.

We focus on market orders (immediate execution at best available price) because they exercise the full routing and lifecycle pipeline without requiring price polling/watchers, making the architecture clearer. The same engine can be extended to **limit** and **sniper** orders by adding a price/oracle watcher and trigger conditions before enqueuing to the execution queue, while reusing the same DEX routing + WebSocket status components.

## Tech Stack

- Node.js + TypeScript
- Fastify (+ `@fastify/websocket`)
- BullMQ + Redis (order queue)
- PostgreSQL (order history) + Redis (active orders)

## Features

- `POST /api/orders/execute` to submit a **market** order
- WebSocket upgrades at `/api/orders/execute/ws?orderId=...` for live status:
  - `pending` → `routing` → `building` → `submitted` → `confirmed` or `failed`
- Mock DEX routing:
  - Fetches quotes from Raydium and Meteora with small random variance
  - Chooses the better price
  - Simulated execution delay and mock `txHash` + execution price
- BullMQ-based queue:
  - Up to 10 concurrent orders
  - Configurable exponential backoff with ≤3 attempts

## Getting Started

### Prerequisites

- Node.js 18+
- Redis running locally on `redis://localhost:6379` (or set `REDIS_URL`)
- PostgreSQL running locally (for persistent order history) or a managed Postgres instance

### Install

```bash
npm install
```

### Run in dev mode

```bash
npm run dev
```

Server will start on `http://localhost:8900` by default.

### Environment variables

Create a `.env` (or configure your hosting provider) with, for example:

```bash
PORT=8900
HOST=0.0.0.0

# Redis for BullMQ (queue + active orders)
REDIS_URL=redis://localhost:6379

# PostgreSQL for order history
DATABASE_URL=postgres://user:password@localhost:5432/order_execution
```

In production, `REDIS_URL` and `DATABASE_URL` should point to managed Redis/Postgres instances provided by your hosting platform or a service like Upstash (Redis) and a cloud Postgres provider.

## API Usage

### 1. Submit Market Order

`POST http://localhost:8900/api/orders/execute`

```json
{
  "type": "market",
  "tokenIn": "SOL",
  "tokenOut": "USDC",
  "amount": 1,
  "slippageBps": 100
}
```

**Response**

```json
{
  "orderId": "<uuid>",
  "websocketUrl": "/api/orders/execute/ws?orderId=<uuid>"
}
```

### 2. Connect WebSocket for Status

Connect (e.g. from Postman or browser) to:

`ws://localhost:8900/api/orders/execute/ws?orderId=<uuid>`

You will receive JSON messages of shape:

```json
{
  "orderId": "...",
  "status": "routing",
  "dex": "raydium",
  "txHash": "0x...",
  "executedPrice": 1.01,
  "attempt": 1,
  "error": null,
  "timestamp": "2025-01-01T00:00:00.000Z"
}
```

Statuses emitted:

- `pending` – Order accepted and queued
- `routing` – Fetching quotes from Raydium/Meteora
- `building` – Preparing transaction
- `submitted` – Swap "sent" to network (mock)
- `confirmed` – Execution successful (includes `txHash` and `executedPrice`)
- `failed` – Final failure after retries (includes `error`)

## Design Overview

- `src/services/mockDexRouter.ts` – Simulated Raydium/Meteora quotes and swap execution
- `src/services/orderQueue.ts` – BullMQ queue, worker, backoff, and status updates
- `src/services/websocketHub.ts` – In-memory pub/sub for per-order WebSocket fan-out
- `src/services/orderService.ts` – Order creation and enqueuing
- `src/storage/orderRepository.ts` – In-memory order store (can be replaced with Postgres)
- `src/web/orderRoutes.ts` – HTTP + WebSocket endpoints
- `src/server.ts` – Fastify server bootstrap

### Extending to Limit and Sniper Orders

- **Limit orders**: introduce a price/oracle polling layer (or WebSocket from DEX/oracle) that watches market price; only when the target price is hit do we enqueue to the same BullMQ execution queue.
- **Sniper orders**: add token-list / pool-creation listeners (e.g., via Solana RPC or DEX events); when a new token/pool appears, create a market-style order and enqueue it.

All three order types would share:

- The same DEX router (`MockDexRouter` / real SDK-based router)
- The same queue + worker, WebSocket hub, and status lifecycle.

## Tests

Run tests (requires Redis; Postgres is only needed if you enable `DATABASE_URL` in your test environment):

```bash
npm test
```

Tests cover:

- DEX routing behavior
- WebSocket hub subscribe/unsubscribe
- Order repository CRUD
- Order service enqueuing
- Queue + worker integration
- HTTP route for order creation

## Postman Collection

See `postman/OrderExecutionEngine.postman_collection.json` for ready-made requests and WebSocket connections.

## Deployment

You can deploy this service to any Node-compatible hosting (e.g. Render, Railway, Fly.io). Set `REDIS_URL` and `PORT` environment variables accordingly.
