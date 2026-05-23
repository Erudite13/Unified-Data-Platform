import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { AppShell } from './components/AppShell';
import { ProtectedRoute } from './components/ProtectedRoute';
import { MfePage } from './pages/MfePage';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
});

const theme = createTheme({
  palette: { mode: 'light', primary: { main: '#1a56db' } },
  typography: { fontFamily: '"Inter", "Roboto", sans-serif' },
});

export default function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route
              path="/*"
              element={
                <ProtectedRoute>
                  <AppShell>
                    <Routes>
                      <Route path="/" element={<Navigate to="/projects" replace />} />
                      <Route path="/projects/*"    element={<MfePage name="projects" />} />
                      <Route path="/sources/*"     element={<MfePage name="sources" />} />
                      <Route path="/flow/*"        element={<MfePage name="flow" />} />
                      <Route path="/datasets/*"    element={<MfePage name="datasets" />} />
                      <Route path="/sql/*"         element={<MfePage name="sql" />} />
                      <Route path="/notebooks/*"   element={<MfePage name="notebooks" />} />
                      <Route path="/prep/*"        element={<MfePage name="prep" />} />
                      <Route path="/catalog/*"     element={<MfePage name="catalog" />} />
                      <Route path="/governance/*"  element={<MfePage name="governance" />} />
                      <Route path="/bi/*"          element={<MfePage name="bi" />} />
                      <Route path="/monitoring/*"  element={<MfePage name="monitoring" />} />
                    </Routes>
                  </AppShell>
                </ProtectedRoute>
              }
            />
          </Routes>
        </BrowserRouter>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
