import fs from 'node:fs';
const compose = fs.readFileSync(new URL('../../infrastructure/docker-compose.yml', import.meta.url), 'utf8');
const required = ['postgres','clickhouse','elasticsearch','rabbitmq','minio','redis','jupyter-kernel-gateway','api-gateway','auth-service','connector-service','ingestion-service','metadata-service','orchestration-service','recipe-execution-service','notebook-execution-service','storage-delivery-service','notification-service','parsing-service','quality-service','normalization-service','profiling-service','shell-app'];
const missing = required.filter((name) => !compose.includes(`${name}:`));
if (missing.length) { console.error(`Missing services: ${missing.join(', ')}`); process.exit(1); }
if ((compose.match(/healthcheck/g) || []).length < 20) { console.error('Compose must include healthchecks for platform services'); process.exit(1); }
console.log('docker-compose validation passed');
