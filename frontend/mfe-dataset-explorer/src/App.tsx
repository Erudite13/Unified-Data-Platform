import React, { useEffect, useState } from 'react';
import {
  Box, Button, Card, CardContent, Chip, CircularProgress, Divider, Grid,
  List, ListItem, ListItemText, Stack, Tab, Tabs, Typography,
} from '@mui/material';
import StorageIcon from '@mui/icons-material/Storage';
import TimelineIcon from '@mui/icons-material/Timeline';
import BarChartIcon from '@mui/icons-material/BarChart';
import { AgGridReact } from 'ag-grid-react';
import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-quartz.css';

const API = typeof window !== 'undefined' ? (window as any).__ENV_API_URL || 'http://localhost:8080' : 'http://localhost:8080';
function getToken() { try { return JSON.parse(localStorage.getItem('udp-auth') || '{}').state?.token; } catch { return null; } }

const LAYER_COLOR: Record<string, string> = { bronze: '#b45309', silver: '#6b7280', gold: '#d97706' };

export default function DatasetExplorerApp() {
  const [datasets, setDatasets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<any>(null);
  const [tab, setTab] = useState(0);
  const [previewRows, setPreviewRows] = useState<any[]>([]);
  const [previewCols, setPreviewCols] = useState<any[]>([]);
  const [lineage, setLineage] = useState<any>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const token = getToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };

  useEffect(() => {
    fetch(`${API}/datasets`, { headers }).then(r => r.json()).then(d => setDatasets(d.data || [])).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const handleSelect = async (ds: any) => {
    setSelected(ds); setTab(0); setLoadingDetail(true);
    try {
      // Preview via SQL Warehouse
      const r = await fetch(`${API}/compute/warehouse/execute`, {
        method: 'POST', headers,
        body: JSON.stringify({ sql: `SELECT * FROM ${ds.name} LIMIT 100` }),
      });
      const d = await r.json();
      const { columns: cols, rows } = d.data || {};
      if (cols && rows) {
        setPreviewCols(cols.map((c: string) => ({ field: c, headerName: c, resizable: true, sortable: true, filter: true })));
        setPreviewRows(rows.map((r: unknown[]) => Object.fromEntries(cols.map((c: string, i: number) => [c, r[i]]))));
      }
    } catch { setPreviewRows([]); setPreviewCols([]); } finally { setLoadingDetail(false); }

    try {
      const r = await fetch(`${API}/datasets/${ds.id}/lineage`, { headers });
      const d = await r.json();
      setLineage(d.data || null);
    } catch { setLineage(null); }
  };

  return (
    <Box>
      <Typography variant="h5" fontWeight={700} mb={3}>Datasets</Typography>
      <Grid container spacing={2}>
        <Grid item xs={12} md={4}>
          {loading ? <CircularProgress /> :
            <Stack spacing={1}>
              {datasets.map((ds) => (
                <Card key={ds.id} variant="outlined"
                  sx={{ cursor: 'pointer', borderColor: selected?.id === ds.id ? 'primary.main' : 'divider' }}
                  onClick={() => handleSelect(ds)}>
                  <CardContent sx={{ py: '8px !important', px: '12px !important' }}>
                    <Stack direction="row" alignItems="center" spacing={1}>
                      <StorageIcon fontSize="small" color="action" />
                      <Typography variant="subtitle2" sx={{ flex: 1 }}>{ds.name}</Typography>
                      <Chip label={ds.storage_layer || 'bronze'} size="small"
                        sx={{ bgcolor: LAYER_COLOR[ds.storage_layer] || '#b45309', color: 'white' }} />
                    </Stack>
                    {ds.row_count && <Typography variant="caption" color="text.secondary">{ds.row_count.toLocaleString()} rows</Typography>}
                  </CardContent>
                </Card>
              ))}
              {datasets.length === 0 && <Typography color="text.secondary" variant="body2">No datasets yet.</Typography>}
            </Stack>
          }
        </Grid>

        <Grid item xs={12} md={8}>
          {selected ? (
            <Box>
              <Stack direction="row" alignItems="center" spacing={1} mb={2}>
                <Typography variant="h6">{selected.name}</Typography>
                <Chip label={selected.storage_layer} size="small" />
                <Chip label={`v${selected.version}`} size="small" variant="outlined" />
              </Stack>
              <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 1 }}>
                <Tab icon={<StorageIcon fontSize="small" />} label="Preview" iconPosition="start" />
                <Tab icon={<TimelineIcon fontSize="small" />} label="Lineage" iconPosition="start" />
                <Tab icon={<BarChartIcon fontSize="small" />} label="Schema" iconPosition="start" />
              </Tabs>

              {tab === 0 && (
                loadingDetail ? <CircularProgress /> :
                <Box className="ag-theme-quartz" sx={{ height: 400 }}>
                  {previewRows.length > 0
                    ? <AgGridReact rowData={previewRows} columnDefs={previewCols} />
                    : <Box sx={{ display:'flex',alignItems:'center',justifyContent:'center',height:'100%' }}>
                        <Typography color="text.secondary">No preview available (ClickHouse may be offline)</Typography>
                      </Box>
                  }
                </Box>
              )}

              {tab === 1 && lineage && (
                <Box>
                  {lineage.upstream?.length > 0 && (
                    <>
                      <Typography variant="caption" fontWeight={600} color="text.secondary">UPSTREAM</Typography>
                      <List dense>{lineage.upstream.map((e: any) => (
                        <ListItem key={e.id}><ListItemText primary={e.source_name} secondary={e.edge_type} /></ListItem>
                      ))}</List>
                    </>
                  )}
                  <Divider sx={{ my: 1 }} />
                  {lineage.downstream?.length > 0 && (
                    <>
                      <Typography variant="caption" fontWeight={600} color="text.secondary">DOWNSTREAM</Typography>
                      <List dense>{lineage.downstream.map((e: any) => (
                        <ListItem key={e.id}><ListItemText primary={e.target_name} secondary={e.edge_type} /></ListItem>
                      ))}</List>
                    </>
                  )}
                  {!lineage.upstream?.length && !lineage.downstream?.length && (
                    <Typography color="text.secondary" variant="body2">No lineage recorded yet.</Typography>
                  )}
                </Box>
              )}

              {tab === 2 && (
                <Box>
                  {selected.schema_json && Object.keys(selected.schema_json).length > 0 ? (
                    <List dense>
                      {Object.entries(selected.schema_json).map(([col, type]: [string, any]) => (
                        <ListItem key={col}>
                          <ListItemText primary={col} secondary={String(type)} />
                        </ListItem>
                      ))}
                    </List>
                  ) : <Typography color="text.secondary" variant="body2">No schema recorded.</Typography>}
                </Box>
              )}
            </Box>
          ) : (
            <Box sx={{ display:'flex',alignItems:'center',justifyContent:'center',height:300 }}>
              <Typography color="text.secondary">Select a dataset to explore</Typography>
            </Box>
          )}
        </Grid>
      </Grid>
    </Box>
  );
}
