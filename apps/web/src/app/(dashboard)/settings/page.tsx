import { prisma } from "@invoice-parser/db";
import { requireTenantContext } from "@/lib/tenant";
import { WebhookSection } from "@/components/settings/WebhookSection";
import { BillingSection } from "@/components/settings/BillingSection";
import { IntegrationsSection } from "@/components/settings/IntegrationsSection";

export default async function SettingsPage() {
  const ctx = await requireTenantContext();

  const [org, webhooks, qboConnection] = await Promise.all([
    prisma.organization.findUniqueOrThrow({ where: { id: ctx.organizationId } }),
    prisma.webhookSubscription.findMany({ where: { organizationId: ctx.organizationId } }),
    prisma.quickBooksConnection.findUnique({ where: { organizationId: ctx.organizationId } }),
  ]);

  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <h1 className="mb-1 text-2xl font-semibold text-slate-900">Settings</h1>
        <p className="text-sm text-slate-500">{org.name} - plan {org.plan}</p>
      </div>

      <BillingSection plan={org.plan} subscriptionStatus={org.subscriptionStatus} />
      <IntegrationsSection connected={Boolean(qboConnection)} />
      <WebhookSection webhooks={webhooks} />
    </div>
  );
}
