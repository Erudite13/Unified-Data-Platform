import React, { useCallback, useEffect, useState } from 'react';
import ReactFlow, {
  Node, Edge, addEdge, Connection, useNodesState, useEdgesState,
  Controls, MiniMap, Background, BackgroundVariant, NodeTypes,
} from 'reactflow';
import 'reactflow/dist/style.css';
import {
  Box, Button, Card, CardContent, Chip, CircularProgress, Dialog, DialogActions,
  DialogContent, DialogTitle, Fab, MenuItem, Select, Stack, TextField, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import SaveIcon from '@mui/icons-material/Save';
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh';

const API = typeof window !== 'undefined'
  ? (window as any).__ENV_API_URL || 'http://localhost:8080'
  : 'http://localhost:8080';

// Custom node components
function DatasetNode({ data }: { data: any }) {
  return (
    <Card elevation={2} sx={{ minWidth: 140, borderLeft: '4px solid #1a56db' }}>
      <CardContent sx={{ p: '8px !important' }}>
        <Typography variant="caption" color="primary">DATASET</Typography>
        <Typography variant="body2" fontWeight={600}>{data.label}</Typography>
        {data.layer && <Chip label={data.layer} size="small" sx={{ mt: 0.5 }} />}
      </CardContent>
    </Card>
  );
}

function RecipeNode({ data }: { data: any }) {
  return (
    <Card elevation={2} sx={{ minWidth: 140, borderLeft: '4px solid #059669' }}>
      <CardContent sx={{ p: '8px !important' }}>
        <Typography variant="caption" color="success.main">RECIPE</Typography>
        <Typography variant="body2" fontWeight={600}>{data.label}</Typography>
        {data.recipeType && <Chip label={data.recipeType} size="small" sx={{ mt: 0.5 }} />}
      </CardContent>
    </Card>
  );
}

function OutputNode({ data }: { data: any }) {
  return (
    <Card elevation={2} sx={{ minWidth: 140, borderLeft: '4px solid #d97706' }}>
      <CardContent sx={{ p: '8px !important' }}>
        <Typography variant="caption" color="warning.main">OUTPUT</Typography>
        <Typography variant="body2" fontWeight={600}>{data.label}</Typography>
      </CardContent>
    </Card>
  );
}

const nodeTypes: NodeTypes = {
  dataset: DatasetNode,
  recipe: RecipeNode,
  output: OutputNode,
};

const STATUS_COLOR: Record<string, string> = {
  queued: '#94a3b8', running: '#3b82f6', succeeded: '#10b981', failed: '#ef4444',
};

export default function FlowCanvasApp() {
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [flows, setFlows] = useState<any[]>([]);
  const [selectedFlow, setSelectedFlow] = useState<string>('');
  const [runStatus, setRunStatus] = useState<string>('');
  const [runId, setRunId] = useState<string>('');
  const [addDialog, setAddDialog] = useState(false);
  const [newNodeType, setNewNodeType] = useState('dataset');
  const [newNodeLabel, setNewNodeLabel] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  const token = (() => { try { return JSON.parse(localStorage.getItem('udp-auth') || '{}').state?.token; } catch { return null; } })();
  const headers = token ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' };

  useEffect(() => {
    fetch(`${API}/flows`, { headers })
      .then((r) => r.json())
      .then((d) => { if (d.data) setFlows(d.data); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedFlow) return;
    fetch(`${API}/flows/${selectedFlow}`, { headers })
      .then((r) => r.json())
      .then((d) => {
        if (d.data) {
          setNodes(d.data.nodes_json || []);
          setEdges(d.data.edges_json || []);
        }
      })
      .catch(() => {});
  }, [selectedFlow]);

  // Poll run status
  useEffect(() => {
    if (!runId || runStatus === 'succeeded' || runStatus === 'failed') return;
    const iv = setInterval(() => {
      fetch(`${API}/flows/${selectedFlow}/runs/${runId}`, { headers })
        .then((r) => r.json())
        .then((d) => { if (d.data?.status) setRunStatus(d.data.status); })
        .catch(() => {});
    }, 2000);
    return () => clearInterval(iv);
  }, [runId, runStatus]);

  const onConnect = useCallback((p: Connection) => setEdges((es) => addEdge(p, es)), []);

  const handleAddNode = () => {
    if (!newNodeLabel) return;
    const id = `${newNodeType}-${Date.now()}`;
    const newNode: Node = {
      id,
      type: newNodeType,
      position: { x: 100 + nodes.length * 60, y: 100 + nodes.length * 40 },
      data: { label: newNodeLabel, name: newNodeLabel },
    };
    setNodes((ns) => [...ns, newNode]);
    setAddDialog(false);
    setNewNodeLabel('');
  };

  const handleSave = async () => {
    if (!selectedFlow) return;
    setSaving(true);
    try {
      await fetch(`${API}/flows/${selectedFlow}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ nodes, edges }),
      });
    } catch { } finally { setSaving(false); }
  };

  const handleRun = async () => {
    if (!selectedFlow) return;
    setRunStatus('queued');
    try {
      const res = await fetch(`${API}/flows/${selectedFlow}/run`, { method: 'POST', headers });
      const data = await res.json();
      if (data.data?.id) setRunId(data.data.id);
    } catch { setRunStatus('failed'); }
  };

  const handleAiSuggest = async () => {
    setAiLoading(true);
    try {
      const res = await fetch(`${API}/ai/pipeline/suggest`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          projectName: flows.find((f) => f.id === selectedFlow)?.name || 'My Pipeline',
          nodes: nodes.map((n) => ({ type: n.type, data: n.data })),
          edges,
        }),
      });
      const data = await res.json();
      if (data.suggestion) setAiSuggestion(data.suggestion);
    } catch { } finally { setAiLoading(false); }
  };

  return (
    <Box sx={{ height: 'calc(100vh - 120px)', display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Stack direction="row" spacing={1} alignItems="center">
        <Select
          size="small"
          value={selectedFlow}
          onChange={(e) => setSelectedFlow(e.target.value)}
          displayEmpty
          sx={{ minWidth: 200 }}
        >
          <MenuItem value="">Select a flow…</MenuItem>
          {flows.map((f) => <MenuItem key={f.id} value={f.id}>{f.name}</MenuItem>)}
        </Select>
        <Button variant="outlined" size="small" startIcon={<SaveIcon />} onClick={handleSave} disabled={saving || !selectedFlow}>
          Save
        </Button>
        <Button variant="contained" size="small" startIcon={<PlayArrowIcon />} onClick={handleRun} disabled={!selectedFlow}>
          Run
        </Button>
        <Button variant="outlined" size="small" startIcon={aiLoading ? <CircularProgress size={14} /> : <AutoFixHighIcon />}
          onClick={handleAiSuggest} disabled={aiLoading || !selectedFlow}>
          AI Suggest
        </Button>
        {runStatus && (
          <Chip label={`Run: ${runStatus}`} size="small" sx={{ bgcolor: STATUS_COLOR[runStatus] || '#94a3b8', color: 'white' }} />
        )}
        {aiSuggestion && (
          <Chip label={`Suggestion: ${aiSuggestion.title}`} size="small" color="secondary" onDelete={() => setAiSuggestion(null)} />
        )}
      </Stack>

      <Box sx={{ flex: 1, border: '1px solid', borderColor: 'divider', borderRadius: 1, overflow: 'hidden' }}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          nodeTypes={nodeTypes}
          fitView
        >
          <Controls />
          <MiniMap />
          <Background variant={BackgroundVariant.Dots} />
        </ReactFlow>
      </Box>

      <Fab size="small" color="primary" sx={{ position: 'absolute', bottom: 80, right: 24 }} onClick={() => setAddDialog(true)}>
        <AddIcon />
      </Fab>

      <Dialog open={addDialog} onClose={() => setAddDialog(false)}>
        <DialogTitle>Add Node</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '16px !important', minWidth: 300 }}>
          <Select value={newNodeType} onChange={(e) => setNewNodeType(e.target.value)} size="small">
            <MenuItem value="dataset">Dataset</MenuItem>
            <MenuItem value="recipe">Recipe</MenuItem>
            <MenuItem value="output">Output</MenuItem>
          </Select>
          <TextField label="Label" value={newNodeLabel} onChange={(e) => setNewNodeLabel(e.target.value)} size="small" autoFocus />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleAddNode}>Add</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
