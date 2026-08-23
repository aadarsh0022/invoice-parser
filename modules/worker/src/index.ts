import "./loadEnv";
import { Worker, type Job } from "bullmq";
import { getRedisConnection, INVOICE_PROCESSING_QUEUE, type InvoiceProcessingJobData } from "./queue";
import { processInvoiceJob } from "./processInvoice";

const worker = new Worker<InvoiceProcessingJobData>(
  INVOICE_PROCESSING_QUEUE,
  async (job: Job<InvoiceProcessingJobData>) => {
    console.log(`[worker] processing invoice ${job.data.invoiceId} (attempt ${job.attemptsMade + 1})`);
    await processInvoiceJob(job.data);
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
