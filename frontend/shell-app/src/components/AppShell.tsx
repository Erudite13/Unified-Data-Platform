import React, { useState } from 'react';
import {
  AppBar, Box, CssBaseline, Drawer, IconButton, List, ListItem,
  ListItemButton, ListItemIcon, ListItemText, Toolbar, Typography, Tooltip,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import DashboardIcon from '@mui/icons-material/Dashboard';
import AccountTreeIcon from '@mui/icons-material/AccountTree';
import StorageIcon from '@mui/icons-material/Storage';
import CodeIcon from '@mui/icons-material/Code';
import BookIcon from '@mui/icons-material/Book';
import SearchIcon from '@mui/icons-material/Search';
import PolicyIcon from '@mui/icons-material/Policy';
import BarChartIcon from '@mui/icons-material/BarChart';
import MonitorHeartIcon from '@mui/icons-material/MonitorHeart';
import UploadIcon from '@mui/icons-material/Upload';
import BubbleChartIcon from '@mui/icons-material/BubbleChart';
import LogoutIcon from '@mui/icons-material/Logout';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/auth.store';

const DRAWER_WIDTH = 220;

const NAV_ITEMS = [
  { label: 'Projects',        path: '/projects',         icon: <DashboardIcon /> },
  { label: 'Flow Canvas',     path: '/flow',             icon: <AccountTreeIcon /> },
  { label: 'Data Sources',    path: '/sources',          icon: <UploadIcon /> },
  { label: 'Datasets',        path: '/datasets',         icon: <StorageIcon /> },
  { label: 'SQL Editor',      path: '/sql',              icon: <CodeIcon /> },
  { label: 'Notebooks',       path: '/notebooks',        icon: <BookIcon /> },
  { label: 'Data Prep',       path: '/prep',             icon: <BubbleChartIcon /> },
  { label: 'Catalog',         path: '/catalog',          icon: <SearchIcon /> },
  { label: 'Governance',      path: '/governance',       icon: <PolicyIcon /> },
  { label: 'BI Studio',       path: '/bi',               icon: <BarChartIcon /> },
  { label: 'Monitoring',      path: '/monitoring',       icon: <MonitorHeartIcon /> },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  const navigate = useNavigate();
  const location = useLocation();
  const { email, clearAuth } = useAuthStore();

  const handleLogout = () => { clearAuth(); navigate('/login'); };

  return (
    <Box sx={{ display: 'flex', height: '100vh' }}>
      <CssBaseline />
      <AppBar position="fixed" sx={{ zIndex: (t) => t.zIndex.drawer + 1 }}>
        <Toolbar sx={{ gap: 1 }}>
          <IconButton color="inherit" edge="start" onClick={() => setOpen((o) => !o)}>
            <MenuIcon />
          </IconButton>
          <Typography variant="h6" sx={{ flex: 1 }}>Unified Data Platform</Typography>
          <Typography variant="body2" sx={{ opacity: 0.8, mr: 1 }}>{email}</Typography>
          <Tooltip title="Logout">
            <IconButton color="inherit" onClick={handleLogout}><LogoutIcon /></IconButton>
          </Tooltip>
        </Toolbar>
      </AppBar>
      <Drawer
        variant="persistent"
        open={open}
        sx={{ width: DRAWER_WIDTH, flexShrink: 0, '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box' } }}
      >
        <Toolbar />
        <List dense>
          {NAV_ITEMS.map((item) => (
            <ListItem key={item.path} disablePadding>
              <ListItemButton
                selected={location.pathname.startsWith(item.path)}
                onClick={() => navigate(item.path)}
              >
                <ListItemIcon sx={{ minWidth: 36 }}>{item.icon}</ListItemIcon>
                <ListItemText primary={item.label} />
              </ListItemButton>
            </ListItem>
          ))}
        </List>
      </Drawer>
      <Box component="main" sx={{ flexGrow: 1, ml: open ? `${DRAWER_WIDTH}px` : 0, mt: '64px', overflow: 'auto', p: 3, transition: 'margin 0.2s' }}>
        {children}
      </Box>
    </Box>
  );
}
