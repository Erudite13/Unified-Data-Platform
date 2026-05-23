import React, { useEffect, useRef, useState } from 'react';
import Editor from '@monaco-editor/react';
import {
  Alert, Box, Button, Chip, CircularProgress, CssBaseline, Divider, FormControl,
  IconButton, InputLabel, List, ListItem, ListItemButton, ListItemText, MenuItem,
  Paper, Select, Stack, Tab, Tabs, TextField, Toolbar, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import DeleteIcon from '@mui/icons-material/Delete';
import { AgGridReact } from 'ag-grid-react';
import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-alpine.css';

const API = (window as any).__ENV_API_URL || 'http://localhost:8080';
const token = () => {
  try { return JSON.parse(localStorage.getItem('udp-auth') || '{}').state?.token || ''; }
  catch { return ''; }
};
const headers = () => ({ Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' });

interface Dataset { id: string; name: string; storage_layer: string; project_id: string; }
interface Project { id: string; name: string; }

type StepType = 'filter' | 'rename' | 'aggregate' | 'join' | 'deduplicate' | 'normalize_dates' | 'custom_sql' | 'custom_python';

interface RecipeStep {
  id: string;
  type: StepType;
  label: string;
  config: Record<string, string>;
}

const STEP_TYPES: { value: StepType; label: string; color: 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info' }[] = [
  { value: 'filter', label: 'Filter Rows', color: 'primary' },
  { value: 'rename', label: 'Rename Columns', color: 'info' },
  { value: 'aggregate', label: 'Aggregate', color: 'secondary' },
  { value: 'join', label: 'Join Dataset', color: 'warning' },
  { value: 'deduplicate', label: 'Deduplicate', color: 'success' },
  { value: 'normalize_dates', label: 'Normalize Dates', color: 'default' },
  { value: 'custom_sql', label: 'Custom SQL', color: 'error' },
  { value: 'custom_python', label: 'Custom Python', color: 'secondary' },
];

function stepsToSQL(steps: RecipeStep[], inputTable: string): string {
  let sql = `SELECT *\nFROM ${inputTable}`;
  const whereClauses: string[] = [];
  const selectCols: string[] = [];
  let groupBy = '';
  for (const step of steps) {
    if (step.type === 'filter' && step.config.condition) whereClauses.push(step.config.condition);
    if (step.type === 'rename' && step.config.mappings) {
      step.config.mappings.split(',').forEach(m => {
        const [old_name, new_name] = m.split(':').map(s => s.trim());
        if (old_name && new_name) selectCols.push(`${old_name} AS ${new_name}`);
      });
    }
    if (step.type === 'aggregate' && step.config.groupBy) {
      groupBy = `\nGROUP BY ${step.config.groupBy}`;
      const agg = step.config.aggregations || '';
      if (agg) selectCols.push(...agg.split(',').map((a: string) => a.trim()));
    }
    if (step.type === 'deduplicate') {
      sql = `SELECT DISTINCT *\nFROM ${inputTable}`;
    }
  }
  if (selectCols.length > 0) {
    sql = `SELECT ${['*', ...selectCols].join(', ')}\nFROM ${inputTable}`;
  }
  if (whereClauses.length > 0) sql += `\nWHERE ${whereClauses.join(' AND ')}`;
  if (groupBy) sql += groupBy;
  return sql;
}

export default function DataPreparationApp() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState('');
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [inputDataset, setInputDataset] = useState('');
  const [outputName, setOutputName] = useState('');
  const [steps, setSteps] = useState<RecipeStep[]>([]);
  const [tab, setTab] = useState(0);
  const [sqlPreview, setSqlPreview] = useState('SELECT * FROM input_dataset');
  const [pythonCode, setPythonCode] = useState('# result_df = df.dropDuplicates()\nresult_df = df');
  const [previewRows, setPreviewRows] = useState<any[]>([]);
  const [previewCols, setPreviewCols] = useState<any[]>([]);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error' | 'info'; msg: string } | null>(null);
  const [addStepType, setAddStepType] = useState<StepType>('filter');
  const nextId = useRef(1);

  useEffect(() => {
    fetch(`${API}/projects`, { headers: headers() })
      .then(r => r.json()).then(d => setProjects(d.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedProject) return;
    fetch(`${API}/datasets?projectId=${selectedProject}`, { headers: headers() })
      .then(r => r.json()).then(d => setDatasets(d.data || [])).catch(() => {});
  }, [selectedProject]);

  useEffect(() => {
    const inputDs = datasets.find(d => d.id === inputDataset);
    if (inputDs) setSqlPreview(stepsToSQL(steps, inputDs.name));
  }, [steps, inputDataset, datasets]);

  function addStep() {
    const info = STEP_TYPES.find(s => s.value === addStepType)!;
    setSteps(prev => [...prev, { id: String(nextId.current++), type: addStepType, label: info.label, config: {} }]);
  }

  function removeStep(id: string) {
    setSteps(prev => prev.filter(s => s.id !== id));
  }

  function updateStepConfig(id: string, key: string, value: string) {
    setSteps(prev => prev.map(s => s.id === id ? { ...s, config: { ...s.config, [key]: value } } : s));
  }

  async function runRecipe() {
    if (!inputDataset || !outputName) {
      setStatus({ type: 'error', msg: 'Select input dataset and enter output name.' });
      return;
    }
    setRunning(true);
    setStatus({ type: 'info', msg: 'Submitting recipe...' });
    try {
      const hasCustomPython = steps.some(s => s.type === 'custom_python');
      const payload = hasCustomPython
        ? { type: 'python', inputDatasetId: inputDataset, outputDatasetName: outputName, code: pythonCode }
        : { type: 'sql', inputDatasetId: inputDataset, outputDatasetName: outputName, sql: sqlPreview };
      const resp = await fetch(`${API}/recipes/execute`, {
        method: 'POST', headers: headers(), body: JSON.stringify(payload),
      });
      const data = await resp.json();
      if (data.data?.jobId) {
        setStatus({ type: 'success', msg: `Job submitted: ${data.data.jobId}` });
      } else {
        setStatus({ type: resp.ok ? 'success' : 'error', msg: data.message || 'Done' });
      }
    } catch (e: any) {
      setStatus({ type: 'error', msg: e.message });
    } finally {
      setRunning(false);
    }
  }

  async function previewOutput() {
    if (!inputDataset) return;
    setStatus({ type: 'info', msg: 'Fetching preview...' });
    try {
      const resp = await fetch(`${API}/compute/warehouse/execute`, {
        method: 'POST', headers: headers(),
        body: JSON.stringify({ sql: `${sqlPreview} LIMIT 100`, projectId: selectedProject }),
      });
      const data = await resp.json();
      if (data.data?.columns && data.data?.rows) {
        setPreviewCols(data.data.columns.map((c: string) => ({ field: c, headerName: c, flex: 1 })));
        setPreviewRows(data.data.rows.map((r: any[], i: number) => {
          const obj: any = { _id: i };
          data.data.columns.forEach((c: string, ci: number) => { obj[c] = r[ci]; });
          return obj;
        }));
        setStatus(null);
        setTab(2);
      } else {
        setStatus({ type: 'error', msg: 'No preview data.' });
      }
    } catch (e: any) {
      setStatus({ type: 'error', msg: e.message });
    }
  }

  return (
    <>
      <CssBaseline />
      <Box sx={{ display: 'flex', flexDirection: 'column', height: '100vh', bgcolor: '#f5f5f5' }}>
        <Paper elevation={1} sx={{ px: 2, py: 1 }}>
          <Toolbar disableGutters sx={{ gap: 2 }}>
            <Typography variant="h6" sx={{ flex: 1 }}>Data Preparation Studio</Typography>
            <FormControl size="small" sx={{ minWidth: 160 }}>
              <InputLabel>Project</InputLabel>
              <Select value={selectedProject} label="Project" onChange={e => setSelectedProject(e.target.value)}>
                {projects.map(p => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 180 }} disabled={!selectedProject}>
              <InputLabel>Input Dataset</InputLabel>
              <Select value={inputDataset} label="Input Dataset" onChange={e => setInputDataset(e.target.value)}>
                {datasets.map(d => <MenuItem key={d.id} value={d.id}>{d.name} ({d.storage_layer})</MenuItem>)}
              </Select>
            </FormControl>
            <TextField size="small" placeholder="Output dataset name" value={outputName} onChange={e => setOutputName(e.target.value)} sx={{ width: 180 }} />
            <Button variant="outlined" startIcon={<PlayArrowIcon />} onClick={previewOutput} disabled={!inputDataset}>Preview</Button>
            <Button variant="contained" startIcon={running ? <CircularProgress size={16} color="inherit" /> : <PlayArrowIcon />}
              onClick={runRecipe} disabled={running}>Run Recipe</Button>
          </Toolbar>
        </Paper>

        {status && <Alert severity={status.type} onClose={() => setStatus(null)} sx={{ mx: 2, mt: 1 }}>{status.msg}</Alert>}

        <Box sx={{ display: 'flex', flex: 1, overflow: 'hidden', p: 2, gap: 2 }}>
          {/* Left panel: step builder */}
          <Paper sx={{ width: 280, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <Box sx={{ p: 2, borderBottom: '1px solid #e0e0e0' }}>
              <Typography variant="subtitle2" gutterBottom>Recipe Steps</Typography>
              <Stack direction="row" spacing={1}>
                <FormControl size="small" sx={{ flex: 1 }}>
                  <Select value={addStepType} onChange={e => setAddStepType(e.target.value as StepType)}>
                    {STEP_TYPES.map(s => <MenuItem key={s.value} value={s.value}>{s.label}</MenuItem>)}
                  </Select>
                </FormControl>
                <IconButton size="small" onClick={addStep} color="primary"><AddIcon /></IconButton>
              </Stack>
            </Box>
            <List dense sx={{ flex: 1, overflow: 'auto' }}>
              {steps.length === 0 && (
                <ListItem><ListItemText secondary="Add steps to build your recipe" /></ListItem>
              )}
              {steps.map((step, idx) => {
                const info = STEP_TYPES.find(s => s.value === step.type)!;
                return (
                  <React.Fragment key={step.id}>
                    <ListItem
                      secondaryAction={<IconButton size="small" onClick={() => removeStep(step.id)}><DeleteIcon fontSize="small" /></IconButton>}
                      disablePadding
                    >
                      <ListItemButton>
                        <Stack spacing={0.5} sx={{ width: '100%', pr: 3 }}>
                          <Stack direction="row" spacing={1} alignItems="center">
                            <Typography variant="caption" color="text.secondary">{idx + 1}.</Typography>
                            <Chip label={step.label} size="small" color={info.color} />
                          </Stack>
                          {step.type === 'filter' && (
                            <TextField size="small" placeholder="e.g. amount > 100" label="Condition"
                              value={step.config.condition || ''} onChange={e => updateStepConfig(step.id, 'condition', e.target.value)} />
                          )}
                          {step.type === 'rename' && (
                            <TextField size="small" placeholder="old:new, old2:new2" label="Column mappings"
                              value={step.config.mappings || ''} onChange={e => updateStepConfig(step.id, 'mappings', e.target.value)} />
                          )}
                          {step.type === 'aggregate' && (
                            <>
                              <TextField size="small" placeholder="region, category" label="Group by"
                                value={step.config.groupBy || ''} onChange={e => updateStepConfig(step.id, 'groupBy', e.target.value)} />
                              <TextField size="small" placeholder="SUM(amount)" label="Aggregations"
                                value={step.config.aggregations || ''} onChange={e => updateStepConfig(step.id, 'aggregations', e.target.value)} />
                            </>
                          )}
                          {step.type === 'join' && (
                            <TextField size="small" placeholder="other_table ON id=other_id" label="Join clause"
                              value={step.config.joinClause || ''} onChange={e => updateStepConfig(step.id, 'joinClause', e.target.value)} />
                          )}
                        </Stack>
                      </ListItemButton>
                    </ListItem>
                    <Divider />
                  </React.Fragment>
                );
              })}
            </List>
          </Paper>

          {/* Right panel: SQL preview / Python / Output */}
          <Paper sx={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ borderBottom: '1px solid #e0e0e0' }}>
              <Tab label="SQL Preview" />
              <Tab label="Python / PySpark" />
              <Tab label={`Output Preview ${previewRows.length > 0 ? `(${previewRows.length})` : ''}`} />
            </Tabs>
            {tab === 0 && (
              <Box sx={{ flex: 1, overflow: 'hidden' }}>
                <Editor
                  height="100%"
                  language="sql"
                  value={sqlPreview}
                  onChange={v => setSqlPreview(v || '')}
                  theme="vs-light"
                  options={{ fontSize: 13, minimap: { enabled: false }, wordWrap: 'on' }}
                />
              </Box>
            )}
            {tab === 1 && (
              <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                <Box sx={{ px: 2, py: 1, bgcolor: '#fff8e1' }}>
                  <Typography variant="caption">Input is available as <code>df</code> (PySpark DataFrame). Assign result to <code>result_df</code>.</Typography>
                </Box>
                <Box sx={{ flex: 1, overflow: 'hidden' }}>
                  <Editor
                    height="100%"
                    language="python"
                    value={pythonCode}
                    onChange={v => setPythonCode(v || '')}
                    theme="vs-light"
                    options={{ fontSize: 13, minimap: { enabled: false } }}
                  />
                </Box>
              </Box>
            )}
            {tab === 2 && (
              <Box sx={{ flex: 1, overflow: 'hidden' }} className="ag-theme-alpine">
                {previewRows.length === 0
                  ? <Box sx={{ p: 3 }}><Typography color="text.secondary">Click "Preview" to see output data.</Typography></Box>
                  : <AgGridReact rowData={previewRows} columnDefs={previewCols} getRowId={r => r.data._id} domLayout="normal" style={{ height: '100%' }} />
                }
              </Box>
            )}
          </Paper>
        </Box>
      </Box>
    </>
  );
}
