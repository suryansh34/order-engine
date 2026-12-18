# OrderEngine

A full-stack E-Commerce & Fulfillment Order Engine featuring a **strict ESM TypeScript + Node.js (>=24)** backend built with **Hexagonal Architecture (Ports & Adapters)** and **built-in SQLite (`node:sqlite`)**—plus a **React + TypeScript + Tailwind CSS** frontend console.

## Features

### Backend

* **Hexagonal Architecture:** Pure domain model (`Order`, `OrderItem`, `Money`, state machine transitions) isolated from HTTP and SQLite adapters.
* **Persistent SQLite Storage (`node:sqlite`):** Orders, inventory stock, `Idempotency-Key` records, and domain event audit logs survive restarts.
* **Idempotent Order Creation:** `POST /orders` supports `Idempotency-Key` with SHA-256 request body hashing (`409` on key reuse with mismatched payload).
* **Event Audit Trail:** Every lifecycle event (`OrderCreated`, `OrderConfirmed`, `OrderPaid`, `OrderFulfilled`, `OrderShipped`, `OrderCancelled`) is persisted and queryable via `GET /orders/:id/events`.
* **Interactive API Docs:** Built-in OpenAPI 3.0.3 spec (`GET /openapi.json`) and Swagger UI (`GET /docs`).
* **Production Ready:** Environment config (`PORT`, `DB_PATH`, `CORS_ORIGIN`), DB-backed `GET /health`, `SIGINT`/`SIGTERM` graceful shutdown, and multi-stage `Dockerfile`.

### Frontend (`frontend/`)

* **Live Health Indicator:** Real-time `GET /health` API status pill.
* **Storefront Catalog & Cart:** Live stock from `GET /inventory`, stock-capped quantities, and `Idempotency-Key` checkout (`POST /orders`).
* **Orders Dashboard:** Filter by lifecycle status, search by `customerId`, and paginate (`limit`/`offset`).
* **Order Detail Drawer:** Trigger valid next actions (`Pay`, `Fulfill`, `Ship`, `Cancel`) and inspect the chronological Domain Event Audit Timeline.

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
├── tests/                       # Backend unit & integration tests (Vitest)
├── frontend/                    # React + TypeScript + Vite + Tailwind CSS UI
│   ├── src/
│   │   ├── api/                 # Typed API client & tests
│   │   ├── components/          # Catalog, Cart, OrdersDashboard, OrderDetailDrawer
│   │   ├── data/                # Product metadata & money formatter
│   │   ├── types/               # Shared DTO types
│   │   └── utils/               # Cart helpers & tests
│   └── .env.example
├── Dockerfile
├── .env.example
└── package.json
```

## Quick Start

### 1. Run the Backend

```bash
npm install
cp .env.example .env   # optional: customize PORT, DB_PATH, CORS_ORIGIN
npm run dev
```

* **API Base URL:** `http://localhost:3000`
* **Interactive Swagger Docs:** `http://localhost:3000/docs`
* **OpenAPI JSON:** `http://localhost:3000/openapi.json`

### 2. Run the Frontend (in a second terminal)

```bash
cd frontend
npm install
cp .env.example .env   # optional: customize VITE_API_URL
npm run dev
```

* **Frontend URL:** `http://localhost:5173`

## Docker (Backend)

```bash
docker build -t order-engine .
docker run -p 3000:3000 -v order_data:/app/data order-engine
```

## API Endpoints

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Server & SQLite connectivity check (`200` / `503`) |
| `GET` | `/inventory` | List available stock per SKU |
| `GET` | `/orders` | List orders (`?customerId=&status=&limit=&offset=`) |
| `POST` | `/orders` | Place an order (supports `Idempotency-Key` header) |
| `GET` | `/orders/:id` | Fetch a single order by ID |
| `GET` | `/orders/:id/events` | Fetch chronological domain event audit log |
| `POST` | `/orders/:id/pay` | Pay for a confirmed order |
| `POST` | `/orders/:id/fulfill` | Fulfill a paid order |
| `POST` | `/orders/:id/ship` | Ship a fulfilled order |
| `POST` | `/orders/:id/cancel` | Cancel an order (refunds if paid & releases stock) |
| `GET` | `/docs` | Interactive Swagger UI |
| `GET` | `/openapi.json` | OpenAPI 3.0.3 JSON specification |

## Scripts

### Backend (root)

* `npm run dev` — Start server in watch mode (`tsx watch src/main.ts`)
* `npm run build` — Compile TypeScript to `dist/`
* `npm start` — Run compiled server (`node dist/main.js`)
* `npm run typecheck` — Type-check without emitting files
* `npm test` — Run Vitest suite
* `npm run lint` — Run ESLint
* `npm run format:check` — Check Prettier formatting

### Frontend (`frontend/`)

* `npm run dev` — Start Vite dev server
* `npm run build` — Type-check and build production bundle
* `npm test` — Run Vitest unit tests