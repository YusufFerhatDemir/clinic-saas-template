# Stripe Setup

## Prerequisites
- Stripe account (test mode for development)

## Automatic Steps (CLI)

```bash
# Install Stripe CLI
brew install stripe/stripe-cli/stripe  # macOS
# Or download from https://stripe.com/docs/stripe-cli

# Login
stripe login

# Listen for webhooks locally
stripe listen --forward-to localhost:5173/api/stripe-webhook
# Copy the webhook signing secret (whsec_...)
```

## Interactive Steps (Playwright MCP)

Claude will guide you through these steps in the browser:

1. Navigate to https://dashboard.stripe.com
2. Ensure you're in **Test Mode** (toggle in top-right)
3. Go to Developers > API Keys
4. Copy:
   - **Publishable key** (pk_test_...)
   - **Secret key** (sk_test_...)
5. Go to Developers > Webhooks
6. Add endpoint:
   - **URL**: `{{APP_URL}}/api/stripe-webhook` (for production)
   - **Events to listen for**:
     - `checkout.session.completed`
     - `invoice.paid`
     - `invoice.payment_failed`
     - `customer.subscription.created`
     - `customer.subscription.updated`
     - `customer.subscription.deleted`
     - `charge.dispute.created`
     - `charge.refunded`
7. Copy the **Webhook signing secret** (whsec_...)
8. Go to Products > Create your subscription products:
   - Basic Plan
   - Premium Plan
   - (Customize as needed)

## Secrets Collected

| Secret | Where to Store |
|--------|---------------|
| `VITE_STRIPE_PUBLISHABLE_KEY` | .env, GitHub Secrets |
| `STRIPE_SECRET_KEY` | .env, Supabase Edge Function secrets |
| `STRIPE_WEBHOOK_SECRET` | .env, Supabase Edge Function secrets |

## Verification

```bash
# Test API connection
stripe customers list --limit 1

# Test webhook endpoint
stripe trigger checkout.session.completed
```
