import { prisma } from "@invoice-parser/db";
import { requireTenantContext, hasRole } from "@/lib/tenant";
import { PageHeader } from "@/components/PageHeader";
import { WebhookSection } from "@/components/settings/WebhookSection";
import { BillingSection } from "@/components/settings/BillingSection";
import { IntegrationsSection } from "@/components/settings/IntegrationsSection";

export default async function SettingsPage() {
  const ctx = await requireTenantContext();
  const isAdmin = hasRole(ctx, "ADMIN");

  const [org, webhooks, qboConnection] = await Promise.all([
    prisma.organization.findUniqueOrThrow({ where: { id: ctx.organizationId } }),
    // Never select the signing secret here: this data is sent to the browser.
    isAdmin
      ? prisma.webhookSubscription.findMany({
          where: { organizationId: ctx.organizationId },
          select: { id: true, url: true, events: true, isActive: true },
          orderBy: { createdAt: "asc" },
        })
      : Promise.resolve([]),
    prisma.quickBooksConnection.findUnique({
      where: { organizationId: ctx.organizationId },
      select: { id: true },
    }),
  ]);

  return (
    <div className="max-w-3xl">
      <PageHeader title="Settings" description={`${org.name} · ${org.plan} plan`} />

      <div className="space-y-6">
        <BillingSection
          plan={org.plan}
          subscriptionStatus={org.subscriptionStatus}
          canManage={hasRole(ctx, "OWNER")}
        />
        <IntegrationsSection connected={Boolean(qboConnection)} canManage={isAdmin} />
        {isAdmin && <WebhookSection webhooks={webhooks} />}
      </div>
    </div>
  );
}
