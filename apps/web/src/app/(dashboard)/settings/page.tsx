import { prisma } from "@invoice-parser/db";
import { requireTenantContext } from "@/lib/tenant";
import { PageHeader } from "@/components/PageHeader";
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
    <div className="max-w-3xl">
      <PageHeader title="Settings" description={`${org.name} · ${org.plan} plan`} />

      <div className="space-y-6">
        <BillingSection plan={org.plan} subscriptionStatus={org.subscriptionStatus} />
        <IntegrationsSection connected={Boolean(qboConnection)} />
        <WebhookSection webhooks={webhooks} />
      </div>
    </div>
  );
}
