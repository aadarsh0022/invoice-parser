import "./loadEnv";
import { Worker, type Job } from "bullmq";
import { getRedisConnection, INVOICE_PROCESSING_QUEUE, type InvoiceProcessingJobData } from "./queue";
import { processInvoiceJob } from "./processInvoice";

const worker = new Worker<InvoiceProcessingJobData>(
  INVOICE_PROCESSING_QUEUE,
  async (job: Job<InvoiceProcessingJobData>) => {
    console.log(`[worker] processing invoice ${job.data.invoiceId} (attempt ${job.attemptsMade + 1})`);
    const maxAttempts = job.opts.attempts ?? 1;
    await processInvoiceJob(job.data, { isFinalAttempt: job.attemptsMade + 1 >= maxAttempts });
  },
  { connection: getRedisConnection(), concurrency: 5 }
);

worker.on("completed", (job) => {
  console.log(`[worker] completed invoice ${job.data.invoiceId}`);
});

worker.on("failed", (job, err) => {
  console.error(`[worker] failed invoice ${job?.data.invoiceId}:`, err.message);
});

console.log("[worker] invoice processing worker started, waiting for jobs...");

// Finish in-flight jobs before exiting so invoices aren't left half-processed.
async function shutdown(signal: string) {
  console.log(`[worker] ${signal} received, closing...`);
  await worker.close();
  process.exit(0);
}
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
