import { Injectable } from '@nestjs/common';
import {
  S3Client,
  PutObjectCommand,
  HeadObjectCommand,
  GetObjectCommand,
} from '@aws-sdk/client-s3';

@Injectable()
export class MinioService {
  private readonly client: S3Client;
  private readonly bronze: string;

  constructor() {
    this.client = new S3Client({
      region: 'us-east-1',
      endpoint: process.env.MINIO_ENDPOINT ?? 'http://minio:9000',
      forcePathStyle: true,
      credentials: {
        accessKeyId: process.env.MINIO_ACCESS_KEY ?? 'minioadmin',
        secretAccessKey: process.env.MINIO_SECRET_KEY ?? 'minioadmin',
      },
    });
    this.bronze = process.env.MINIO_BUCKET_BRONZE ?? 'udp-bronze';
  }

  async uploadRaw(
    orgId: string,
    projectId: string,
    datasetId: string,
    filename: string,
    buffer: Buffer,
    contentType: string,
  ): Promise<string> {
    const key = `${orgId}/${projectId}/${datasetId}/v1/${filename}`;
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bronze,
        Key: key,
        Body: buffer,
        ContentType: contentType,
        Metadata: { orgId, projectId, datasetId, originalName: filename },
      }),
    );
    return `s3a://${this.bronze}/${key}`;
  }

  async objectExists(bucket: string, key: string): Promise<boolean> {
    try {
      await this.client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
      return true;
    } catch {
      return false;
    }
  }
}
