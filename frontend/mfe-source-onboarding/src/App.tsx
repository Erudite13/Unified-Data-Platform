import React, { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Card, CardContent, Chip, CircularProgress, Dialog,
  DialogActions, DialogContent, DialogTitle, Grid, MenuItem, Select, Stack,
  Tab, Tabs, TextField, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import StorageIcon from '@mui/icons-material/Storage';
import { AgGridReact } from 'ag-grid-react';
import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-quartz.css';

const API = typeof window !== 'undefined' ? (window as any).__ENV_API_URL || 'http://localhost:8080' : 'http://localhost:8080';
function getToken() { try { return JSON.parse(localStorage.getItem('udp-auth') || '{}').state?.token; } catch { return null; } }

const CONNECTOR_TYPES = ['postgresql', 'mysql', 's3', 'csv', 'rest_api'];

const CONFIG_FIELDS: Record<string, {key: string, label: string, type?: string}[]> = {
  postgresql: [{ key:'host',label:'Host'},{key:'port',label:'Port'},{key:'database',label:'Database'},{key:'user',label:'User'},{key:'password',label:'Password',type:'password'}],
  mysql: [{key:'host',label:'Host'},{key:'port',label:'Port'},{key:'database',label:'Database'},{key:'user',label:'User'},{key:'password',label:'Password',type:'password'}],
  s3: [{key:'bucket',label:'Bucket'},{key:'region',label:'Region'},{key:'accessKeyId',label:'Access Key ID'},{key:'secretAccessKey',label:'Secret Access Key',type:'password'},{key:'endpoint',label:'Endpoint (MinIO)'}],
  csv: [{key:'path',label:'File path or URL'}],
  rest_api: [{key:'baseUrl',label:'Base URL'},{key:'apiKey',label:'API Key',type:'password'}],
};

export default function SourceOnboardingApp() {
  const [connectors, setConnectors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState('postgresql');
  const [config, setConfig] = useState<Record<string,string>>({});
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState<string|null>(null);
  const [testResult, setTestResult] = useState<Record<string,any>>({});
  const [browseData, setBrowseData] = useState<any[]>([]);
  const [browseId, setBrowseId] = useState<string|null>(null);
  const [browsing, setBrowsing] = useState(false);

  const token = getToken();
  const headers: Record<string,string> = { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };

  const loadConnectors = () => {
    setLoading(true);
    fetch(`${API}/connectors`, { headers }).then(r=>r.json()).then(d=>setConnectors(d.data||[])).catch(()=>{}).finally(()=>setLoading(false));
  };

  useEffect(() => { loadConnectors(); }, []);

  const handleCreate = async () => {
    if (!name) return; setSaving(true);
    try {
      await fetch(`${API}/connectors`, { method:'POST', headers, body: JSON.stringify({ name, type, config }) });
      setCreateOpen(false); setName(''); setConfig({}); loadConnectors();
    } catch {} finally { setSaving(false); }
  };

  const handleTest = async (id: string) => {
    setTesting(id);
    try {
      const r = await fetch(`${API}/connectors/${id}/test`, { method:'POST', headers });
      const d = await r.json();
      setTestResult(prev => ({ ...prev, [id]: d.data || d }));
    } catch (e: any) {
      setTestResult(prev => ({ ...prev, [id]: { ok: false, error: String(e.message) } }));
    } finally { setTesting(null); }
  };

  const handleBrowse = async (id: string) => {
    setBrowsing(true); setBrowseId(id); setBrowseData([]);
    try {
      const r = await fetch(`${API}/connectors/${id}/browse`, { headers });
      const d = await r.json();
      setBrowseData(d.data || []);
    } catch {} finally { setBrowsing(false); }
  };

  const fields = CONFIG_FIELDS[type] || [];

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h5" fontWeight={700}>Data Sources</Typography>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setCreateOpen(true)}>Add Connector</Button>
      </Stack>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab label="Connectors" />
        <Tab label="Browse" disabled={!browseId} />
      </Tabs>

      {tab === 0 && (
        loading ? <Box sx={{ display:'flex',justifyContent:'center',mt:4 }}><CircularProgress /></Box> :
        <Grid container spacing={2}>
          {connectors.map((c) => {
            const result = testResult[c.id];
            return (
              <Grid item xs={12} sm={6} md={4} key={c.id}>
                <Card variant="outlined">
                  <CardContent>
                    <Stack direction="row" alignItems="center" spacing={1} mb={1}>
                      <StorageIcon color="primary" fontSize="small" />
                      <Typography variant="subtitle1" fontWeight={600}>{c.name}</Typography>
                      <Chip label={c.type} size="small" />
                    </Stack>
                    {result && (
                      <Alert severity={result.ok ? 'success' : 'error'} sx={{ mb: 1, py: 0 }}>
                        {result.ok ? `Connected (${result.latencyMs}ms)` : result.error}
                      </Alert>
                    )}
                    <Stack direction="row" spacing={1} mt={1}>
                      <Button size="small" variant="outlined" onClick={() => handleTest(c.id)} disabled={testing === c.id}>
                        {testing === c.id ? <CircularProgress size={14} /> : 'Test'}
                      </Button>
                      <Button size="small" variant="outlined" onClick={() => { handleBrowse(c.id); setTab(1); }}>Browse</Button>
                    </Stack>
                  </CardContent>
                </Card>
              </Grid>
            );
          })}
          {connectors.length === 0 && (
            <Grid item xs={12}>
              <Box sx={{ textAlign:'center', py:8 }}>
                <StorageIcon sx={{ fontSize:64, color:'text.disabled', mb:2 }} />
                <Typography color="text.secondary">No connectors yet.</Typography>
              </Box>
            </Grid>
          )}
        </Grid>
      )}

      {tab === 1 && (
        <Box sx={{ height: 400 }}>
          {browsing ? <Box sx={{ display:'flex',justifyContent:'center',mt:4 }}><CircularProgress /></Box> :
            <Box className="ag-theme-quartz" sx={{ height:'100%' }}>
              <AgGridReact
                rowData={browseData}
                columnDefs={[
                  { field: 'name', headerName: 'Name', flex: 2, filter: true },
                  { field: 'type', headerName: 'Type', width: 100 },
                  { field: 'rowCount', headerName: 'Rows', width: 120 },
                ]}
              />
            </Box>
          }
        </Box>
      )}

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Add Connector</DialogTitle>
        <DialogContent sx={{ display:'flex', flexDirection:'column', gap:2, pt:'16px !important' }}>
          <TextField label="Connector name" value={name} onChange={e=>setName(e.target.value)} size="small" autoFocus />
          <Select value={type} onChange={e=>{ setType(e.target.value); setConfig({}); }} size="small">
            {CONNECTOR_TYPES.map(t => <MenuItem key={t} value={t}>{t}</MenuItem>)}
          </Select>
          {fields.map(f => (
            <TextField key={f.key} label={f.label} type={f.type||'text'} size="small"
              value={config[f.key]||''} onChange={e=>setConfig(prev=>({...prev,[f.key]:e.target.value}))} />
          ))}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreate} disabled={saving||!name}>
            {saving ? <CircularProgress size={18} /> : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
