import React, { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Card, CardContent, Chip, CircularProgress, CssBaseline,
  Dialog, DialogActions, DialogContent, DialogTitle, FormControl, Grid,
  IconButton, InputLabel, MenuItem, Paper, Select, Stack, TextField,
  Toolbar, Tooltip, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import BarChartIcon from '@mui/icons-material/BarChart';
import ShowChartIcon from '@mui/icons-material/ShowChart';
import PieChartIcon from '@mui/icons-material/PieChart';
import TableChartIcon from '@mui/icons-material/TableChart';
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip as RechartsTip, Legend, ResponsiveContainer,
} from 'recharts';
import { AgGridReact } from 'ag-grid-react';
import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-alpine.css';

const API = (window as any).__ENV_API_URL || 'http://localhost:8080';
const token = () => {
  try { return JSON.parse(localStorage.getItem('udp-auth') || '{}').state?.token || ''; }
  catch { return ''; }
};
const hdrs = () => ({ Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' });

const COLORS = ['#1a56db', '#7c3aed', '#db2777', '#059669', '#d97706', '#dc2626', '#0891b2'];

type ChartType = 'bar' | 'line' | 'pie' | 'table';

interface Panel {
  id: string;
  title: string;
  chartType: ChartType;
  sql: string;
  data: any[];
  columns: string[];
  loading: boolean;
  error: string | null;
  xKey: string;
  yKey: string;
}

interface Dashboard {
  id: string;
  name: string;
  panels: Panel[];
}

interface Dataset { id: string; name: string; project_id: string; }
interface Project { id: string; name: string; }

interface Insight { type: string; severity: string; column?: string; message: string; recommendation: string; }

const CHART_ICONS: Record<ChartType, React.ReactNode> = {
  bar: <BarChartIcon fontSize="small" />,
  line: <ShowChartIcon fontSize="small" />,
  pie: <PieChartIcon fontSize="small" />,
  table: <TableChartIcon fontSize="small" />,
};

let panelCounter = 1;

export default function BiStudioApp() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState('');
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [selectedDataset, setSelectedDataset] = useState('');
  const [dashboards, setDashboards] = useState<Dashboard[]>([
    { id: 'default', name: 'My Dashboard', panels: [] },
  ]);
  const [activeDashboard, setActiveDashboard] = useState('default');
  const [newDashName, setNewDashName] = useState('');
  const [showNewDash, setShowNewDash] = useState(false);
  const [insights, setInsights] = useState<Insight[]>([]);
  const [insightLoading, setInsightLoading] = useState(false);
  const [insightError, setInsightError] = useState('');
  const [addPanelOpen, setAddPanelOpen] = useState(false);
  const [panelForm, setPanelForm] = useState({ title: '', chartType: 'bar' as ChartType, sql: '' });
  const [status, setStatus] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const dashboard = dashboards.find(d => d.id === activeDashboard)!;

  useEffect(() => {
    fetch(`${API}/projects`, { headers: hdrs() })
      .then(r => r.json()).then(d => setProjects(d.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedProject) return;
    fetch(`${API}/datasets?projectId=${selectedProject}`, { headers: hdrs() })
      .then(r => r.json()).then(d => setDatasets(d.data || [])).catch(() => {});
  }, [selectedProject]);

  function updateDashboardPanels(dashId: string, panels: Panel[]) {
    setDashboards(prev => prev.map(d => d.id === dashId ? { ...d, panels } : d));
  }

  async function executePanel(panel: Panel) {
    updateDashboardPanels(activeDashboard, dashboard.panels.map(p =>
      p.id === panel.id ? { ...p, loading: true, error: null } : p
    ));
    try {
      const resp = await fetch(`${API}/compute/warehouse/execute`, {
        method: 'POST', headers: hdrs(),
        body: JSON.stringify({ sql: panel.sql + ' LIMIT 500', projectId: selectedProject }),
      });
      const result = await resp.json();
      if (result.data?.columns && result.data?.rows) {
        const cols: string[] = result.data.columns;
        const rows = result.data.rows.map((r: any[]) => {
          const obj: any = {};
          cols.forEach((c, i) => { obj[c] = r[i]; });
          return obj;
        });
        updateDashboardPanels(activeDashboard, dashboard.panels.map(p =>
          p.id === panel.id ? {
            ...p, loading: false, data: rows, columns: cols,
            xKey: p.xKey || cols[0] || '',
            yKey: p.yKey || cols[1] || cols[0] || '',
          } : p
        ));
      } else {
        updateDashboardPanels(activeDashboard, dashboard.panels.map(p =>
          p.id === panel.id ? { ...p, loading: false, error: result.message || 'No data' } : p
        ));
      }
    } catch (e: any) {
      updateDashboardPanels(activeDashboard, dashboard.panels.map(p =>
        p.id === panel.id ? { ...p, loading: false, error: e.message } : p
      ));
    }
  }

  function addPanel() {
    const panel: Panel = {
      id: String(panelCounter++),
      title: panelForm.title || `Chart ${panelCounter}`,
      chartType: panelForm.chartType,
      sql: panelForm.sql,
      data: [], columns: [], loading: false, error: null,
      xKey: '', yKey: '',
    };
    const newPanels = [...dashboard.panels, panel];
    updateDashboardPanels(activeDashboard, newPanels);
    setAddPanelOpen(false);
    setPanelForm({ title: '', chartType: 'bar', sql: '' });
    setTimeout(() => executePanel(panel), 100);
  }

  function removePanel(id: string) {
    updateDashboardPanels(activeDashboard, dashboard.panels.filter(p => p.id !== id));
  }

  function updatePanelField(id: string, key: keyof Panel, value: any) {
    updateDashboardPanels(activeDashboard, dashboard.panels.map(p =>
      p.id === id ? { ...p, [key]: value } : p
    ));
  }

  async function getInsights() {
    if (!selectedDataset) { setInsightError('Select a dataset first.'); return; }
    setInsightLoading(true);
    setInsightError('');
    setInsights([]);
    try {
      const resp = await fetch(`${API}/ai/insights`, {
        method: 'POST', headers: hdrs(),
        body: JSON.stringify({ datasetId: selectedDataset }),
      });
      const data = await resp.json();
      setInsights(Array.isArray(data.data) ? data.data : []);
    } catch (e: any) {
      setInsightError(e.message);
    } finally {
      setInsightLoading(false);
    }
  }

  function createDashboard() {
    if (!newDashName.trim()) return;
    const id = `dash-${Date.now()}`;
    setDashboards(prev => [...prev, { id, name: newDashName.trim(), panels: [] }]);
    setActiveDashboard(id);
    setNewDashName('');
    setShowNewDash(false);
  }

  function renderChart(panel: Panel) {
    if (panel.loading) return <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 200 }}><CircularProgress /></Box>;
    if (panel.error) return <Alert severity="error" sx={{ m: 1 }}>{panel.error}</Alert>;
    if (panel.data.length === 0) return <Box sx={{ p: 2, textAlign: 'center' }}><Typography color="text.secondary" variant="body2">No data. Click refresh to execute.</Typography></Box>;

    if (panel.chartType === 'table') {
      const colDefs = panel.columns.map(c => ({ field: c, headerName: c, flex: 1 }));
      return (
        <Box sx={{ height: 220 }} className="ag-theme-alpine">
          <AgGridReact rowData={panel.data} columnDefs={colDefs} getRowId={r => JSON.stringify(r.data)} domLayout="normal" style={{ height: '100%' }} />
        </Box>
      );
    }

    const numericKeys = panel.columns.filter(c => typeof panel.data[0]?.[c] === 'number' || !isNaN(Number(panel.data[0]?.[c])));
    const xKey = panel.xKey || panel.columns[0] || '';
    const yKey = panel.yKey || numericKeys[0] || panel.columns[1] || panel.columns[0] || '';

    if (panel.chartType === 'pie') {
      const pieData = panel.data.slice(0, 8).map(r => ({ name: String(r[xKey]), value: Number(r[yKey]) || 0 }));
      return (
        <ResponsiveContainer width="100%" height={220}>
          <PieChart>
            <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
              {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Pie>
            <RechartsTip />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      );
    }

    if (panel.chartType === 'line') {
      return (
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={panel.data}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey={xKey} tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <RechartsTip />
            <Legend />
            <Line type="monotone" dataKey={yKey} stroke="#1a56db" dot={false} />
          </LineChart>
        </ResponsiveContainer>
      );
    }

    return (
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={panel.data}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey={xKey} tick={{ fontSize: 11 }} />
          <YAxis tick={{ fontSize: 11 }} />
          <RechartsTip />
          <Legend />
          <Bar dataKey={yKey} fill="#1a56db" />
        </BarChart>
      </ResponsiveContainer>
    );
  }

  const severityColor = (s: string) => s === 'critical' ? 'error' : s === 'warning' ? 'warning' : 'info';

  return (
    <>
      <CssBaseline />
      <Box sx={{ display: 'flex', flexDirection: 'column', height: '100vh', bgcolor: '#f5f5f5' }}>
        {/* Top bar */}
        <Paper elevation={1} sx={{ px: 2, py: 0.5 }}>
          <Toolbar disableGutters sx={{ gap: 2, minHeight: '48px !important' }}>
            <Typography variant="h6" sx={{ flex: 1 }}>BI Studio</Typography>
            <FormControl size="small" sx={{ minWidth: 140 }}>
              <InputLabel>Project</InputLabel>
              <Select value={selectedProject} label="Project" onChange={e => setSelectedProject(e.target.value)}>
                {projects.map(p => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 160 }} disabled={!selectedProject}>
              <InputLabel>Dataset</InputLabel>
              <Select value={selectedDataset} label="Dataset" onChange={e => setSelectedDataset(e.target.value)}>
                {datasets.map(d => <MenuItem key={d.id} value={d.id}>{d.name}</MenuItem>)}
              </Select>
            </FormControl>
            <Button variant="outlined" size="small" startIcon={insightLoading ? <CircularProgress size={14} /> : <AutoAwesomeIcon />}
              onClick={getInsights} disabled={insightLoading || !selectedDataset}>
              AI Insights
            </Button>
          </Toolbar>
        </Paper>

        {status && <Alert severity={status.type} onClose={() => setStatus(null)} sx={{ mx: 2, mt: 1 }}>{status.msg}</Alert>}

        <Box sx={{ display: 'flex', flex: 1, overflow: 'hidden', p: 2, gap: 2 }}>
          {/* Left sidebar: dashboards list */}
          <Paper sx={{ width: 200, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <Box sx={{ p: 1.5, borderBottom: '1px solid #e0e0e0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Typography variant="subtitle2">Dashboards</Typography>
              <Tooltip title="New dashboard">
                <IconButton size="small" onClick={() => setShowNewDash(true)}><AddIcon fontSize="small" /></IconButton>
              </Tooltip>
            </Box>
            {showNewDash && (
              <Box sx={{ p: 1, borderBottom: '1px solid #e0e0e0' }}>
                <TextField size="small" placeholder="Dashboard name" fullWidth value={newDashName}
                  onChange={e => setNewDashName(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') createDashboard(); if (e.key === 'Escape') setShowNewDash(false); }}
                  autoFocus
                />
              </Box>
            )}
            <Box sx={{ flex: 1, overflow: 'auto' }}>
              {dashboards.map(d => (
                <Box key={d.id} onClick={() => setActiveDashboard(d.id)}
                  sx={{ px: 2, py: 1, cursor: 'pointer', bgcolor: d.id === activeDashboard ? 'action.selected' : 'transparent',
                    '&:hover': { bgcolor: 'action.hover' } }}>
                  <Typography variant="body2" noWrap>{d.name}</Typography>
                  <Typography variant="caption" color="text.secondary">{d.panels.length} panels</Typography>
                </Box>
              ))}
            </Box>
          </Paper>

          {/* Main area: dashboard canvas + insights */}
          <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2, overflow: 'hidden' }}>
            {/* Dashboard header */}
            <Paper sx={{ px: 2, py: 1, display: 'flex', alignItems: 'center', gap: 2 }}>
              <Typography variant="h6" sx={{ flex: 1 }}>{dashboard.name}</Typography>
              <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={() => setAddPanelOpen(true)}>
                Add Chart
              </Button>
            </Paper>

            {/* Panels grid */}
            <Box sx={{ flex: 1, overflow: 'auto' }}>
              {dashboard.panels.length === 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 300 }}>
                  <BarChartIcon sx={{ fontSize: 64, color: 'text.disabled' }} />
                  <Typography variant="h6" color="text.secondary" mt={2}>No charts yet</Typography>
                  <Typography variant="body2" color="text.secondary">Click "Add Chart" to create your first visualization</Typography>
                </Box>
              ) : (
                <Grid container spacing={2}>
                  {dashboard.panels.map(panel => (
                    <Grid item xs={12} md={6} key={panel.id}>
                      <Card>
                        <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                          <Stack direction="row" alignItems="center" spacing={1} mb={1}>
                            {CHART_ICONS[panel.chartType]}
                            <Typography variant="subtitle2" sx={{ flex: 1 }}>{panel.title}</Typography>
                            <Stack direction="row" spacing={0.5}>
                              {(['bar', 'line', 'pie', 'table'] as ChartType[]).map(ct => (
                                <Tooltip key={ct} title={ct}>
                                  <IconButton size="small" color={panel.chartType === ct ? 'primary' : 'default'}
                                    onClick={() => updatePanelField(panel.id, 'chartType', ct)}>
                                    {CHART_ICONS[ct]}
                                  </IconButton>
                                </Tooltip>
                              ))}
                              <Tooltip title="Refresh">
                                <IconButton size="small" onClick={() => executePanel(panel)}>
                                  <ShowChartIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="Remove">
                                <IconButton size="small" color="error" onClick={() => removePanel(panel.id)}>
                                  <DeleteIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                            </Stack>
                          </Stack>
                          {panel.columns.length > 1 && (
                            <Stack direction="row" spacing={1} mb={1}>
                              <FormControl size="small" sx={{ minWidth: 100 }}>
                                <InputLabel>X Axis</InputLabel>
                                <Select value={panel.xKey} label="X Axis"
                                  onChange={e => updatePanelField(panel.id, 'xKey', e.target.value)}>
                                  {panel.columns.map(c => <MenuItem key={c} value={c}>{c}</MenuItem>)}
                                </Select>
                              </FormControl>
                              <FormControl size="small" sx={{ minWidth: 100 }}>
                                <InputLabel>Y Axis</InputLabel>
                                <Select value={panel.yKey} label="Y Axis"
                                  onChange={e => updatePanelField(panel.id, 'yKey', e.target.value)}>
                                  {panel.columns.map(c => <MenuItem key={c} value={c}>{c}</MenuItem>)}
                                </Select>
                              </FormControl>
                            </Stack>
                          )}
                          {renderChart(panel)}
                        </CardContent>
                      </Card>
                    </Grid>
                  ))}
                </Grid>
              )}
            </Box>

            {/* AI Insights panel */}
            {(insights.length > 0 || insightError) && (
              <Paper sx={{ maxHeight: 200, overflow: 'auto', p: 2 }}>
                <Typography variant="subtitle2" gutterBottom>AI Insights</Typography>
                {insightError && <Alert severity="error" sx={{ mb: 1 }}>{insightError}</Alert>}
                <Stack spacing={1}>
                  {insights.map((ins, i) => (
                    <Alert key={i} severity={severityColor(ins.severity)} icon={false}>
                      <Stack direction="row" spacing={1} alignItems="flex-start">
                        <Chip label={ins.type} size="small" color={severityColor(ins.severity)} sx={{ mt: 0.5 }} />
                        <Box>
                          {ins.column && <Typography variant="caption" color="text.secondary">{ins.column}: </Typography>}
                          <Typography variant="body2" component="span">{ins.message}</Typography>
                          <Typography variant="body2" color="text.secondary"> — {ins.recommendation}</Typography>
                        </Box>
                      </Stack>
                    </Alert>
                  ))}
                </Stack>
              </Paper>
            )}
          </Box>
        </Box>
      </Box>

      {/* Add chart dialog */}
      <Dialog open={addPanelOpen} onClose={() => setAddPanelOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add Chart</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Title" value={panelForm.title} onChange={e => setPanelForm(f => ({ ...f, title: e.target.value }))} fullWidth />
            <FormControl fullWidth>
              <InputLabel>Chart Type</InputLabel>
              <Select value={panelForm.chartType} label="Chart Type"
                onChange={e => setPanelForm(f => ({ ...f, chartType: e.target.value as ChartType }))}>
                <MenuItem value="bar">Bar Chart</MenuItem>
                <MenuItem value="line">Line Chart</MenuItem>
                <MenuItem value="pie">Pie Chart</MenuItem>
                <MenuItem value="table">Table</MenuItem>
              </Select>
            </FormControl>
            <TextField label="SQL Query" multiline rows={4} value={panelForm.sql}
              onChange={e => setPanelForm(f => ({ ...f, sql: e.target.value }))}
              placeholder="SELECT category, SUM(amount) as total FROM orders GROUP BY category"
              fullWidth />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddPanelOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={addPanel} disabled={!panelForm.sql.trim()}>Add</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
