
# Project Rules

## Architecture & Stack
- Strict separation: `client/` (React + Vite + Tailwind v4 + TypeScript) and `server/` (Node.js + Express + TypeScript + SQL Server).
- Backend layers: `routes/` -> `controllers/` -> `services/` -> `repositories/`. Never place SQL queries in routes or controllers.
- Single source of truth for requirements and API contracts: `docs/SPEC.md`.

## Strict No-Mock Policy
- Never use hardcoded mock arrays, JSON fallback files, or `localStorage` for business data.
- Every list, form, dashboard metric, and auth flow must persist to SQL Server.
- Never silently swallow database errors or return fake success responses.

## Code Style & Dependencies
- Write clean, minimal, comment-free code. Do not add decorative console separator lines.
- Do not install extra npm packages without explaining why they are needed first.
- Keep diffs scoped strictly to the requested slice; do not refactor unrelated files.

## Security Requirements
- Use parameterized SQL queries only (no string interpolation or concatenation).
- Hash passwords with bcrypt (cost 10+) and read secrets strictly from `process.env`.
- Enforce authentication and role/ownership authorization on the backend for every protected route.
- Validate request bodies (schema validation) and never expose raw stack traces in API responses.

## Verification Workflow
- Before editing code for a feature, state the plan (files to create/edit, endpoints, edge cases).
- After finishing a slice, verify with real build/typecheck commands and `curl` against SQL Server before claiming done.
- Do not modify files outside the current task.

