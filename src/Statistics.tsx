import React, { useState } from 'react';
import { 
  Box, 
  Container, 
  Grid, 
  Paper, 
  Typography, 
  Stack, 
  Card, 
  CardContent,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Button,
  CircularProgress
} from '@mui/material';
import ReactECharts from 'echarts-for-react';
import { useQuery } from '@tanstack/react-query';
import DownloadIcon from '@mui/icons-material/Download';
import * as XLSX from 'xlsx';
import { useAppStore } from './store';

export default function Statistics() {
  const [filters, setFilters] = useState<any>({});

  const { user } = useAppStore();

  const { data, isLoading } = useQuery({
    queryKey: ['stats', user?.id],
    queryFn: () => fetch('/api/stats', {
      headers: {
        'x-user-id': user?.id || ''
      }
    }).then(res => res.json()),
    enabled: !!user?.id
  });

  if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}><CircularProgress /></Box>;

  if (!data || data.error || !data.topSections || !data.surveys) {
    return (
      <Box sx={{ p: 4, textAlign: 'center' }}>
        <Typography color="error">
          {data?.error || "No se pudieron cargar las estadísticas. Asegúrese de tener encuestas enviadas."}
        </Typography>
      </Box>
    );
  }

  const exportToExcel = () => {
    if (!data || !data.surveys) return;
    const wb = XLSX.utils.book_new();
    
    // Summary
    const summaryData = data.surveys.map((s: any) => ({
      ID: s.id,
      Cliente: s.clientName,
      Proyecto: s.projectName,
      Presupuesto: s.projectBudget,
      Usuario: s.user?.email,
      Fecha: new Date(s.createdAt).toLocaleDateString(),
      Estado: s.status
    }));
    const ws1 = XLSX.utils.json_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(wb, ws1, "Resumen");

    XLSX.writeFile(wb, "SGS_SupplyChain_Stats.xlsx");
  };

  const barOption = {
    title: { text: 'Incidencias por Sección' },
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', data: data.topSections.map((s: any) => s.name), axisLabel: { rotate: 45 } },
    yAxis: { type: 'value' },
    series: [{
      data: data.topSections.map((s: any) => s.value),
      type: 'bar',
      itemStyle: { color: '#1976d2' }
    }]
  };

  const pieOption = {
    title: { text: 'Distribución de Problemas', left: 'center' },
    tooltip: { trigger: 'item' },
    series: [{
      name: 'Sección',
      type: 'pie',
      radius: '50%',
      data: data.topSections,
      emphasis: {
        itemStyle: { shadowBlur: 10, shadowOffsetX: 0, shadowColor: 'rgba(0, 0, 0, 0.5)' }
      }
    }]
  };

  // Consultant distribution
  const consultantData = data.surveys.reduce((acc: any, s: any) => {
    const name = s.user?.name || s.user?.email || 'Desconocido';
    acc[name] = (acc[name] || 0) + 1;
    return acc;
  }, {});

  const consultantChartOption = {
    title: { text: 'Encuestas por Consultor', left: 'center' },
    tooltip: { trigger: 'item' },
    series: [
      {
        name: 'Encuestas',
        type: 'pie',
        radius: ['40%', '70%'],
        avoidLabelOverlap: false,
        itemStyle: { borderRadius: 10, borderColor: '#fff', borderWidth: 2 },
        label: { show: false, position: 'center' },
        emphasis: { label: { show: true, fontSize: '18', fontWeight: 'bold' } },
        labelLine: { show: false },
        data: Object.entries(consultantData).map(([name, value]) => ({ name, value }))
      }
    ]
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Stack spacing={4}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="h4" fontWeight="bold">Dashboard de Estadísticas</Typography>
          <Button variant="contained" startIcon={<DownloadIcon />} onClick={exportToExcel}>
            Exportar Global
          </Button>
        </Box>

        {/* KPIs */}
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Card sx={{ bgcolor: 'primary.main', color: 'white' }}>
              <CardContent>
                <Typography variant="subtitle2">Total Encuestas</Typography>
                <Typography variant="h3">{data.totalSurveys}</Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Card sx={{ bgcolor: 'success.main', color: 'white' }}>
              <CardContent>
                <Typography variant="subtitle2">Problemas Detectados</Typography>
                <Typography variant="h3">{data.totalProblems}</Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Card sx={{ bgcolor: 'warning.main', color: 'white' }}>
              <CardContent>
                <Typography variant="subtitle2">Media por Encuesta</Typography>
                <Typography variant="h3">{data.avgProblems.toFixed(1)}</Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Charts */}
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, md: 6 }}>
            <Paper sx={{ p: 2 }}>
              <ReactECharts option={barOption} style={{ height: 400 }} />
            </Paper>
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Paper sx={{ p: 2 }}>
              <ReactECharts option={consultantChartOption} style={{ height: 400 }} />
            </Paper>
          </Grid>
        </Grid>

        {/* Table */}
        <Paper sx={{ p: 2 }}>
          <Typography variant="h6" gutterBottom>Últimas Encuestas</Typography>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Cliente</TableCell>
                  <TableCell>Proyecto</TableCell>
                  <TableCell>Usuario</TableCell>
                  <TableCell>Fecha</TableCell>
                  <TableCell>Estado</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.surveys.slice(0, 10).map((s: any) => (
                  <TableRow key={s.id}>
                    <TableCell>{s.clientName}</TableCell>
                    <TableCell>{s.projectName}</TableCell>
                    <TableCell>{s.user?.email}</TableCell>
                    <TableCell>{new Date(s.createdAt).toLocaleDateString()}</TableCell>
                    <TableCell>
                      <Box sx={{ 
                        px: 1, py: 0.5, borderRadius: 1, display: 'inline-block',
                        bgcolor: s.status === 'SUBMITTED' ? 'success.light' : 'warning.light',
                        color: s.status === 'SUBMITTED' ? 'success.dark' : 'warning.dark',
                        fontSize: '0.75rem', fontWeight: 'bold'
                      }}>
                        {s.status}
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      </Stack>
    </Container>
  );
}
