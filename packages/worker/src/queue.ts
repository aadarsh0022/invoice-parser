import { Queue } from "bullmq";
import IORedis from "ioredis";

export const INVOICE_PROCESSING_QUEUE = "invoice-processing";

export function getRedisConnection() {
  return new IORedis(process.env.REDIS_URL ?? "redis://localhost:6379", {
    maxRetriesPerRequest: null,
  });
}

let _queue: Queue | null = null;

export function getInvoiceQueue(): Queue {
  if (!_queue) {
    _queue = new Queue(INVOICE_PROCESSING_QUEUE, { connection: getRedisConnection() });
  }
  return _queue;
}

export interface InvoiceProcessingJobData {
  invoiceId: string;
  organizationId: string;
}

export async function enqueueInvoiceProcessing(data: InvoiceProcessingJobData) {
  const queue = getInvoiceQueue();
  return queue.add("process-invoice", data, {
    attempts: 3,
    backoff: { type: "exponential", delay: 5000 },
    removeOnComplete: 500,
    removeOnFail: 1000,
  });
}
