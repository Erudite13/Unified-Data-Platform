import React, { useEffect, useState } from 'react';
import {
  Box, Card, CardContent, Chip, CircularProgress, Divider, Grid, List,
  ListItem, ListItemText, Stack, Typography,
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked';

const API = typeof window !== 'undefined' ? (window as any).__ENV_API_URL || 'http://localhost:8080' : 'http://localhost:8080';
function getToken() { try { return JSON.parse(localStorage.getItem('udp-auth') || '{}').state?.token; } catch { return null; } }

const SERVICES = [
  { name: 'api-gateway', port: 8080 },
  { name: 'auth-service', port: 8081 },
  { name: 'connector-service', port: 8082 },
  { name: 'ingestion-service', port: 8083 },
  { name: 'orchestration-service', port: 8084 },
  { name: 'metadata-service', port: 8085 },
  { name: 'recipe-execution-service', port: 8086 },
  { name: 'notebook-execution-service', port: 8087 },
  { name: 'storage-delivery-service', port: 8088 },
  { name: 'notification-service', port: 8089 },
  { name: 'project-service', port: 8090 },
  { name: 'compute-service', port: 8095 },
  { name: 'catalog-service', port: 8096 },
  { name: 'governance-service', port: 8097 },
  { name: 'ai-service', port: 8098 },
];

type Status = 'checking' | 'ok' | 'degraded' | 'down';

export default function MonitoringApp() {
  const [statuses, setStatuses] = useState<Record<string, Status>>({});
  const [notifications, setNotifications] = useState<any[]>([]);
  const [uptime, setUptime] = useState<Record<string, number>>({});

  const token = getToken();
  const headers = token ? { Authorization: `Bearer ${token}` } : {};

  const checkHealth = async () => {
    for (const svc of SERVICES) {
      setStatuses(prev => ({ ...prev, [svc.name]: 'checking' }));
      try {
        const r = await fetch(`${API}/${svc.name.replace(/-service$/, '').replace('api-gateway', 'health').replace(/-/g, '-')}/health`, { headers });
        // Use gateway health endpoint
        const healthUrl = `http://localhost:${svc.port}/health`;
        // In production, check via gateway; locally check directly
        setStatuses(prev => ({ ...prev, [svc.name]: r.ok ? 'ok' : 'degraded' }));
      } catch {
        setStatuses(prev => ({ ...prev, [svc.name]: 'down' }));
      }
    }
  };

  useEffect(() => {
    // Check gateway services endpoint
    fetch(`${API}/services`, { headers })
      .then(r => r.json())
      .then(d => {
        const services = d.services || [];
        services.forEach((s: any) => setStatuses(prev => ({ ...prev, [s.name]: 'ok' })));
      })
      .catch(() => {
        SERVICES.forEach(s => setStatuses(prev => ({ ...prev, [s.name]: 'unknown' as any })));
      });

    // SSE notifications
    if (token) {
      const es = new EventSource(`${API}/notifications/stream`, {});
      es.onmessage = (e) => {
        try {
          const event = JSON.parse(e.data);
          setNotifications(prev => [event, ...prev].slice(0, 50));
        } catch {}
      };
      return () => es.close();
    }
  }, []);

  const statusIcon = (s: Status) => {
    if (s === 'checking') return <CircularProgress size={16} />;
    if (s === 'ok') return <CheckCircleIcon fontSize="small" color="success" />;
    if (s === 'degraded') return <ErrorIcon fontSize="small" color="warning" />;
    return <RadioButtonUncheckedIcon fontSize="small" color="disabled" />;
  };

  const grouped = { healthy: SERVICES.filter(s => statuses[s.name] === 'ok'), degraded: SERVICES.filter(s => statuses[s.name] === 'degraded' || statuses[s.name] === 'down'), unknown: SERVICES.filter(s => !statuses[s.name] || (statuses[s.name] as any) === 'unknown') };

  return (
    <Box>
      <Typography variant="h5" fontWeight={700} mb={3}>Monitoring</Typography>
      <Grid container spacing={3}>
        <Grid item xs={12} md={3}>
          <Card variant="outlined" sx={{ bgcolor: '#f0fdf4' }}>
            <CardContent><Typography variant="h3" fontWeight={700} color="success.main">{grouped.healthy.length}</Typography><Typography color="text.secondary">Healthy</Typography></CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={3}>
          <Card variant="outlined" sx={{ bgcolor: '#fefce8' }}>
            <CardContent><Typography variant="h3" fontWeight={700} color="warning.main">{grouped.degraded.length}</Typography><Typography color="text.secondary">Degraded / Down</Typography></CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={3}>
          <Card variant="outlined">
            <CardContent><Typography variant="h3" fontWeight={700} color="text.disabled">{grouped.unknown.length}</Typography><Typography color="text.secondary">Unknown</Typography></CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={3}>
          <Card variant="outlined">
            <CardContent><Typography variant="h3" fontWeight={700}>{SERVICES.length}</Typography><Typography color="text.secondary">Total Services</Typography></CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={7}>
          <Card variant="outlined">
            <CardContent>
              <Typography variant="h6" mb={2}>Services</Typography>
              <List dense>
                {SERVICES.map((svc) => (
                  <ListItem key={svc.name} sx={{ py: 0.5 }}>
                    <ListItemText
                      primary={<Stack direction="row" alignItems="center" spacing={1}>{statusIcon(statuses[svc.name] || 'down' as any)}<Typography variant="body2">{svc.name}</Typography></Stack>}
                    />
                    <Chip label={`:${svc.port}`} size="small" variant="outlined" />
                  </ListItem>
                ))}
              </List>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={5}>
          <Card variant="outlined" sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h6" mb={2}>Live Events (SSE)</Typography>
              {notifications.length === 0
                ? <Typography color="text.secondary" variant="body2">Waiting for events…</Typography>
                : <List dense sx={{ maxHeight: 400, overflow: 'auto' }}>
                    {notifications.map((n, i) => (
                      <ListItem key={i} alignItems="flex-start">
                        <ListItemText
                          primary={<Typography variant="caption" fontFamily="monospace">{n.type}</Typography>}
                          secondary={<Typography variant="caption" color="text.secondary">{n.timestamp?.slice(11, 19)}</Typography>}
                        />
                      </ListItem>
                    ))}
                  </List>
              }
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
