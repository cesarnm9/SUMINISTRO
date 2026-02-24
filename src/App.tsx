import React, { useState } from 'react';
import { 
  ThemeProvider, 
  createTheme, 
  CssBaseline, 
  AppBar, 
  Toolbar, 
  Typography, 
  Tabs, 
  Tab, 
  Box, 
  Button, 
  Container,
  Paper,
  IconButton,
  TextField,
  Stack,
  Link
} from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import SurveyForm from './SurveyForm';
import Statistics from './Statistics';
import Configuration from './Configuration';
import { useAppStore } from './store';
import LogoutIcon from '@mui/icons-material/Logout';
import SettingsIcon from '@mui/icons-material/Settings';

const theme = createTheme({
  palette: {
    primary: { main: '#00529B' }, // SGS Blue
    secondary: { main: '#F27D26' }, // SGS Orange
    background: { default: '#f8f9fa' },
  },
  typography: {
    fontFamily: '"Inter", "Helvetica", "Arial", sans-serif',
    h6: { fontWeight: 600 },
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: { textTransform: 'none', borderRadius: 8 },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: { boxShadow: '0px 2px 4px rgba(0,0,0,0.05)' },
      },
    },
  },
});

const queryClient = new QueryClient();

function MainContent() {
  const { user, setUser, theme: appTheme, language } = useAppStore();
  const [tab, setTab] = useState(0);

  const handleLogout = () => {
    setUser(null);
  };

  const labels = {
    es: { form: 'Formulario', stats: 'Estadísticas', config: 'Configuración', title: 'Supply Chain Survey' },
    en: { form: 'Survey Form', stats: 'Statistics', config: 'Configuration', title: 'Supply Chain Survey' }
  }[language];

  return (
    <Box sx={{ flexGrow: 1 }}>
      <AppBar position="static" color="inherit" elevation={0} sx={{ borderBottom: '1px solid #eee' }}>
        <Container maxWidth="lg">
          <Toolbar disableGutters>
            <Typography variant="h6" color="primary" sx={{ flexGrow: 1, fontWeight: 'bold' }}>
              {labels.title}
            </Typography>
            
            <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mr: 4 }}>
              <Tab label={labels.form} />
              <Tab label={labels.stats} />
              {user?.role === 'ADMIN' && <Tab label={labels.config} icon={<SettingsIcon sx={{ fontSize: '1rem' }} />} iconPosition="start" />}
            </Tabs>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Typography variant="body2" sx={{ display: { xs: 'none', sm: 'block' } }}>
                {user?.name}
              </Typography>
              <IconButton onClick={handleLogout} color="inherit" size="small">
                <LogoutIcon fontSize="small" />
              </IconButton>
            </Box>
          </Toolbar>
        </Container>
      </AppBar>

      <Box sx={{ mt: 2 }}>
        {tab === 0 && <SurveyForm />}
        {tab === 1 && <Statistics />}
        {tab === 2 && <Configuration />}
      </Box>
    </Box>
  );
}

function AuthPage() {
  const { setUser } = useAppStore();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const endpoint = isLogin ? '/api/auth/login' : '/api/auth/register';
    const body = isLogin ? { email, password } : { email, password, name };

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (res.ok) {
        setUser(data);
      } else {
        setError(data.details ? `${data.error}: ${data.details}` : data.error);
      }
    } catch (err) {
      setError('Error de conexión o error en el servidor');
    }
  };

  return (
    <Box sx={{ 
      height: '100vh', 
      display: 'flex', 
      flexDirection: 'column', 
      alignItems: 'center', 
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #00529B 0%, #003366 100%)',
      color: 'white'
    }}>
      <Paper sx={{ p: 5, textAlign: 'center', borderRadius: 4, maxWidth: 400, width: '100%' }}>
        <Typography variant="h4" gutterBottom fontWeight="bold" color="primary">SGS</Typography>
        <Typography variant="h6" gutterBottom color="text.primary">Supply Chain Survey</Typography>
        
        <form onSubmit={handleSubmit}>
          <Stack spacing={2} sx={{ mt: 2 }}>
            {!isLogin && (
              <TextField 
                label="Nombre completo" 
                fullWidth 
                required 
                value={name} 
                onChange={(e) => setName(e.target.value)}
              />
            )}
            <TextField 
              label="Email" 
              type="email" 
              fullWidth 
              required 
              value={email} 
              onChange={(e) => setEmail(e.target.value)}
            />
            <TextField 
              label="Contraseña" 
              type="password" 
              fullWidth 
              required 
              value={password} 
              onChange={(e) => setPassword(e.target.value)}
            />
            {error && <Typography color="error" variant="caption">{error}</Typography>}
            <Button 
              variant="contained" 
              size="large" 
              fullWidth 
              type="submit"
              sx={{ py: 1.5, fontSize: '1rem' }}
            >
              {isLogin ? 'Iniciar sesión' : 'Registrarse'}
            </Button>
            <Link 
              component="button" 
              variant="body2" 
              onClick={() => setIsLogin(!isLogin)}
              sx={{ color: 'primary.main' }}
            >
              {isLogin ? '¿No tienes cuenta? Regístrate' : '¿Ya tienes cuenta? Inicia sesión'}
            </Link>
          </Stack>
        </form>
      </Paper>
      <Typography variant="caption" sx={{ mt: 4, opacity: 0.7 }}>
        © 2024 SGS SA. Todos los derechos reservados.
      </Typography>
    </Box>
  );
}

export default function App() {
  const { user, theme: appTheme } = useAppStore();

  const dynamicTheme = createTheme({
    palette: {
      mode: appTheme,
      primary: { main: '#00529B' }, // SGS Blue
      secondary: { main: '#F27D26' }, // SGS Orange
      background: { default: appTheme === 'light' ? '#f8f9fa' : '#121212' },
    },
    typography: {
      fontFamily: '"Inter", "Helvetica", "Arial", sans-serif',
      h6: { fontWeight: 600 },
    },
    components: {
      MuiButton: {
        styleOverrides: {
          root: { textTransform: 'none', borderRadius: 8 },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: { boxShadow: '0px 2px 4px rgba(0,0,0,0.05)' },
        },
      },
    },
  });

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={dynamicTheme}>
        <CssBaseline />
        {user ? <MainContent /> : <AuthPage />}
      </ThemeProvider>
    </QueryClientProvider>
  );
}
