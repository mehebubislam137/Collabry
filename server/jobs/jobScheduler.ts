import crypto from 'crypto';

export type ScheduledJobStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'DEAD_LETTER';

export interface ScheduledJobRecord {
  id: string;
  jobType: string;
  idempotencyKey: string;
  payload: Record<string, unknown>;
  runAtMs: number;
  status: ScheduledJobStatus;
  attempts: number;
  maxAttempts: number;
  lastError?: string;
  completedAtMs?: number;
}

export interface DomainOutboxRecord {
  id: string;
  eventName: string;
  aggregateType: string;
  aggregateId: string;
  payload: Record<string, unknown>;
  processedAtMs?: number;
  createdAtMs: number;
}

export type JobHandler = (job: ScheduledJobRecord) => Promise<void> | void;
export type OutboxHandler = (event: DomainOutboxRecord) => Promise<void> | void;

export interface JobSchedulerContract {
  schedule(params: {
    jobType: string;
    idempotencyKey: string;
    payload: Record<string, unknown>;
    runAtMs: number;
    maxAttempts?: number;
  }): { job: ScheduledJobRecord; deduplicated: boolean };

  scheduleOfferExpiration(params: {
    applicationId: string;
    campaignId: string;
    offeredAtMs: number;
    confirmationWindowHours?: number;
  }): { job: ScheduledJobRecord; deduplicated: boolean };

  registerHandler(jobType: string, handler: JobHandler): void;
  runDueJobs(nowMs: number): Promise<{ processed: number; failed: number; deadLettered: number }>;
  listJobs(): ScheduledJobRecord[];
}

export interface OutboxDispatcherContract {
  enqueue(params: {
    eventName: string;
    aggregateType: string;
    aggregateId: string;
    payload: Record<string, unknown>;
    nowMs?: number;
  }): DomainOutboxRecord;

  registerSubscriber(eventName: string, handler: OutboxHandler): void;
  dispatchPending(nowMs?: number): Promise<{ dispatched: number }>;
  listEvents(): DomainOutboxRecord[];
}

/**
 * Deterministic in-memory implementation of the Postgres-backed ScheduledJob & DomainEventOutbox contract (ADR-002).
 * In production PostgreSQL mode, swap storage reads/writes with Prisma transactions + `FOR UPDATE SKIP LOCKED`.
 */
export class InMemoryPostgresJobScheduler implements JobSchedulerContract {
  private readonly jobsByIdempotencyKey = new Map<string, ScheduledJobRecord>();
  private readonly handlers = new Map<string, JobHandler>();

  schedule(params: {
    jobType: string;
    idempotencyKey: string;
    payload: Record<string, unknown>;
    runAtMs: number;
    maxAttempts?: number;
  }): { job: ScheduledJobRecord; deduplicated: boolean } {
    const existing = this.jobsByIdempotencyKey.get(params.idempotencyKey);
    if (existing) {
      return { job: existing, deduplicated: true };
    }

    const job: ScheduledJobRecord = {
      id: crypto.randomUUID(),
      jobType: params.jobType,
      idempotencyKey: params.idempotencyKey,
      payload: params.payload,
      runAtMs: params.runAtMs,
      status: 'PENDING',
      attempts: 0,
      maxAttempts: params.maxAttempts ?? 5,
    };

    this.jobsByIdempotencyKey.set(params.idempotencyKey, job);
    return { job, deduplicated: false };
  }

  scheduleOfferExpiration(params: {
    applicationId: string;
    campaignId: string;
    offeredAtMs: number;
    confirmationWindowHours?: number;
  }): { job: ScheduledJobRecord; deduplicated: boolean } {
    const hours = params.confirmationWindowHours ?? 72;
    const runAtMs = params.offeredAtMs + hours * 60 * 60 * 1000;
    return this.schedule({
      jobType: 'RECRUITMENT_OFFER_EXPIRE',
      idempotencyKey: `offer_expire:${params.applicationId}`,
      payload: {
        applicationId: params.applicationId,
        campaignId: params.campaignId,
      },
      runAtMs,
    });
  }

  registerHandler(jobType: string, handler: JobHandler): void {
    this.handlers.set(jobType, handler);
  }

  async runDueJobs(nowMs: number): Promise<{ processed: number; failed: number; deadLettered: number }> {
    let processed = 0;
    let failed = 0;
    let deadLettered = 0;

    for (const job of this.jobsByIdempotencyKey.values()) {
      if ((job.status !== 'PENDING' && job.status !== 'FAILED') || job.runAtMs > nowMs) {
        continue;
      }

      const handler = this.handlers.get(job.jobType);
      if (!handler) {
        continue;
      }

      job.status = 'RUNNING';
      job.attempts += 1;

      try {
        await handler(job);
        job.status = 'COMPLETED';
        job.completedAtMs = nowMs;
        job.lastError = undefined;
        processed += 1;
      } catch (err) {
        job.lastError = err instanceof Error ? err.message : 'Unknown job error';
        if (job.attempts >= job.maxAttempts) {
          job.status = 'DEAD_LETTER';
          deadLettered += 1;
        } else {
          job.status = 'FAILED';
          // Exponential retry backoff (1s, 2s, 4s, ...)
          job.runAtMs = nowMs + Math.pow(2, job.attempts - 1) * 1000;
          failed += 1;
        }
      }
    }

    return { processed, failed, deadLettered };
  }

  listJobs(): ScheduledJobRecord[] {
    return Array.from(this.jobsByIdempotencyKey.values());
  }
}

export class InMemoryOutboxDispatcher implements OutboxDispatcherContract {
  private readonly events: DomainOutboxRecord[] = [];
  private readonly subscribers = new Map<string, OutboxHandler[]>();

  enqueue(params: {
    eventName: string;
    aggregateType: string;
    aggregateId: string;
    payload: Record<string, unknown>;
    nowMs?: number;
  }): DomainOutboxRecord {
    const record: DomainOutboxRecord = {
      id: crypto.randomUUID(),
      eventName: params.eventName,
      aggregateType: params.aggregateType,
      aggregateId: params.aggregateId,
      payload: params.payload,
      createdAtMs: params.nowMs ?? Date.now(),
    };
    this.events.push(record);
    return record;
  }

  registerSubscriber(eventName: string, handler: OutboxHandler): void {
    const existing = this.subscribers.get(eventName) ?? [];
    existing.push(handler);
    this.subscribers.set(eventName, existing);
  }

  async dispatchPending(nowMs = Date.now()): Promise<{ dispatched: number }> {
    let dispatched = 0;
    for (const evt of this.events) {
      if (evt.processedAtMs !== undefined) continue;
      const handlers = this.subscribers.get(evt.eventName) ?? [];
      for (const handler of handlers) {
        await handler(evt);
      }
      evt.processedAtMs = nowMs;
      dispatched += 1;
    }
    return { dispatched };
  }

  listEvents(): DomainOutboxRecord[] {
    return [...this.events];
  }
}
