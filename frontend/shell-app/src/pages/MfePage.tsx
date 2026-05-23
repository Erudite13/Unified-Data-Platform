import React, { Suspense, lazy } from 'react';
import { Box, CircularProgress, Typography } from '@mui/material';

function loadRemote(moduleName: string) {
  return lazy(() =>
    // @ts-ignore — Module Federation dynamic imports
    import(moduleName).catch(() => ({
      default: () => (
        <Box sx={{ p: 4, textAlign: 'center' }}>
          <Typography color="text.secondary">
            MFE not available. Start the remote app first.
          </Typography>
        </Box>
      ),
    }))
  );
}

const MfeComponents: Record<string, React.LazyExoticComponent<any>> = {
  projects:    loadRemote('mfe_projects/App'),
  sources:     loadRemote('mfe_source_onboarding/App'),
  flow:        loadRemote('mfe_flow_canvas/App'),
  datasets:    loadRemote('mfe_dataset_explorer/App'),
  prep:        loadRemote('mfe_data_preparation/App'),
  sql:         loadRemote('mfe_sql_editor/App'),
  notebooks:   loadRemote('mfe_notebook_studio/App'),
  catalog:     loadRemote('mfe_catalog/App'),
  governance:  loadRemote('mfe_governance/App'),
  bi:          loadRemote('mfe_bi_studio/App'),
  monitoring:  loadRemote('mfe_monitoring/App'),
};

export function MfePage({ name }: { name: string }) {
  const Component = MfeComponents[name];
  if (!Component) return <Typography>Unknown MFE: {name}</Typography>;
  return (
    <Suspense fallback={<Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}><CircularProgress /></Box>}>
      <Component />
    </Suspense>
  );
}
