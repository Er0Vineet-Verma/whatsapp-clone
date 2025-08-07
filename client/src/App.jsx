// src/App.jsx
import React, { lazy, Suspense } from 'react';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';

import AccountProvider from './context/AccountProvider';
import { SocketProvider } from './context/SocketContext';

import Loader from './components/loader/Loader';
import './App.css';

// Lazy load Messenger component for code splitting and performance
const Messenger = lazy(() => import('./components/Messenger'));

// Define Material-UI theme consistent with WhatsApp style
const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#00a884',
      light: '#26d0ce',
      dark: '#005c4b',
    },
    secondary: {
      main: '#f0f2f5',
      light: '#ffffff',
      dark: '#e4e6ea',
    },
    background: {
      default: '#f0f2f5',
      paper: '#ffffff',
    },
  },
  typography: {
    fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
    fontSize: 14,
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          borderRadius: 8,
        },
      },
    },
  },
});

// Your Google OAuth client ID
const CLIENT_ID = '996681011059-f0coidjpani3lhp5f5drvd7vuv3s4vsl.apps.googleusercontent.com';

function App() {
  return (
    <GoogleOAuthProvider clientId={CLIENT_ID}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <AccountProvider>
          {/* SocketProvider depends on account information */}
          <SocketProvider>
            {/* Suspense shows loader while Messenger lazily loads */}
            <Suspense fallback={<Loader />}>
              <Messenger />
            </Suspense>
          </SocketProvider>
        </AccountProvider>
      </ThemeProvider>
    </GoogleOAuthProvider>
  );
}

export default App;
