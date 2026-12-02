# OrderEngine

An E-Commerce & Fulfillment Order Engine built with TypeScript and Node.js.

## Project Structure

```text
OrderEngine/
├── src/
│   ├── domain/          # Core domain models, value objects, and order lifecycle rules
│   ├── application/     # Use cases and orchestration services
│   ├── infrastructure/  # Persistence, payment/shipping adapters, messaging
│   └── index.ts         # Public entry point
├── tests/               # Unit and integration tests
├── package.json
├── tsconfig.json
├── vitest.config.ts
└── eslint.config.mjs
```

## Scripts

- `npm run dev` — Run `src/index.ts` in watch mode via `tsx`
- `npm run build` — Compile TypeScript to `dist/`
- `npm run typecheck` — Run TypeScript type checking without emitting files
- `npm test` — Run test suite once with Vitest
- `npm run test:watch` — Run Vitest in watch mode
- `npm run lint` — Lint codebase with ESLint
- `npm run format` — Format codebase with Prettier
- `npm run format:check` — Check formatting without modifying files
