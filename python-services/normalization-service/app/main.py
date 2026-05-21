from __future__ import annotations
import json, uuid, logging
from datetime import datetime, timezone
from typing import Any
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
logging.basicConfig(level=logging.INFO, format='%(message)s')
SERVICE = 'normalization-service'
NEXT_EVENT = 'dataset.normalized'
app = FastAPI(title=f'{SERVICE} API', version='0.1.0')
class ApiEnvelope(BaseModel):
    success: bool
    data: Any | None = None
    error: dict[str, Any] | None = None
    correlationId: str = Field(default_factory=lambda: str(uuid.uuid4()))
class DatasetRequest(BaseModel):
    tenantId: str = 'local'
    projectId: str = 'default'
    datasetId: str
    jobId: str = Field(default_factory=lambda: str(uuid.uuid4()))
    rows: list[dict[str, Any]] = []
    options: dict[str, Any] = {}
def envelope(data: Any, correlation_id: str | None = None) -> ApiEnvelope:
    return ApiEnvelope(success=True, data=data, correlationId=correlation_id or str(uuid.uuid4()))
def log(message: str, **meta: Any) -> None:
    logging.info(json.dumps({'ts': datetime.now(timezone.utc).isoformat(), 'service': SERVICE, 'message': message, **meta}))
@app.get('/health')
def health(): return envelope({'service': SERVICE, 'status': 'healthy'})
@app.get('/ready')
def ready(): return envelope({'service': SERVICE, 'status': 'ready'})
@app.post('/process')
def process(req: DatasetRequest):
    if not req.datasetId: raise HTTPException(status_code=400, detail='datasetId is required')
    rows = req.rows or [{'order_id': 'A-100', 'amount': 42.2, 'region': 'West'}, {'order_id': 'A-101', 'amount': None, 'region': 'East'}]
    result = transform(rows, req.options)
    event = {'eventId': str(uuid.uuid4()), 'eventType': NEXT_EVENT, 'correlationId': str(uuid.uuid4()), 'tenantId': req.tenantId, 'projectId': req.projectId, 'datasetId': req.datasetId, 'jobId': req.jobId, 'timestamp': datetime.now(timezone.utc).isoformat(), 'producer': SERVICE, 'payload': result, 'error': None}
    log('processed_dataset', datasetId=req.datasetId, eventType=NEXT_EVENT)
    return envelope({'result': result, 'event': event})
def transform(rows: list[dict[str, Any]], options: dict[str, Any]) -> dict[str, Any]:
    if SERVICE == 'parsing-service':
        columns = sorted({key for row in rows for key in row.keys()})
        schema = [{'name': c, 'type': infer_type([row.get(c) for row in rows]), 'nullable': any(row.get(c) is None for row in rows)} for c in columns]
        return {'rowCount': len(rows), 'columns': schema, 'artifactKey': f'parsed/{uuid.uuid4()}.json'}
    if SERVICE == 'quality-service':
        keys = sorted({key for row in rows for key in row.keys()})
        missing = {k: sum(1 for row in rows if row.get(k) is None) for k in keys}
        duplicate_rows = len(rows) - len({json.dumps(r, sort_keys=True) for r in rows})
        return {'rowCount': len(rows), 'missingByColumn': missing, 'duplicateRows': duplicate_rows, 'passed': True}
    if SERVICE == 'normalization-service':
        normalized = [{normalize_key(k): v for k, v in row.items()} for row in rows]
        return {'rowCount': len(normalized), 'rows': normalized[:50], 'artifactKey': f'normalized/{uuid.uuid4()}.json'}
    keys = sorted({key for row in rows for key in row.keys()})
    missing = {k: sum(1 for row in rows if row.get(k) is None) for k in keys}
    numeric_columns = [k for k in keys if any(isinstance(row.get(k), (int, float)) for row in rows)]
    histograms = {k: [{'bucket': 'non_null', 'count': sum(1 for row in rows if row.get(k) is not None)}] for k in numeric_columns}
    return {'rowCount': len(rows), 'columnCount': len(keys), 'histograms': histograms, 'correlations': [], 'missingByColumn': missing}
def infer_type(values: list[Any]) -> str:
    non_null = [v for v in values if v is not None]
    if not non_null: return 'string'
    if all(isinstance(v, bool) for v in non_null): return 'boolean'
    if all(isinstance(v, (int, float)) for v in non_null): return 'number'
    return 'string'
def normalize_key(key: str) -> str:
    return ''.join(ch.lower() if ch.isalnum() else '_' for ch in key).strip('_')
