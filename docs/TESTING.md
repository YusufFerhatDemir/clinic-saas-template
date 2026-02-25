# Testing Strategy — {{CLINIC_NAME}}

## Test Types

| Type | Tool | Location | Command |
|------|------|----------|---------|
| Unit | Vitest | `src/**/*.test.ts` | `npm run test:run` |
| E2E | Playwright | `e2e/` | `npm run test:e2e` |

## Unit Tests

- Co-located with source files: `Component.test.tsx` next to `Component.tsx`
- Mock Supabase client for isolated testing
- TanStack Query: wrap with `QueryClientProvider` in tests

## Test Credentials

All from environment variables — never hardcode:

| Role | Email Var | Password Var |
|------|-----------|-------------|
| Patient | `E2E_TEST_PATIENT_EMAIL` | `E2E_TEST_PATIENT_PASSWORD` |
| Doctor | `E2E_TEST_DOCTOR_EMAIL` | `E2E_TEST_DOCTOR_PASSWORD` |
| Admin | `E2E_TEST_ADMIN_EMAIL` | `E2E_TEST_ADMIN_PASSWORD` |

## Pre-Push Quality Gate

`.husky/pre-push` runs before every push:
1. `npm run typecheck`
2. `npm run lint`
3. `npx vitest run --changed` (only changed files)
