# Contributing to AUSO

1. Install dependencies with `pnpm install`.
2. Run `pnpm run lint`, `pnpm run test`, and `pnpm run build` before opening a pull request.
3. Preserve the service-interface boundary in `src/types/services.ts` so UI components remain decoupled from backend/mock implementations.
4. Never commit `.env` files, API tokens, or credentials, and never persist secret tokens in `localStorage`.
