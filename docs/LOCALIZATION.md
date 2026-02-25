# Localization (i18n) — {{CLINIC_NAME}}

## Architecture

Two usage patterns:

### 1. Reactive (Component-level)
```typescript
import { useLanguage } from "@/contexts/LanguageContext";

const { t, language, setLanguage } = useLanguage();
// t("dashboard.welcome") → "Welcome back"
// Re-renders when language changes
```

### 2. Static (Service-level)
```typescript
import { TranslationService } from "@/services/translations";

TranslationService.t("common.save"); // "Save"
// Does NOT re-render — use in non-React contexts
```

## Translation Keys

Flat dot-notation format:
```typescript
{
  "common.save": "Save",
  "common.cancel": "Cancel",
  "auth.login": "Login",
  "auth.register": "Register",
  "dashboard.welcome": "Welcome back",
  "patient.appointments": "My Appointments",
  "doctor.patients": "My Patients",
  "admin.users": "User Management"
}
```

## Adding a New Language

1. Create `src/services/translations/{lang}.ts`
2. Copy structure from `en.ts`
3. Translate all keys
4. Register in `LanguageContext.tsx`

## Supported Languages

| Code | Language | Status |
|------|----------|--------|
| `en` | English | Default |
| `tr` | Türkçe | Available |
| `de` | Deutsch | Available |

## Language Detection

Priority order:
1. localStorage (`{{APP_SLUG}}-language`)
2. Browser `navigator.language`
3. Default: configured in template.config.json
