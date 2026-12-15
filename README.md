# OrderEngine

An E-Commerce & Fulfillment Order Engine built with **strict ESM TypeScript**, **Node.js (>=24)**, **Hexagonal Architecture (Ports & Adapters)**, and **built-in SQLite (`node:sqlite`)**—with zero external runtime dependencies.

## Features

- **Hexagonal Architecture:** Pure domain model (`Order`, `OrderItem`, `Money`, state machine transitions) isolated from HTTP and SQLite adapters.
- **Persistent SQLite Storage (`node:sqlite`):** Orders, inventory stock, `Idempotency-Key` records, and domain event audit logs survive restarts.
- **Idempotent Order Creation:** `POST /orders` supports `Idempotency-Key` with SHA-256 request body hashing (`409` on key reuse with mismatched payload).
- **Event Audit Trail:** Every lifecycle event (`OrderCreated`, `OrderConfirmed`, `OrderPaid`, `OrderFulfilled`, `OrderShipped`, `OrderCancelled`) is persisted and queryable via `GET /orders/:id/events`.
- **Interactive API Docs:** Built-in OpenAPI 3.0.3 spec (`GET /openapi.json`) and Swagger UI (`GET /docs`).
- **Production Ready:** Environment config (`PORT`, `DB_PATH`, `CORS_ORIGIN`), DB-backed `GET /health`, `SIGINT`/`SIGTERM` graceful shutdown, and multi-stage `Dockerfile`.

## Project Structure

```text
OrderEngine/
├── src/
│   ├── domain/                  # Core entities, value objects, lifecycle state machine & domain events
│   ├── application/             # Use-case orchestration (OrderService), ports, and app errors
│   ├── infrastructure/
│   │   ├── http/                # Node HTTP server, error mapper, DTO mapper, OpenAPI spec
│   │   ├── in-memory/           # In-memory adapters for fast unit/HTTP tests
│   │   └── sqlite/              # SQLite adapters (orders, inventory, idempotency, event audit)
│   ├── config.ts                # Environment variable loader & validator
│   ├── index.ts                 # Public package exports
│   └── main.ts                  # Runnable server entry point & graceful shutdown
├── tests/                       # Domain, application, HTTP, and SQLite tests (Vitest)
├── Dockerfile
├── .env.example
└── package.json