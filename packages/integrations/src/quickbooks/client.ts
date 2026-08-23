import type { Invoice, InvoiceLineItem } from "@invoice-parser/db";

const QBO_API_BASE = process.env.QBO_ENVIRONMENT === "production"
  ? "https://quickbooks.api.intuit.com"
  : "https://sandbox-quickbooks.api.intuit.com";

/**
 * Pushes an approved invoice into QuickBooks Online as a Bill. Maps our
 * normalized invoice + line items onto QBO's Bill resource shape. Requires
 * a valid access token + realmId from the OAuth flow in ./oauth.ts.
 */
export async function pushInvoiceToQuickBooks(
  invoice: Invoice & { lineItems: InvoiceLineItem[] },
  auth: { accessToken: string; realmId: string }
): Promise<{ id: string }> {
  const bill = {
    VendorRef: { name: invoice.vendorId ?? "Unknown Vendor" },
    Line: invoice.lineItems.map((item) => ({
      Amount: item.amount ? Number(item.amount) : 0,
      DetailType: "AccountBasedExpenseLineDetail",
      Description: item.description,
      AccountBasedExpenseLineDetail: {
        AccountRef: { name: "Uncategorized Expense" },
      },
    })),
    TxnDate: invoice.invoiceDate?.toISOString().slice(0, 10),
    DueDate: invoice.dueDate?.toISOString().slice(0, 10),
    DocNumber: invoice.invoiceNumber ?? undefined,
    CurrencyRef: { value: invoice.currency ?? "USD" },
  };

  const res = await fetch(`${QBO_API_BASE}/v3/company/${auth.realmId}/bill`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${auth.accessToken}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(bill),
  });

  if (!res.ok) {
    throw new Error(`QuickBooks bill creation failed: ${res.status} ${await res.text()}`);
  }

  const data = (await res.json()) as { Bill: { Id: string } };
  return { id: data.Bill.Id };
}
