import React, { useState } from 'react';
import {
  Box, Button, Card, CardContent, Chip, CircularProgress, Dialog, DialogActions,
  DialogContent, DialogTitle, Grid, IconButton, InputAdornment, MenuItem, Select,
  Stack, TextField, Typography,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import LocalOfferIcon from '@mui/icons-material/LocalOffer';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';

const API = typeof window !== 'undefined' ? (window as any).__ENV_API_URL || 'http://localhost:8080' : 'http://localhost:8080';
function getToken() { try { return JSON.parse(localStorage.getItem('udp-auth') || '{}').state?.token; } catch { return null; } }

const CLASS_COLORS: Record<string, any> = { PII: 'error', SENSITIVE: 'warning', PUBLIC: 'success', INTERNAL: 'default' };

export default function CatalogApp() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<any>(null);
  const [tags, setTags] = useState<any[]>([]);
  const [tagDialog, setTagDialog] = useState(false);
  const [newTag, setNewTag] = useState('');
  const [newClass, setNewClass] = useState('INTERNAL');
  const [piiCols, setPiiCols] = useState('');

  const token = getToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };

  const handleSearch = async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API}/catalog/search?q=${encodeURIComponent(query)}`, { headers });
      const d = await r.json();
      setResults(d.data?.hits || []);
      setTotal(d.data?.total || 0);
    } catch {} finally { setLoading(false); }
  };

  const handleSelect = async (item: any) => {
    setSelected(item);
    try {
      const r = await fetch(`${API}/catalog/datasets/${item.id}/tags`, { headers });
      const d = await r.json();
      setTags(d.data || []);
    } catch { setTags([]); }
  };

  const handleAddTag = async () => {
    if (!selected || !newTag) return;
    try {
      const r = await fetch(`${API}/catalog/datasets/${selected.id}/tags`, {
        method: 'POST', headers,
        body: JSON.stringify({ tag: newTag, classification: newClass }),
      });
      const d = await r.json();
      setTags(prev => [...prev.filter(t => t.tag !== newTag), d.data]);
    } catch {} finally { setTagDialog(false); setNewTag(''); }
  };

  const handleRemoveTag = async (tag: string) => {
    if (!selected) return;
    await fetch(`${API}/catalog/datasets/${selected.id}/tags/${encodeURIComponent(tag)}`, { method: 'DELETE', headers }).catch(() => {});
    setTags(prev => prev.filter(t => t.tag !== tag));
  };

  const handleClassifyPii = async () => {
    if (!selected || !piiCols) return;
    const cols = piiCols.split(',').map(c => c.trim()).filter(Boolean);
    try {
      await fetch(`${API}/catalog/datasets/${selected.id}/classify-pii`, {
        method: 'POST', headers, body: JSON.stringify({ columns: cols }),
      });
      const r = await fetch(`${API}/catalog/datasets/${selected.id}/tags`, { headers });
      const d = await r.json();
      setTags(d.data || []);
    } catch {} finally { setPiiCols(''); }
  };

  return (
    <Box>
      <Typography variant="h5" fontWeight={700} mb={3}>Data Catalog</Typography>
      <Stack direction="row" spacing={1} mb={3}>
        <TextField fullWidth size="small" placeholder="Search datasets by name, tags, or description…"
          value={query} onChange={e => setQuery(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleSearch()}
          InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> }} />
        <Button variant="contained" onClick={handleSearch} disabled={loading}>
          {loading ? <CircularProgress size={20} /> : 'Search'}
        </Button>
      </Stack>

      {total > 0 && <Typography variant="caption" color="text.secondary" mb={1}>{total} results</Typography>}

      <Grid container spacing={2}>
        <Grid item xs={12} md={selected ? 6 : 12}>
          <Grid container spacing={1}>
            {results.map((r) => (
              <Grid item xs={12} sm={6} key={r.id || r.name}>
                <Card variant="outlined" sx={{ cursor: 'pointer', borderColor: selected?.id === r.id ? 'primary.main' : 'divider' }}
                  onClick={() => handleSelect(r)}>
                  <CardContent sx={{ py: '8px !important' }}>
                    <Typography variant="subtitle2" fontWeight={600}>{r.name}</Typography>
                    <Stack direction="row" spacing={0.5} flexWrap="wrap" mt={0.5}>
                      {r.storageLayer && <Chip label={r.storageLayer} size="small" />}
                      {(r.tags || []).map((t: string) => <Chip key={t} label={t} size="small" variant="outlined" />)}
                    </Stack>
                  </CardContent>
                </Card>
              </Grid>
            ))}
            {results.length === 0 && !loading && (
              <Grid item xs={12}><Typography color="text.secondary" variant="body2">Search for datasets above.</Typography></Grid>
            )}
          </Grid>
        </Grid>

        {selected && (
          <Grid item xs={12} md={6}>
            <Card variant="outlined">
              <CardContent>
                <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}>
                  <Typography variant="h6">{selected.name}</Typography>
                  <Button size="small" variant="outlined" startIcon={<AddIcon />} onClick={() => setTagDialog(true)}>Add Tag</Button>
                </Stack>
                <Stack direction="row" flexWrap="wrap" gap={0.5} mb={2}>
                  {tags.map((t) => (
                    <Chip key={t.tag} label={t.tag} size="small" color={CLASS_COLORS[t.classification] || 'default'}
                      onDelete={() => handleRemoveTag(t.tag)} deleteIcon={<DeleteIcon />} />
                  ))}
                  {tags.length === 0 && <Typography variant="body2" color="text.secondary">No tags yet.</Typography>}
                </Stack>
                <Stack direction="row" spacing={1}>
                  <TextField size="small" placeholder="PII columns (comma-separated)" value={piiCols} onChange={e => setPiiCols(e.target.value)} sx={{ flex: 1 }} />
                  <Button size="small" variant="outlined" color="error" onClick={handleClassifyPii} disabled={!piiCols}>Mark PII</Button>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        )}
      </Grid>

      <Dialog open={tagDialog} onClose={() => setTagDialog(false)}>
        <DialogTitle>Add Tag</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '16px !important', minWidth: 300 }}>
          <TextField label="Tag" value={newTag} onChange={e => setNewTag(e.target.value)} size="small" autoFocus />
          <Select value={newClass} onChange={e => setNewClass(e.target.value)} size="small">
            {['PII', 'SENSITIVE', 'PUBLIC', 'INTERNAL'].map(c => <MenuItem key={c} value={c}>{c}</MenuItem>)}
          </Select>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTagDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleAddTag} disabled={!newTag}>Add</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
