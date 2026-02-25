# {{CLINIC_NAME}} — Clinic SaaS Platform

Modern, güvenli, ölçeklenebilir klinik yönetim platformu.

## Hızlı Başlangıç

### Otomatik Kurulum (Önerilen)

1. Bu repo'yu klonlayın veya GitHub Template olarak kullanın
2. [Claude Code](https://claude.com/claude-code) masaüstü uygulamasını açın
3. Proje klasörünü Claude Code'da açın
4. Claude otomatik olarak site builder moduna geçer
5. Soruları yanıtlayın — Claude her şeyi kurar!

### Manuel Kurulum

1. **Ön gereksinimler:**
   ```bash
   node >= 20
   npm >= 10
   supabase CLI
   gh CLI (GitHub)
   ```

2. **Bağımlılıkları yükleyin:**
   ```bash
   npm install
   ```

3. **Environment variables:**
   ```bash
   cp .env.example .env
   # .env dosyasını düzenleyin
   ```

4. **Placeholder'ları değiştirin:**
   ```bash
   ./scripts/setup.sh \
     --clinic-name "Klinik Adı" \
     --app-slug "klinik-slug" \
     --app-url "klinik.com" \
     --support-email "destek@klinik.com" \
     --brand-color "#2563EB" \
     --country-code "+90"
   ```

5. **Supabase kurulumu:**
   ```bash
   supabase init
   supabase db push          # Migration'ları uygula
   supabase functions deploy  # Edge Functions deploy
   ```

6. **Geliştirme sunucusu:**
   ```bash
   npm run dev
   ```

## Mimari

```
┌─────────────────────────────────────────┐
│              Frontend (Vite + React)      │
│  ┌───────────┬───────────┬───────────┐  │
│  │  Patient   │  Doctor   │  Admin    │  │
│  │  Portal    │  Portal   │  Portal   │  │
│  └───────────┴───────────┴───────────┘  │
├─────────────────────────────────────────┤
│           Supabase Backend               │
│  ┌─────┬──────┬─────────┬────────────┐  │
│  │ Auth │  DB  │ Storage │ Edge Funcs │  │
│  └─────┴──────┴─────────┴────────────┘  │
├─────────────────────────────────────────┤
│          External Services               │
│  Stripe · Resend · Twilio · Sentry      │
│  Daily.co · Upstash · Cloudflare        │
└─────────────────────────────────────────┘
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, Shadcn/ui |
| Backend | Supabase (PostgreSQL, Auth, Storage, Edge Functions) |
| Payments | Stripe |
| Email | Resend |
| SMS | Twilio |
| Video | Daily.co |
| Monitoring | Sentry |
| CI/CD | GitHub Actions + Cloudflare Pages |
| Cache | Upstash Redis |

## Proje Yapısı

```
src/
├── components/       # React components
│   ├── ui/           # Shadcn/ui primitives
│   ├── patient/      # Patient portal
│   ├── doctor/       # Doctor portal
│   ├── admin/        # Admin portal
│   └── layouts/      # Shared layouts
├── contexts/         # Auth, Theme, Language
├── hooks/            # Custom hooks
├── lib/              # Utilities
├── services/api/     # API services
├── schemas/          # Zod validation
└── config/           # Navigation config

supabase/
├── functions/        # Edge Functions
└── migrations/       # Database migrations
```

## Komutlar

```bash
npm run dev          # Geliştirme sunucusu
npm run build        # Production build
npm run typecheck    # TypeScript kontrolü
npm run lint         # ESLint kontrolü
npm run test:run     # Unit testler
```

## Dokümantasyon

Detaylı dokümantasyon `docs/` dizininde:

| Konu | Dosya |
|------|-------|
| Mimari | [ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| Veritabanı | [DATABASE_PATTERNS.md](docs/DATABASE_PATTERNS.md) |
| Güvenlik | [SECURITY.md](docs/SECURITY.md) |
| Environment Variables | [ENVIRONMENT_VARIABLES.md](docs/ENVIRONMENT_VARIABLES.md) |
| CI/CD | [CI_CD_ARCHITECTURE.md](docs/CI_CD_ARCHITECTURE.md) |
| Rotalar | [SITEMAP.md](docs/SITEMAP.md) |
| Entegrasyonlar | [INTEGRATIONS.md](docs/INTEGRATIONS.md) |

## Lisans

MIT
