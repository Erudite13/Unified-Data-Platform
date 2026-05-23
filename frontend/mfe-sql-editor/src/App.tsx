import React, { useState, useRef } from 'react';
import Editor from '@monaco-editor/react';
import { AgGridReact } from 'ag-grid-react';
import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-quartz.css';
import {
  Box, Button, Chip, CircularProgress, Divider, IconButton, Paper,
  Stack, TextField, Tooltip, Typography,
} from '@mui/material';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh';
import ExplainIcon from '@mui/icons-material/HelpOutline';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';

const API = typeof window !== 'undefined'
  ? (window as any).__ENV_API_URL || 'http://localhost:8080'
  : 'http://localhost:8080';

function getToken() {
  try { return JSON.parse(localStorage.getItem('udp-auth') || '{}').state?.token; } catch { return null; }
}

export default function SqlEditorApp() {
  const [sql, setSql] = useState('SELECT * FROM gold_datasets LIMIT 100;');
  const [rows, setRows] = useState<any[]>([]);
  const [columns, setColumns] = useState<any[]>([]);
  const [executing, setExecuting] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [explanation, setExplanation] = useState('');
  const [aiIntent, setAiIntent] = useState('');
  const [error, setError] = useState('');
  const [queryId, setQueryId] = useState('');
  const [streamText, setStreamText] = useState('');
  const editorRef = useRef<any>(null);

  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const handleExecute = async () => {
    setExecuting(true);
    setError('');
    setRows([]);
    setColumns([]);
    try {
      const res = await fetch(`${API}/compute/warehouse/execute`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ sql }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || 'Query failed');
      const { columns: cols, rows: resultRows, queryId: qid } = data.data;
      setQueryId(qid || '');
      setColumns(cols.map((c: string) => ({ field: c, headerName: c, resizable: true, sortable: true, filter: true })));
      setRows(resultRows.map((r: unknown[]) => Object.fromEntries(cols.map((c: string, i: number) => [c, r[i]]))));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setExecuting(false);
    }
  };

  const handleAiGenerate = async () => {
    if (!aiIntent) return;
    setAiLoading(true);
    setStreamText('');
    try {
      const res = await fetch(`${API}/ai/sql/generate`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ intent: aiIntent, tableSchemas: [] }),
      });
      const data = await res.json();
      if (data.sql) setSql(data.sql);
      else if (data.data?.sql) setSql(data.data.sql);
    } catch { } finally { setAiLoading(false); }
  };

  const handleAiExplain = async () => {
    setAiLoading(true);
    setExplanation('');
    try {
      const res = await fetch(`${API}/ai/sql/explain`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ sql }),
      });
      if (res.headers.get('content-type')?.includes('text/event-stream')) {
        const reader = res.body!.getReader();
        const decoder = new TextDecoder();
        let acc = '';
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          acc += decoder.decode(value);
          setExplanation(acc);
        }
      } else {
        const data = await res.json();
        setExplanation(data.explanation || data.data?.explanation || JSON.stringify(data));
      }
    } catch { } finally { setAiLoading(false); }
  };

  return (
    <Box sx={{ height: 'calc(100vh - 120px)', display: 'flex', flexDirection: 'column', gap: 1 }}>
      {/* AI Intent bar */}
      <Stack direction="row" spacing={1}>
        <TextField
          size="small"
          fullWidth
          placeholder="Describe what you want to query (AI generates SQL)…"
          value={aiIntent}
          onChange={(e) => setAiIntent(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAiGenerate()}
        />
        <Button variant="outlined" size="small" startIcon={aiLoading ? <CircularProgress size={14} /> : <AutoFixHighIcon />}
          onClick={handleAiGenerate} disabled={aiLoading || !aiIntent}>
          AI Generate
        </Button>
      </Stack>

      {/* Editor */}
      <Paper variant="outlined" sx={{ flex: '0 0 240px', overflow: 'hidden' }}>
        <Stack direction="row" spacing={1} sx={{ px: 1, py: 0.5, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>SQL Editor</Typography>
          <Tooltip title="Execute (Ctrl+Enter)">
            <Button size="small" variant="contained" startIcon={executing ? <CircularProgress size={14} /> : <PlayArrowIcon />}
              onClick={handleExecute} disabled={executing}>
              Run
            </Button>
          </Tooltip>
          <Button size="small" variant="outlined" startIcon={<ExplainIcon />} onClick={handleAiExplain} disabled={aiLoading}>
            Explain
          </Button>
          <IconButton size="small" onClick={() => navigator.clipboard.writeText(sql)}><ContentCopyIcon fontSize="small" /></IconButton>
        </Stack>
        <Editor
          height="190px"
          defaultLanguage="sql"
          value={sql}
          onChange={(v) => setSql(v || '')}
          onMount={(editor) => { editorRef.current = editor; editor.addCommand(2048 | 3, handleExecute); }}
          options={{ minimap: { enabled: false }, fontSize: 13, lineNumbers: 'on', scrollBeyondLastLine: false }}
          theme="vs"
        />
      </Paper>

      {/* Explanation */}
      {explanation && (
        <Paper variant="outlined" sx={{ p: 1, bgcolor: 'info.lighter' }}>
          <Typography variant="caption" color="info.main" fontWeight={600}>AI Explanation</Typography>
          <Typography variant="body2" sx={{ mt: 0.5, whiteSpace: 'pre-wrap' }}>{explanation}</Typography>
        </Paper>
      )}

      {/* Error */}
      {error && (
        <Paper variant="outlined" sx={{ p: 1, bgcolor: 'error.lighter' }}>
          <Typography variant="body2" color="error">{error}</Typography>
        </Paper>
      )}

      {/* Results */}
      <Paper variant="outlined" sx={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <Stack direction="row" spacing={1} sx={{ px: 1, py: 0.5, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>
            Results {rows.length > 0 && `(${rows.length} rows)`}
          </Typography>
          {queryId && <Chip label={`Query: ${queryId.slice(0, 8)}`} size="small" />}
        </Stack>
        <Box className="ag-theme-quartz" sx={{ flex: 1 }}>
          {rows.length > 0 ? (
            <AgGridReact rowData={rows} columnDefs={columns} defaultColDef={{ resizable: true, sortable: true, filter: true }} />
          ) : (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
              <Typography color="text.secondary" variant="body2">Run a query to see results</Typography>
            </Box>
          )}
        </Box>
      </Paper>
    </Box>
  );
}
