import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import federation from '@originjs/vite-plugin-federation';
export default defineConfig({ plugins: [react(), federation({ name: 'mfe_data_preparation', filename: 'remoteEntry.js', exposes: { './App': './src/App.tsx' }, shared: ['react','react-dom','@mui/material'] })], server: { port: 3004, host: '0.0.0.0' }, preview: { port: 3004, host: '0.0.0.0' }, build: { target: 'esnext' } });
