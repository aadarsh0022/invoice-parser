# Invoice Parser Pro

Multi-tenant SaaS for processing invoices: upload a PDF/image, an async worker
runs OCR extraction, business-rule checks decide whether it can be
auto-approved or needs a human, and every status change fires signed
webhooks. QuickBooks Online can be connected over OAuth.

## Architecture

```
apps/web           Next.js 16 app - auth, dashboard, review UI, settings
modules/db         Prisma schema (multi-tenant: org -> memberships -> invoices)
modules/worker      BullMQ job processor - OCR extraction, confidence routing
modules/ocr         OCR provider abstraction (mock provider + Google Document AI)
modules/storage     File storage abstraction (local disk for dev, S3 for prod)
modules/integrations  Webhooks (HMAC-signed), Stripe billing, QuickBooks OAuth
```

Upload flow: file lands in storage -> job queued in Redis -> worker calls the
OCR provider -> validation checks + confidence score decide auto-approve vs.
human review -> webhook fires on status change.

## Validation before auto-approve

OCR confidence only says the model is sure what it *read*, not that the
invoice is right. An invoice is auto-approved only when confidence is above
`AUTO_APPROVE_CONFIDENCE_THRESHOLD` **and** none of these checks fire
(`modules/worker/src/checks.ts`):

- subtotal + tax doesn't equal the total, or line items don't add up
- total, invoice number or vendor missing
- unreadable dates, or a due date before the invoice date
- duplicate: same vendor and invoice number as an existing invoice
- total more than 3x the vendor's average approved amount

Reasons are stored on the invoice (`reviewReasons`) and shown to the
reviewer, and included in the `invoice.needs_review` webhook payload.

Every query in `apps/web` is scoped by `organizationId` pulled from the
session (`src/lib/tenant.ts`), never from client input, so tenants can't see
or edit each other's data.

## Security and reliability

- **Tenant isolation**: membership and role are re-read from the database on
  every request, so removing a member or changing a role applies immediately.
  Files are only served through invoices the caller's org owns.
- **Uploads**: type detected from the file's magic bytes (not the browser's
  claim); storage keys are server-generated, and the local disk provider
  refuses any key that escapes its root.
- **Webhooks**: https only, private/internal addresses blocked at creation
  *and* at delivery (SSRF), 5s timeout, no redirects. Signing secrets are
  shown once on creation and never sent to the browser again.
  Signatures are checked in constant time.
- **Auth**: login rate-limited per email and per IP (Redis), timing-equalised
  for unknown emails, 7-day sessions.
- **Review**: approve/reject is atomic, so two reviewers can't both decide
  the same invoice; corrections and key actions go to the audit log.
- **Worker**: retries are idempotent (line items replaced, not duplicated),
  and an invoice is only marked FAILED after the final attempt.
- **Billing**: the plan is derived from the Stripe subscription's price, and
  redirect URLs come from `APP_URL`, not the request's Origin header.

## Getting started

```bash
cp .env.example .env
docker compose up -d          # postgres + redis
npm install
npm run db:generate
npm run db:migrate
npm run db:seed   # creates demo org + owner@demo.co / password123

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
  `QBO_REDIRECT_URI` from an Intuit developer app. The OAuth connection is
  complete; pushing approved invoices as bills (`pushInvoiceToQuickBooks`)
  is implemented but not yet triggered automatically.

## Testing

```bash
npm run test
```

Covers confidence-based routing, the pre-approval validation checks, vendor
key normalization, webhook URL safety (SSRF), and webhook signature
verification.

After pulling, apply the new migration with `npm run db:migrate`.
