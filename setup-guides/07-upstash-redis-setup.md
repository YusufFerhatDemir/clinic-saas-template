# Upstash Redis Setup

## Prerequisites
- Upstash account (free tier: 10K commands/day)

## Automatic Steps (CLI)

```bash
# No CLI needed -- Upstash provides REST API
# Test connection after setup:
curl -s "${UPSTASH_REDIS_REST_URL}/ping" \
  -H "Authorization: Bearer ${UPSTASH_REDIS_REST_TOKEN}"
```

## Interactive Steps (Playwright MCP)

Claude will guide you through these steps in the browser:

1. Navigate to https://console.upstash.com
2. Click "Create Database"
3. Configure:
   - **Name**: {{APP_SLUG}}-ratelimit
   - **Region**: Choose closest to your Supabase region
   - **Type**: Regional (single region is fine for rate limiting)
   - **TLS**: Enabled
4. After creation, go to the database details page
5. Copy:
   - **REST URL** (https://xxx.upstash.io)
   - **REST Token** (AXxx...)
6. (Optional) Set eviction policy to `allkeys-lru` for cache behavior

## Secrets Collected

| Secret | Where to Store |
|--------|---------------|
| `UPSTASH_REDIS_REST_URL` | .env, Supabase Edge Function secrets |
| `UPSTASH_REDIS_REST_TOKEN` | .env, Supabase Edge Function secrets |

## Verification

```bash
# Test PING
curl -s "${UPSTASH_REDIS_REST_URL}/ping" \
  -H "Authorization: Bearer ${UPSTASH_REDIS_REST_TOKEN}"
# Expected: {"result":"PONG"}

# Test SET/GET
curl -s "${UPSTASH_REDIS_REST_URL}/set/test-key/hello" \
  -H "Authorization: Bearer ${UPSTASH_REDIS_REST_TOKEN}"

curl -s "${UPSTASH_REDIS_REST_URL}/get/test-key" \
  -H "Authorization: Bearer ${UPSTASH_REDIS_REST_TOKEN}"
# Expected: {"result":"hello"}
```
