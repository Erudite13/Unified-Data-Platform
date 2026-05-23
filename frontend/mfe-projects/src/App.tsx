import React, { useEffect, useState } from 'react';
import {
  Avatar, Box, Button, Card, CardActionArea, CardContent, Chip, CircularProgress,
  Dialog, DialogActions, DialogContent, DialogTitle, Divider, Grid, IconButton,
  List, ListItem, ListItemAvatar, ListItemText, Stack, TextField, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import FolderIcon from '@mui/icons-material/Folder';
import PeopleIcon from '@mui/icons-material/People';
import ArchiveIcon from '@mui/icons-material/Archive';

const API = typeof window !== 'undefined' ? (window as any).__ENV_API_URL || 'http://localhost:8080' : 'http://localhost:8080';
function getToken() { try { return JSON.parse(localStorage.getItem('udp-auth') || '{}').state?.token; } catch { return null; } }

export default function ProjectsApp() {
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<any>(null);
  const [members, setMembers] = useState<any[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const token = getToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };

  const loadProjects = () => {
    setLoading(true);
    fetch(`${API}/projects`, { headers })
      .then(r => r.json()).then(d => setProjects(d.data || []))
      .catch(() => {}).finally(() => setLoading(false));
  };

  useEffect(() => { loadProjects(); }, []);

  const handleSelect = (p: any) => {
    setSelected(p);
    fetch(`${API}/projects/${p.id}/members`, { headers })
      .then(r => r.json()).then(d => setMembers(d.data || [])).catch(() => {});
  };

  const handleCreate = async () => {
    if (!name) return;
    setSaving(true);
    try {
      await fetch(`${API}/projects`, { method: 'POST', headers, body: JSON.stringify({ name, description }) });
      setCreateOpen(false); setName(''); setDescription(''); loadProjects();
    } catch { } finally { setSaving(false); }
  };

  const handleArchive = async (id: string) => {
    await fetch(`${API}/projects/${id}/archive`, { method: 'POST', headers }).catch(() => {});
    loadProjects();
  };

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}><CircularProgress /></Box>;

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h5" fontWeight={700}>Projects</Typography>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setCreateOpen(true)}>New Project</Button>
      </Stack>

      <Grid container spacing={2}>
        {projects.map((p) => (
          <Grid item xs={12} sm={6} md={4} key={p.id}>
            <Card variant="outlined" sx={{ borderColor: selected?.id === p.id ? 'primary.main' : 'divider' }}>
              <CardActionArea onClick={() => handleSelect(p)}>
                <CardContent>
                  <Stack direction="row" alignItems="center" spacing={1} mb={1}>
                    <FolderIcon color="primary" />
                    <Typography variant="h6" fontWeight={600}>{p.name}</Typography>
                    {p.archived_at && <Chip label="archived" size="small" color="default" />}
                  </Stack>
                  <Typography variant="body2" color="text.secondary" noWrap>{p.description || 'No description'}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {new Date(p.created_at).toLocaleDateString()}
                  </Typography>
                </CardContent>
              </CardActionArea>
            </Card>
          </Grid>
        ))}
        {projects.length === 0 && (
          <Grid item xs={12}>
            <Box sx={{ textAlign: 'center', py: 8 }}>
              <FolderIcon sx={{ fontSize: 64, color: 'text.disabled', mb: 2 }} />
              <Typography color="text.secondary">No projects yet. Create your first project.</Typography>
            </Box>
          </Grid>
        )}
      </Grid>

      {selected && (
        <Card variant="outlined" sx={{ mt: 3 }}>
          <CardContent>
            <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}>
              <Stack direction="row" alignItems="center" spacing={1}>
                <PeopleIcon />
                <Typography variant="h6">{selected.name} — Members</Typography>
              </Stack>
              <IconButton size="small" onClick={() => handleArchive(selected.id)} title="Archive">
                <ArchiveIcon />
              </IconButton>
            </Stack>
            <Divider sx={{ mb: 1 }} />
            <List dense>
              {members.map((m: any) => (
                <ListItem key={m.user_id}>
                  <ListItemAvatar><Avatar sx={{ width: 32, height: 32, fontSize: 14 }}>{m.email?.[0]?.toUpperCase()}</Avatar></ListItemAvatar>
                  <ListItemText primary={m.email} secondary={m.role} />
                </ListItem>
              ))}
              {members.length === 0 && <Typography variant="body2" color="text.secondary">No members loaded.</Typography>}
            </List>
          </CardContent>
        </Card>
      )}

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)}>
        <DialogTitle>New Project</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '16px !important', minWidth: 360 }}>
          <TextField label="Project name" value={name} onChange={e => setName(e.target.value)} size="small" autoFocus />
          <TextField label="Description (optional)" value={description} onChange={e => setDescription(e.target.value)} size="small" multiline rows={2} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreate} disabled={saving || !name}>
            {saving ? <CircularProgress size={18} /> : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
