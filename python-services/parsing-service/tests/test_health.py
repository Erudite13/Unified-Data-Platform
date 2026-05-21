from fastapi.testclient import TestClient
from app.main import app
client = TestClient(app)
def test_health():
    res = client.get('/health')
    assert res.status_code == 200
    assert res.json()['success'] is True
def test_process():
    res = client.post('/process', json={'datasetId': 'ds1', 'rows': [{'A': 1}, {'A': None}]})
    assert res.status_code == 200
    assert 'event' in res.json()['data']
