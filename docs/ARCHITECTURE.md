# Architecture — {{CLINIC_NAME}}

## System Overview

```mermaid
graph TB
    subgraph Frontend["Frontend (Vite + React)"]
        PP[Patient Portal]
        DP[Doctor Portal]
        AP[Admin Portal]
    end

    subgraph Supabase["Supabase Backend"]
        Auth[Auth Service]
        DB[(PostgreSQL)]
        Storage[Storage]
        EF[Edge Functions]
    end

    subgraph External["External Services"]
        Stripe[Stripe Payments]
        Resend[Resend Email]
        Twilio[Twilio SMS]
        Sentry[Sentry Monitoring]
        Redis[Upstash Redis]
    end

    Frontend --> Auth
    Frontend --> DB
    Frontend --> Storage
    Frontend --> EF
    EF --> Stripe
    EF --> Resend
    EF --> Twilio
    EF --> Redis
    Frontend --> Sentry
```

## Auth Architecture

Split Context pattern — separates read-only state from actions for optimized re-renders:

```
AuthProvider (orchestrator)
├── AuthStateContext (read-only)
│   ├── user, session, isAuthenticated
│   └── role, loading states
├── AuthActionsContext (write)
│   ├── signIn, signOut, signUp
│   └── resetPassword
└── ProfileContext (profile data)
    ├── patientProfile
    └── doctorProfile
```

**Critical**: `readSessionFromStorage()` provides sync session reading to prevent
`navigator.locks` race condition in Supabase JS v2.40+.

## Database Design

### Core Tables
- `auth.users` — Supabase managed
- `patient_profiles` — 1:1 with auth.users
- `doctor_profiles` — 1:1 with auth.users, has approval workflow
- `system_settings` — Dynamic configuration / feature flags

### Security Model
- RLS on ALL tables
- Policies use `app_metadata` (not `user_metadata` — user can modify)
- Helper functions: `is_admin()`, `is_doctor()`, `is_patient()`
- All RPCs: `SECURITY DEFINER + SET search_path = ''`

## Edge Function Architecture

```
supabase/functions/
├── _shared/           # Shared utilities
│   ├── cors.ts        # Dynamic origin validation
│   ├── rateLimit.ts   # Redis + memory fallback
│   ├── logger.ts      # Structured JSON logging
│   ├── hmac.ts        # Webhook signature verification
│   ├── safeError.ts   # Safe error responses
│   └── phi-masking.ts # PII/PHI data masking
├── send-email/        # Resend integration
├── send-sms/          # Twilio integration
├── stripe-webhook/    # Payment events (6 types)
└── ...
```

## CI/CD Pipeline (5-Layer)

```
Layer 0: .husky/pre-push (local)     → typecheck + lint + unit tests
Layer 1: ci-feature.yml (feature)     → lint + typecheck + unit
Layer 2: pr-develop.yml (develop PR)  → full test suite
Layer 3: pr-main-gate.yml (main PR)   → matrix + security scan
Layer 4: ci.yml (deploy)              → build + deploy + health check
```

## Deployment

```
develop branch → push → staging (Cloudflare Pages)
main branch    → push → production (Cloudflare Pages)
feature/*      → PR   → preview deploy
```
