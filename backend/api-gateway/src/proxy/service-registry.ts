export interface ServiceDef {
  name: string;
  upstream: string;
  pathPrefix: string;
  public?: boolean;
}

export function buildRegistry(): ServiceDef[] {
  const svc = (name: string, envVar: string, defaultPort: number, pathPrefix: string, isPublic = false): ServiceDef => ({
    name,
    upstream: process.env[envVar] ?? `http://${name}:${defaultPort}`,
    pathPrefix,
    public: isPublic,
  });

  return [
    svc('auth-service',                'AUTH_SERVICE_URL',                 8081, '/auth',        true),
    svc('project-service',             'PROJECT_SERVICE_URL',              8090, '/projects'),
    svc('connector-service',           'CONNECTOR_SERVICE_URL',            8082, '/connectors'),
    svc('ingestion-service',           'INGESTION_SERVICE_URL',            8083, '/ingestion'),
    svc('metadata-service',            'METADATA_SERVICE_URL',             8085, '/datasets'),
    svc('compute-service',             'COMPUTE_SERVICE_URL',              8095, '/compute'),
    svc('orchestration-service',       'ORCHESTRATION_SERVICE_URL',        8084, '/flows'),
    svc('recipe-execution-service',    'RECIPE_EXECUTION_SERVICE_URL',     8086, '/recipes'),
    svc('notebook-execution-service',  'NOTEBOOK_EXECUTION_SERVICE_URL',   8087, '/notebooks'),
    svc('catalog-service',             'CATALOG_SERVICE_URL',              8096, '/catalog'),
    svc('governance-service',          'GOVERNANCE_SERVICE_URL',           8097, '/governance'),
    svc('ai-service',                  'AI_SERVICE_URL',                   8098, '/ai'),
    svc('storage-delivery-service',    'STORAGE_DELIVERY_SERVICE_URL',     8088, '/storage'),
    svc('notification-service',        'NOTIFICATION_SERVICE_URL',         8089, '/notifications'),
  ];
}
