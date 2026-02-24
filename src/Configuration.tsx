import { 
  Box, 
  Typography, 
  Paper, 
  Table, 
  TableBody, 
  TableCell, 
  TableContainer, 
  TableHead, 
  TableRow, 
  Chip,
  CircularProgress,
  Container,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Switch,
  FormControlLabel,
  Grid,
  Divider
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useAppStore } from './store';

export default function Configuration() {
  const { user, theme, setTheme, language, setLanguage } = useAppStore();

  const { data: users, isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: () => fetch('/api/users', {
      headers: { 'x-user-id': user?.id || '' }
    }).then(res => res.json()),
    enabled: user?.role === 'ADMIN'
  });

  const labels = {
    es: {
      title: 'Configuración',
      usersTitle: 'Gestión de Usuarios',
      appearance: 'Apariencia y Preferencias',
      theme: 'Tema Oscuro',
      language: 'Idioma',
      name: 'Nombre',
      email: 'Email',
      role: 'Rol',
      id: 'ID'
    },
    en: {
      title: 'Configuration',
      usersTitle: 'User Management',
      appearance: 'Appearance & Preferences',
      theme: 'Dark Mode',
      language: 'Language',
      name: 'Name',
      email: 'Email',
      role: 'Role',
      id: 'ID'
    }
  }[language];

  return (
    <Container maxWidth="lg" sx={{ mt: 4, pb: 8 }}>
      <Typography variant="h4" gutterBottom fontWeight="bold" sx={{ mb: 4 }}>
        {labels.title}
      </Typography>

      <Grid container spacing={4}>
        {/* Preferencias */}
        <Grid size={{ xs: 12, md: 4 }}>
          <Paper sx={{ p: 3, borderRadius: 3 }}>
            <Typography variant="h6" gutterBottom fontWeight="bold">
              {labels.appearance}
            </Typography>
            <Divider sx={{ mb: 3 }} />
            
            <Box sx={{ mb: 3 }}>
              <FormControlLabel
                control={
                  <Switch 
                    checked={theme === 'dark'} 
                    onChange={(e) => setTheme(e.target.checked ? 'dark' : 'light')} 
                  />
                }
                label={labels.theme}
              />
            </Box>

            <FormControl fullWidth size="small">
              <InputLabel>{labels.language}</InputLabel>
              <Select
                value={language}
                label={labels.language}
                onChange={(e) => setLanguage(e.target.value as 'es' | 'en')}
              >
                <MenuItem value="es">Español</MenuItem>
                <MenuItem value="en">English</MenuItem>
              </Select>
            </FormControl>
          </Paper>
        </Grid>

        {/* Usuarios */}
        {user?.role === 'ADMIN' && (
          <Grid size={{ xs: 12, md: 8 }}>
            <Paper sx={{ p: 3, borderRadius: 3 }}>
              <Typography variant="h6" gutterBottom fontWeight="bold">
                {labels.usersTitle}
              </Typography>
              <Divider sx={{ mb: 3 }} />

              {isLoading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>
              ) : (
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ fontWeight: 'bold' }}>{labels.name}</TableCell>
                        <TableCell sx={{ fontWeight: 'bold' }}>{labels.email}</TableCell>
                        <TableCell sx={{ fontWeight: 'bold' }}>{labels.role}</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {Array.isArray(users) && users.map((u: any) => (
                        <TableRow key={u.id} hover>
                          <TableCell>{u.name || 'Sin nombre'}</TableCell>
                          <TableCell>{u.email}</TableCell>
                          <TableCell>
                            <Chip 
                              label={u.role} 
                              size="small" 
                              color={u.role === 'ADMIN' ? 'secondary' : 'default'}
                              variant={u.role === 'ADMIN' ? 'filled' : 'outlined'}
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </Paper>
          </Grid>
        )}
      </Grid>
    </Container>
  );
}
