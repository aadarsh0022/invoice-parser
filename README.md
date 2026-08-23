# Invoice Parser Pro

Multi-tenant SaaS for processing invoices: upload a PDF/image, an async worker
runs OCR extraction, low-confidence results get routed to a human review
queue, and approved invoices can push out to QuickBooks and fire webhooks.

## Architecture

```
apps/web           Next.js 16 app - auth, dashboard, review UI, settings
packages/db         Prisma schema (multi-tenant: org -> memberships -> invoices)
packages/worker      BullMQ job processor - OCR extraction, confidence routing
packages/ocr         OCR provider abstraction (mock provider + Google Document AI)
packages/storage     File storage abstraction (local disk for dev, S3 for prod)
packages/integrations  Webhooks (HMAC-signed), Stripe billing, QuickBooks OAuth
```

Upload flow: file lands in storage -> job queued in Redis -> worker calls the
OCR provider -> confidence score decides auto-approve vs. human review ->
webhook fires on status change -> approved invoices can be pushed to
QuickBooks as bills.

Every query in `apps/web` is scoped by `organizationId` pulled from the
session (`src/lib/tenant.ts`), never from client input, so tenants can't see
or edit each other's data.

## Getting started

```bash
cp .env.example .env
docker compose up -d          # postgres + redis
npm install
npm run db:generate
npm run db:migrate
npm run db:seed -w packages/db   # creates demo org + owner@demo.co / password123

npm run dev        # Next.js app on :3000
npm run worker      # BullMQ worker, separate terminal
```

Upload a PDF from the dashboard and it'll run through the mock OCR provider
by default (see below), land in "Needs review" or "Approved" depending on
its simulated confidence score.

## Swapping in real integrations

Nothing here is stubbed out at the code level - the interfaces are real,
they just no-op or throw until you provide credentials:

- **OCR**: set `OCR_PROVIDER=document-ai` plus `GCP_PROJECT_ID`,
  `GCP_LOCATION`, `DOCAI_PROCESSOR_ID`, `GOOGLE_APPLICATION_CREDENTIALS`.
- **Storage**: set `STORAGE_PROVIDER=s3` plus `S3_BUCKET`, `S3_REGION`
  (uses default AWS credential chain).
- **Billing**: set `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and a
  `STRIPE_PRICE_*` per plan tier.
- **QuickBooks**: set `QBO_CLIENT_ID`, `QBO_CLIENT_SECRET`,
  `QBO_REDIRECT_URI` from an Intuit developer app.

## Testing

```bash
npm run test
```

Covers confidence-based routing, vendor key normalization, and webhook
signature verification.
