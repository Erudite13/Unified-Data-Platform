import React, { useEffect, useState } from 'react';
import {
  Box, Button, Card, CardContent, Chip, CircularProgress, Dialog, DialogActions,
  DialogContent, DialogTitle, Divider, Grid, List, ListItem, ListItemText,
  Stack, Switch, Tab, Tabs, TextField, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import PolicyIcon from '@mui/icons-material/Policy';
import HistoryIcon from '@mui/icons-material/History';
import AccountTreeIcon from '@mui/icons-material/AccountTree';

const API = typeof window !== 'undefined' ? (window as any).__ENV_API_URL || 'http://localhost:8080' : 'http://localhost:8080';
function getToken() { try { return JSON.parse(localStorage.getItem('udp-auth') || '{}').state?.token; } catch { return null; } }

export default function GovernanceApp() {
  const [tab, setTab] = useState(0);
  const [policies, setPolicies] = useState<any[]>([]);
  const [auditLog, setAuditLog] = useState<any[]>([]);
  const [lineage, setLineage] = useState<{ nodes: any[]; edges: any[] }>({ nodes: [], edges: [] });
  const [loading, setLoading] = useState(false);
  const [policyDialog, setPolicyDialog] = useState(false);
  const [pName, setPName] = useState('');
  const [pType, setPType] = useState('access_control');

  const token = getToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };

  useEffect(() => {
    setLoading(true);
    Promise.all([
      fetch(`${API}/governance/policies`, { headers }).then(r => r.json()).then(d => setPolicies(d.data || [])),
      fetch(`${API}/governance/audit?pageSize=30`, { headers }).then(r => r.json()).then(d => setAuditLog(d.data?.entries || [])),
      fetch(`${API}/governance/lineage`, { headers }).then(r => r.json()).then(d => setLineage(d.data || { nodes: [], edges: [] })),
    ]).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const handleTogglePolicy = async (id: string, enabled: boolean) => {
    await fetch(`${API}/governance/policies/${id}/toggle`, { method: 'PATCH', headers, body: JSON.stringify({ enabled }) }).catch(() => {});
    setPolicies(prev => prev.map(p => p.id === id ? { ...p, enabled } : p));
  };

  const handleCreatePolicy = async () => {
    if (!pName) return;
    try {
      const r = await fetch(`${API}/governance/policies`, {
        method: 'POST', headers,
        body: JSON.stringify({ name: pName, policyType: pType, rulesJson: {} }),
      });
      const d = await r.json();
      setPolicies(prev => [d.data, ...prev]);
    } catch {} finally { setPolicyDialog(false); setPName(''); }
  };

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}><CircularProgress /></Box>;

  return (
    <Box>
      <Typography variant="h5" fontWeight={700} mb={3}>Governance</Typography>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab icon={<PolicyIcon fontSize="small" />} label="Policies" iconPosition="start" />
        <Tab icon={<HistoryIcon fontSize="small" />} label="Audit Log" iconPosition="start" />
        <Tab icon={<AccountTreeIcon fontSize="small" />} label="Lineage Graph" iconPosition="start" />
      </Tabs>

      {tab === 0 && (
        <>
          <Box mb={2}><Button variant="contained" startIcon={<AddIcon />} onClick={() => setPolicyDialog(true)}>New Policy</Button></Box>
          <Grid container spacing={2}>
            {policies.map(p => (
              <Grid item xs={12} sm={6} md={4} key={p.id}>
                <Card variant="outlined">
                  <CardContent>
                    <Stack direction="row" alignItems="center" spacing={1}>
                      <Typography variant="subtitle1" sx={{ flex: 1 }}>{p.name}</Typography>
                      <Switch checked={p.enabled} onChange={e => handleTogglePolicy(p.id, e.target.checked)} size="small" />
                    </Stack>
                    <Chip label={p.policy_type} size="small" sx={{ mt: 0.5 }} />
                  </CardContent>
                </Card>
              </Grid>
            ))}
            {policies.length === 0 && <Grid item xs={12}><Typography color="text.secondary">No policies yet.</Typography></Grid>}
          </Grid>
        </>
      )}

      {tab === 1 && (
        <List dense>
          {auditLog.map((e, i) => (
            <ListItem key={e.id || i} alignItems="flex-start">
              <ListItemText
                primary={<Stack direction="row" spacing={1} alignItems="center">
                  <Typography variant="body2" fontWeight={600}>{e.action}</Typography>
                  <Chip label={e.resource_type} size="small" />
                </Stack>}
                secondary={<>
                  <Typography variant="caption" component="span" color="text.secondary">{e.occurred_at?.slice(0, 19)?.replace('T', ' ')}</Typography>
                </>}
              />
            </ListItem>
          ))}
          {auditLog.length === 0 && <Typography color="text.secondary" variant="body2">No audit log entries.</Typography>}
        </List>
      )}

      {tab === 2 && (
        <Box>
          <Typography variant="body2" color="text.secondary" mb={2}>
            {lineage.nodes.length} nodes, {lineage.edges.length} edges
          </Typography>
          {lineage.nodes.length > 0 ? (
            <Grid container spacing={1}>
              {lineage.edges.map((e) => (
                <Grid item xs={12} sm={6} md={4} key={e.id}>
                  <Card variant="outlined">
                    <CardContent sx={{ py: '8px !important' }}>
                      <Stack direction="row" alignItems="center" spacing={1}>
                        <Typography variant="body2" noWrap>{e.sourceId?.slice(0, 8)}</Typography>
                        <Typography variant="caption" color="primary">→ {e.edgeType}</Typography>
                        <Typography variant="body2" noWrap>{e.targetId?.slice(0, 8)}</Typography>
                      </Stack>
                    </CardContent>
                  </Card>
                </Grid>
              ))}
            </Grid>
          ) : <Typography color="text.secondary" variant="body2">No lineage data yet. Run pipelines to generate lineage.</Typography>}
        </Box>
      )}

      <Dialog open={policyDialog} onClose={() => setPolicyDialog(false)}>
        <DialogTitle>New Policy</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '16px !important', minWidth: 320 }}>
          <TextField label="Policy name" value={pName} onChange={e => setPName(e.target.value)} size="small" autoFocus />
          <TextField label="Policy type" value={pType} onChange={e => setPType(e.target.value)} size="small" />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPolicyDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreatePolicy} disabled={!pName}>Create</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
