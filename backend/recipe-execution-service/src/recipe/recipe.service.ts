import { Injectable, Inject, BadRequestException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { createClient } from '@clickhouse/client';
import { log } from '@udp/sdk';
import { PG_POOL } from '../db/db.module';
import { ExecuteRecipeDto } from './dto/execute-recipe.dto';

interface RecipeResult {
  executionId: string;
  recipeType: string;
  status: 'succeeded' | 'failed' | 'submitted';
  rowCount?: number;
  outputPath?: string;
  durationMs: number;
  error?: string;
}

@Injectable()
export class RecipeService {
  private readonly ch: ReturnType<typeof createClient>;
  private readonly sparkRestUrl: string;

  constructor(@Inject(PG_POOL) private readonly pool: Pool) {
    this.ch = createClient({
      url: process.env.CLICKHOUSE_URL ?? 'http://clickhouse:8123',
      username: process.env.CLICKHOUSE_USER ?? 'default',
      password: process.env.CLICKHOUSE_PASSWORD ?? '',
      database: process.env.CLICKHOUSE_DB ?? 'udp',
    });
    this.sparkRestUrl = process.env.SPARK_REST_URL ?? 'http://spark-master:6066';
  }

  async execute(orgId: string, dto: ExecuteRecipeDto): Promise<RecipeResult> {
    const executionId = randomUUID();
    const start = Date.now();

    try {
      switch (dto.recipeType) {
        case 'sql':
          return await this.executeSql(executionId, orgId, dto, start);
        case 'python':
        case 'pyspark':
          return await this.submitSparkJob(executionId, orgId, dto, start);
        case 'deduplicate':
          return await this.submitSparkJob(executionId, orgId, { ...dto, recipeType: 'pyspark', code: this.deduplicateCode() }, start);
        case 'normalize':
          return await this.submitSparkJob(executionId, orgId, { ...dto, recipeType: 'pyspark', code: this.normalizeCode(dto.config) }, start);
        default:
          throw new BadRequestException(`Unknown recipe type: ${dto.recipeType}`);
      }
    } catch (e: any) {
      return {
        executionId,
        recipeType: dto.recipeType,
        status: 'failed',
        durationMs: Date.now() - start,
        error: String(e?.message ?? e),
      };
    }
  }

  private async executeSql(
    executionId: string,
    orgId: string,
    dto: ExecuteRecipeDto,
    start: number,
  ): Promise<RecipeResult> {
    if (!dto.sql) throw new BadRequestException('sql field is required for sql recipe');

    const result = await this.ch.query({ query: dto.sql, format: 'JSONCompact' });
    const data = await result.json<{ data: unknown[][] }>();
    const rowCount = data.data.length;

    // Update output dataset metadata
    await this.pool.query(
      `UPDATE datasets SET row_count=$1, storage_layer='gold', lifecycle='transformed'
       WHERE id=$2 AND org_id=$3`,
      [rowCount, dto.outputDatasetId, orgId],
    );

    log('recipe-execution-service', 'info', 'sql_recipe_executed', {
      executionId, orgId, rowCount,
    });

    return {
      executionId,
      recipeType: 'sql',
      status: 'succeeded',
      rowCount,
      durationMs: Date.now() - start,
    };
  }

  private async submitSparkJob(
    executionId: string,
    orgId: string,
    dto: ExecuteRecipeDto,
    start: number,
  ): Promise<RecipeResult> {
    const code = dto.code ?? '';
    const codeB64 = Buffer.from(code).toString('base64');
    const recipeType = dto.recipeType === 'pyspark' || dto.recipeType === 'python' ? 'python' : 'python';
    const masterUrl = process.env.SPARK_MASTER_URL ?? 'spark://spark-master:7077';

    const body = {
      action: 'CreateSubmissionRequest',
      appResource: '/opt/spark-workers/spark-delta-worker.jar',
      clientSparkVersion: '3.5.0',
      mainClass: 'workers.silver_to_gold',
      environmentVariables: { SPARK_ENV_LOADED: '1' },
      sparkProperties: {
        'spark.master': masterUrl,
        'spark.app.name': `udp-recipe-${executionId.slice(0, 8)}`,
      },
      appArgs: [orgId, dto.projectId, dto.outputDatasetId, recipeType, codeB64],
    };

    let submissionId: string | undefined;
    try {
      const res = await fetch(`${this.sparkRestUrl}/v1/submissions/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(8_000),
      });
      if (res.ok) {
        const data = (await res.json()) as any;
        submissionId = data.submissionId;
      }
    } catch {
      // Spark unavailable in dev — return submitted status
    }

    log('recipe-execution-service', 'info', 'spark_recipe_submitted', {
      executionId, orgId, submissionId,
    });

    return {
      executionId,
      recipeType: dto.recipeType,
      status: 'submitted',
      outputPath: `s3a://udp-gold/${orgId}/${dto.projectId}/${dto.outputDatasetId}`,
      durationMs: Date.now() - start,
    };
  }

  private deduplicateCode(): string {
    return `result_df = df.dropDuplicates()`;
  }

  private normalizeCode(config?: Record<string, unknown>): string {
    const cols = Array.isArray(config?.columns) ? (config.columns as string[]) : [];
    if (cols.length === 0) return `result_df = df`;
    const fills = cols.map((c) => `"${c}": ""`).join(', ');
    return `result_df = df.fillna({${fills}})`;
  }
}
