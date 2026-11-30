// File: server/utils/forms/email-queue.ts

/**
 * Antrean latar belakang terbatas untuk pengiriman email konfirmasi & render PNG
 * agar POST /submit langsung mengembalikan E-Tiket ke layar siswa (<100ms) tanpa
 * terhambat timeout SMTP (18 detik) atau saturasi CPU.
 */

type QueuedEmailJob = {
  id: string;
  run: () => Promise<boolean>;
  attempts: number;
  maxAttempts: number;
};

const MAX_CONCURRENT_JOBS = 2;
const MAX_QUEUE_LENGTH = 500;
const RETRY_DELAY_MS = 3_500;

const queue: QueuedEmailJob[] = [];
let activeCount = 0;
const retryTimers = new Set<ReturnType<typeof setTimeout>>();

function pumpQueue(): void {
  while (activeCount < MAX_CONCURRENT_JOBS && queue.length > 0) {
    const job = queue.shift()!;
    activeCount += 1;

    void (async () => {
      try {
        const ok = await job.run();
        if (!ok && job.attempts + 1 < job.maxAttempts) {
          const nextJob: QueuedEmailJob = {
            ...job,
            attempts: job.attempts + 1,
          };
          const timer = setTimeout(() => {
            retryTimers.delete(timer);
            if (queue.length < MAX_QUEUE_LENGTH) {
              queue.push(nextJob);
              pumpQueue();
            }
          }, RETRY_DELAY_MS * (job.attempts + 1));
          if (typeof timer.unref === "function") timer.unref();
          retryTimers.add(timer);
        }
      } catch (err) {
        console.error(
          `Job email latar belakang (${job.id}) gagal:`,
          (err as Error).message,
        );
      } finally {
        activeCount = Math.max(0, activeCount - 1);
        pumpQueue();
      }
    })();
  }
}

export function enqueueConfirmationEmailJob(
  id: string,
  run: () => Promise<boolean>,
  options: { maxAttempts?: number } = {},
): boolean {
  if (queue.length >= MAX_QUEUE_LENGTH) {
    console.error(`Antrean email penuh (${MAX_QUEUE_LENGTH}); job ${id} dilewati.`);
    return false;
  }

  queue.push({
    id,
    run,
    attempts: 0,
    maxAttempts: Math.max(1, Math.min(3, options.maxAttempts ?? 2)),
  });
  pumpQueue();
  return true;
}

export function getEmailQueueStats(): { active: number; queued: number } {
  return { active: activeCount, queued: queue.length };
}
