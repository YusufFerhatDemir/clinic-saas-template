# OAuth Providers Setup

## Prerequisites
- Supabase project created (see guide 01)
- Google Cloud Console account
- Apple Developer account (for Apple Sign-In)

## Part 1: Google OAuth

### Automatic Steps (CLI)

```bash
# No CLI automation -- must use Google Cloud Console
```

### Interactive Steps (Playwright MCP)

Claude will guide you through these steps in the browser:

1. Navigate to https://console.cloud.google.com
2. Create a new project (or select existing):
   - **Name**: {{CLINIC_NAME}}
3. Go to APIs & Services > Credentials
4. Configure OAuth Consent Screen:
   - **User type**: External
   - **App name**: {{CLINIC_NAME}}
   - **Support email**: Your email
   - **Scopes**: email, profile, openid
   - **Test users**: Add your email
5. Create OAuth Client ID:
   - **Application type**: Web application
   - **Name**: {{CLINIC_NAME}} Web
   - **Authorized redirect URIs**:
     - `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`
6. Copy:
   - **Client ID**
   - **Client Secret**
7. Navigate to Supabase Dashboard > Authentication > Providers
8. Enable Google provider:
   - **Client ID**: Paste from step 6
   - **Client Secret**: Paste from step 6
   - Save

### Secrets Collected

| Secret | Where to Store |
|--------|---------------|
| `GOOGLE_CLIENT_ID` | Supabase Dashboard (Auth Providers) |
| `GOOGLE_CLIENT_SECRET` | Supabase Dashboard (Auth Providers) |

## Part 2: Apple Sign-In

### Automatic Steps (CLI)

```bash
# No CLI automation -- must use Apple Developer Console
```

### Interactive Steps (Playwright MCP)

Claude will guide you through these steps in the browser:

1. Navigate to https://developer.apple.com/account
2. Go to Certificates, Identifiers & Profiles > Identifiers
3. Register a new App ID:
   - **Description**: {{CLINIC_NAME}}
   - **Bundle ID**: com.{{APP_SLUG}}.app
   - Enable "Sign In with Apple"
4. Register a new Services ID:
   - **Description**: {{CLINIC_NAME}} Web Auth
   - **Identifier**: com.{{APP_SLUG}}.web
   - Enable "Sign In with Apple"
   - Configure domains and return URLs:
     - **Domain**: Your domain
     - **Return URL**: `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`
5. Go to Keys > Create a new Key:
   - **Name**: {{CLINIC_NAME}} Auth Key
   - Enable "Sign In with Apple"
   - Select your App ID
6. Download the key file (.p8) and note the Key ID
7. Navigate to Supabase Dashboard > Authentication > Providers
8. Enable Apple provider:
   - **Service ID**: com.{{APP_SLUG}}.web
   - **Secret Key**: Contents of the .p8 file
   - **Team ID**: Your Apple Developer Team ID
   - **Key ID**: From step 6
   - Save

### Secrets Collected

| Secret | Where to Store |
|--------|---------------|
| `APPLE_SERVICE_ID` | Supabase Dashboard (Auth Providers) |
| `APPLE_SECRET_KEY` | Supabase Dashboard (Auth Providers) |
| `APPLE_TEAM_ID` | Supabase Dashboard (Auth Providers) |
| `APPLE_KEY_ID` | Supabase Dashboard (Auth Providers) |

## Verification

```bash
# Test Google OAuth flow
# 1. Start dev server: npm run dev
# 2. Navigate to login page
# 3. Click "Sign in with Google"
# 4. Complete OAuth flow
# 5. Verify user appears in Supabase Auth dashboard

# Test Apple Sign-In flow
# 1. Navigate to login page
# 2. Click "Sign in with Apple"
# 3. Complete OAuth flow (requires Safari or Apple device)
# 4. Verify user appears in Supabase Auth dashboard
```
