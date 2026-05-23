import { Injectable, Inject } from '@nestjs/common';
import { randomUUID } from 'crypto';
import Redis from 'ioredis';
import { REDIS_CLIENT } from '../db/db.module';
import { log } from '@udp/sdk';

export type SparkJobType = 'ingest_to_bronze' | 'bronze_to_silver' | 'silver_to_gold';

export interface SparkJobStatus {
  jobId: string;
  submissionId?: string;
  status: 'queued' | 'running' | 'succeeded' | 'failed';
  startedAt: string;
  finishedAt?: string;
  error?: string;
}

@Injectable()
export class SparkService {
  private readonly restUrl: string;

  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {
    this.restUrl = process.env.SPARK_REST_URL ?? 'http://spark-master:6066';
  }

  async submitJob(
    orgId: string,
    projectId: string,
    datasetId: string,
    jobType: SparkJobType,
  ): Promise<SparkJobStatus> {
    const jobId = randomUUID();
    const workerJar = process.env.SPARK_WORKER_JAR ?? '/opt/spark-workers/spark-delta-worker.jar';
    const masterUrl = process.env.SPARK_MASTER_URL ?? 'spark://spark-master:7077';

    const body = {
      action: 'CreateSubmissionRequest',
      appResource: workerJar,
      clientSparkVersion: '3.5.0',
      mainClass: `workers.${jobType}`,
      environmentVariables: {
        SPARK_ENV_LOADED: '1',
      },
      sparkProperties: {
        'spark.master': masterUrl,
        'spark.app.name': `udp-${jobType}-${datasetId.slice(0, 8)}`,
        'spark.jars': workerJar,
        'spark.driver.extraJavaOptions': `-Dorg.id=${orgId} -Dproject.id=${projectId} -Ddataset.id=${datasetId} -Djob.type=${jobType}`,
        'spark.executor.memory': '1g',
        'spark.driver.memory': '512m',
      },
      appArgs: [orgId, projectId, datasetId, jobType],
    };

    const status: SparkJobStatus = {
      jobId,
      status: 'queued',
      startedAt: new Date().toISOString(),
    };

    try {
      const res = await fetch(`${this.restUrl}/v1/submissions/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
      });
      if (res.ok) {
        const data = (await res.json()) as any;
        status.submissionId = data.submissionId;
        status.status = 'running';
      } else {
        status.status = 'failed';
        status.error = `Spark REST returned ${res.status}`;
      }
    } catch (e: any) {
      // Spark not available in dev — mark as queued
      status.error = String(e?.message ?? e);
      log('compute-service', 'warn', 'spark_submit_failed', { jobId, error: status.error });
    }

    await this.redis.setex(`spark:job:${jobId}`, 3600, JSON.stringify(status));
    return status;
  }

  async getJobStatus(jobId: string): Promise<SparkJobStatus | null> {
    const cached = await this.redis.get(`spark:job:${jobId}`);
    if (!cached) return null;
    const status: SparkJobStatus = JSON.parse(cached);

    // Poll Spark REST if we have a submissionId and status is still running
    if (status.submissionId && status.status === 'running') {
      try {
        const res = await fetch(`${this.restUrl}/v1/submissions/status/${status.submissionId}`, {
          signal: AbortSignal.timeout(5_000),
        });
        if (res.ok) {
          const data = (await res.json()) as any;
          const sparkState: string = data.driverState ?? '';
          if (sparkState === 'FINISHED') {
            status.status = 'succeeded';
            status.finishedAt = new Date().toISOString();
          } else if (['ERROR', 'FAILED', 'KILLED'].includes(sparkState)) {
            status.status = 'failed';
            status.finishedAt = new Date().toISOString();
            status.error = data.message;
          }
          await this.redis.setex(`spark:job:${jobId}`, 3600, JSON.stringify(status));
        }
      } catch {
        // ignore transient failures
      }
    }
    return status;
  }
}
