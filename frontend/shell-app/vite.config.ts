import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import federation from '@originjs/vite-plugin-federation';

export default defineConfig({
  plugins: [
    react(),
    federation({
      name: 'shell',
      remotes: {
        mfe_auth:             process.env.VITE_MFE_AUTH_URL             || 'http://localhost:3001/assets/remoteEntry.js',
        mfe_projects:         process.env.VITE_MFE_PROJECTS_URL         || 'http://localhost:3002/assets/remoteEntry.js',
        mfe_source_onboarding:process.env.VITE_MFE_SOURCE_ONBOARDING_URL|| 'http://localhost:3003/assets/remoteEntry.js',
        mfe_flow_canvas:      process.env.VITE_MFE_FLOW_CANVAS_URL      || 'http://localhost:3004/assets/remoteEntry.js',
        mfe_dataset_explorer: process.env.VITE_MFE_DATASET_EXPLORER_URL || 'http://localhost:3005/assets/remoteEntry.js',
        mfe_data_preparation: process.env.VITE_MFE_DATA_PREPARATION_URL || 'http://localhost:3006/assets/remoteEntry.js',
        mfe_sql_editor:       process.env.VITE_MFE_SQL_EDITOR_URL       || 'http://localhost:3007/assets/remoteEntry.js',
        mfe_notebook_studio:  process.env.VITE_MFE_NOTEBOOK_STUDIO_URL  || 'http://localhost:3008/assets/remoteEntry.js',
        mfe_catalog:          process.env.VITE_MFE_CATALOG_URL          || 'http://localhost:3009/assets/remoteEntry.js',
        mfe_governance:       process.env.VITE_MFE_GOVERNANCE_URL       || 'http://localhost:3010/assets/remoteEntry.js',
        mfe_bi_studio:        process.env.VITE_MFE_BI_STUDIO_URL        || 'http://localhost:3011/assets/remoteEntry.js',
        mfe_monitoring:       process.env.VITE_MFE_MONITORING_URL       || 'http://localhost:3012/assets/remoteEntry.js',
      },
      shared: {
        react: { singleton: true, requiredVersion: '^18.3.1' },
        'react-dom': { singleton: true, requiredVersion: '^18.3.1' },
        'react-router-dom': { singleton: true, requiredVersion: '^6.28.0' },
        zustand: { singleton: true, requiredVersion: '^5.0.2' },
      },
    }),
  ],
  server: { port: 3000, host: '0.0.0.0' },
  preview: { port: 3000, host: '0.0.0.0' },
  build: { target: 'esnext' },
});
