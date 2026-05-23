import React, { useState } from 'react';
import { Box, Button, Card, CardContent, CircularProgress, TextField, Typography, Alert } from '@mui/material';
import { useNavigate } from 'react-router-dom';

const API = import.meta.env.VITE_API_GATEWAY_URL || 'http://localhost:8080';

export function RegisterPage() {
  const [orgName, setOrgName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleRegister = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orgName, email, password, displayName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || 'Registration failed');
      navigate('/login');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'grey.100' }}>
      <Card sx={{ width: 400, p: 2 }}>
        <CardContent>
          <Typography variant="h5" gutterBottom>Create your organization</Typography>
          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
          <TextField fullWidth label="Organization name" value={orgName} onChange={(e) => setOrgName(e.target.value)} sx={{ mb: 2 }} />
          <TextField fullWidth label="Your name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} sx={{ mb: 2 }} />
          <TextField fullWidth label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} sx={{ mb: 2 }} />
          <TextField fullWidth label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} sx={{ mb: 2 }} />
          <Button fullWidth variant="contained" size="large" onClick={handleRegister} disabled={loading}>
            {loading ? <CircularProgress size={24} /> : 'Create Account'}
          </Button>
          <Button fullWidth sx={{ mt: 1 }} onClick={() => navigate('/login')}>Already have an account?</Button>
        </CardContent>
      </Card>
    </Box>
  );
}
