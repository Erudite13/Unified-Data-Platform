import React, { useEffect, useRef, useState } from 'react';
import Editor from '@monaco-editor/react';
import {
  Box, Button, Card, CardContent, Chip, CircularProgress, Divider, IconButton,
  List, ListItem, ListItemButton, ListItemText, MenuItem, Paper, Select,
  Stack, TextField, Tooltip, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import DeleteIcon from '@mui/icons-material/Delete';
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh';
import SaveIcon from '@mui/icons-material/Save';

const API = typeof window !== 'undefined' ? (window as any).__ENV_API_URL || 'http://localhost:8080' : 'http://localhost:8080';
function getToken() { try { return JSON.parse(localStorage.getItem('udp-auth') || '{}').state?.token; } catch { return null; } }
function newId() { return Math.random().toString(36).slice(2); }

interface Cell { id: string; cellType: 'code' | 'pyspark' | 'markdown'; source: string; output?: string; running?: boolean; }

export default function NotebookStudioApp() {
  const [notebooks, setNotebooks] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [cells, setCells] = useState<Cell[]>([]);
  const [saving, setSaving] = useState(false);
  const [aiIntent, setAiIntent] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [createName, setCreateName] = useState('');
  const [creating, setCreating] = useState(false);

  const token = getToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };

  useEffect(() => {
    fetch(`${API}/notebooks`, { headers }).then(r => r.json()).then(d => setNotebooks(d.data || [])).catch(() => {});
  }, []);

  const loadNotebook = (nb: any) => {
    setSelected(nb);
    setCells((nb.cells_json || []).map((c: any) => ({ ...c, id: c.id || newId() })));
  };

  const handleSave = async () => {
    if (!selected) return; setSaving(true);
    try {
      await fetch(`${API}/notebooks/${selected.id}`, { method: 'PATCH', headers, body: JSON.stringify({ cells }) });
    } catch {} finally { setSaving(false); }
  };

  const handleRunCell = async (cellId: string) => {
    if (!selected) return;
    const cell = cells.find(c => c.id === cellId);
    if (!cell) return;
    setCells(prev => prev.map(c => c.id === cellId ? { ...c, running: true, output: '' } : c));
    try {
      const r = await fetch(`${API}/notebooks/${selected.id}/execute`, {
        method: 'POST', headers, body: JSON.stringify({ cellType: cell.cellType, source: cell.source }),
      });
      const d = await r.json();
      const output = d.data?.output || d.output || '';
      setCells(prev => prev.map(c => c.id === cellId ? { ...c, running: false, output } : c));
    } catch (e: any) {
      setCells(prev => prev.map(c => c.id === cellId ? { ...c, running: false, output: `Error: ${e.message}` } : c));
    }
  };

  const handleAiGenerate = async () => {
    if (!aiIntent) return; setAiLoading(true);
    try {
      const r = await fetch(`${API}/ai/python/generate`, {
        method: 'POST', headers,
        body: JSON.stringify({ intent: aiIntent, datasetSchema: [], storageLayer: 'silver' }),
      });
      if (r.headers.get('content-type')?.includes('event-stream')) {
        const reader = r.body!.getReader(); const dec = new TextDecoder(); let acc = '';
        while (true) {
          const { done, value } = await reader.read();
          if (done) break; acc += dec.decode(value);
        }
        setCells(prev => [...prev, { id: newId(), cellType: 'pyspark', source: acc }]);
      } else {
        const d = await r.json();
        const code = d.data?.code || d.code || '';
        if (code) setCells(prev => [...prev, { id: newId(), cellType: 'pyspark', source: code }]);
      }
    } catch {} finally { setAiLoading(false); }
  };

  const handleCreateNotebook = async () => {
    if (!createName) return; setCreating(true);
    try {
      const r = await fetch(`${API}/notebooks`, {
        method: 'POST', headers,
        body: JSON.stringify({ name: createName, projectId: '00000000-0000-0000-0000-000000000000', cells: [] }),
      });
      const d = await r.json();
      const nb = d.data || d;
      setNotebooks(prev => [nb, ...prev]); setCreateName(''); loadNotebook(nb);
    } catch {} finally { setCreating(false); }
  };

  return (
    <Box sx={{ display: 'flex', height: 'calc(100vh - 120px)', gap: 2 }}>
      {/* Sidebar */}
      <Box sx={{ width: 220, flexShrink: 0 }}>
        <Stack spacing={1} mb={1}>
          <TextField size="small" placeholder="New notebook name…" value={createName} onChange={e => setCreateName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleCreateNotebook()} />
          <Button size="small" variant="outlined" onClick={handleCreateNotebook} disabled={creating || !createName}>
            {creating ? <CircularProgress size={14} /> : 'Create'}
          </Button>
        </Stack>
        <Divider sx={{ mb: 1 }} />
        <List dense>
          {notebooks.map((nb) => (
            <ListItem key={nb.id} disablePadding>
              <ListItemButton selected={selected?.id === nb.id} onClick={() => loadNotebook(nb)}>
                <ListItemText primary={nb.name} primaryTypographyProps={{ variant: 'body2', noWrap: true }} />
              </ListItemButton>
            </ListItem>
          ))}
        </List>
      </Box>

      {/* Main area */}
      <Box sx={{ flex: 1, overflow: 'auto' }}>
        {selected ? (
          <>
            <Stack direction="row" alignItems="center" spacing={1} mb={2}>
              <Typography variant="h6" sx={{ flex: 1 }}>{selected.name}</Typography>
              <TextField size="small" placeholder="Describe code to generate…" value={aiIntent}
                onChange={e => setAiIntent(e.target.value)} sx={{ width: 260 }}
                onKeyDown={e => e.key === 'Enter' && handleAiGenerate()} />
              <Button size="small" variant="outlined"
                startIcon={aiLoading ? <CircularProgress size={14} /> : <AutoFixHighIcon />}
                onClick={handleAiGenerate} disabled={aiLoading || !aiIntent}>AI</Button>
              <Button size="small" variant="outlined" startIcon={<AddIcon />}
                onClick={() => setCells(prev => [...prev, { id: newId(), cellType: 'code', source: '' }])}>Cell</Button>
              <Button size="small" variant="contained" startIcon={saving ? <CircularProgress size={14} /> : <SaveIcon />}
                onClick={handleSave} disabled={saving}>Save</Button>
            </Stack>

            {cells.map((cell, idx) => (
              <Card key={cell.id} variant="outlined" sx={{ mb: 2 }}>
                <CardContent sx={{ pb: '8px !important' }}>
                  <Stack direction="row" alignItems="center" spacing={1} mb={1}>
                    <Typography variant="caption" color="text.secondary">[{idx + 1}]</Typography>
                    <Select size="small" value={cell.cellType}
                      onChange={e => setCells(prev => prev.map(c => c.id === cell.id ? { ...c, cellType: e.target.value as any } : c))}
                      sx={{ minWidth: 100 }}>
                      <MenuItem value="code">Python</MenuItem>
                      <MenuItem value="pyspark">PySpark</MenuItem>
                      <MenuItem value="markdown">Markdown</MenuItem>
                    </Select>
                    <Box sx={{ flex: 1 }} />
                    <Tooltip title="Run cell">
                      <IconButton size="small" onClick={() => handleRunCell(cell.id)} disabled={cell.running}>
                        {cell.running ? <CircularProgress size={16} /> : <PlayArrowIcon fontSize="small" />}
                      </IconButton>
                    </Tooltip>
                    <IconButton size="small" onClick={() => setCells(prev => prev.filter(c => c.id !== cell.id))}>
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Stack>
                  <Editor
                    height={Math.max(60, Math.min(300, (cell.source.split('\n').length + 2) * 19))}
                    language={cell.cellType === 'markdown' ? 'markdown' : 'python'}
                    value={cell.source}
                    onChange={v => setCells(prev => prev.map(c => c.id === cell.id ? { ...c, source: v || '' } : c))}
                    options={{ minimap: { enabled: false }, fontSize: 13, scrollBeyondLastLine: false, lineNumbers: 'off' }}
                  />
                  {cell.output !== undefined && cell.output !== '' && (
                    <Paper variant="outlined" sx={{ mt: 1, p: 1, bgcolor: '#f8fafc', fontFamily: 'monospace', fontSize: 12, whiteSpace: 'pre-wrap', maxHeight: 200, overflow: 'auto' }}>
                      {cell.output}
                    </Paper>
                  )}
                </CardContent>
              </Card>
            ))}
            {cells.length === 0 && (
              <Box sx={{ textAlign: 'center', py: 6 }}>
                <Typography color="text.secondary">Add a cell or use AI to generate code</Typography>
              </Box>
            )}
          </>
        ) : (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
            <Typography color="text.secondary">Select or create a notebook</Typography>
          </Box>
        )}
      </Box>
    </Box>
  );
}
