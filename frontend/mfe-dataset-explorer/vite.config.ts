import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import federation from '@originjs/vite-plugin-federation';
export default defineConfig({
  plugins: [react(), federation({
    name: 'mfe_dataset_explorer', filename: 'remoteEntry.js',
    exposes: { './App': './src/App.tsx' },
    shared: { react: { singleton: true, requiredVersion: '^18.3.1' }, 'react-dom': { singleton: true }, zustand: { singleton: true } },
  })],
  server: { port: 3005, host: '0.0.0.0' }, preview: { port: 3005, host: '0.0.0.0' }, build: { target: 'esnext' },
});
