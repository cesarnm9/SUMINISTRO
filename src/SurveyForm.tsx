import React, { useState, useEffect } from 'react';
import { 
  Box, 
  Container, 
  Typography, 
  TextField, 
  MenuItem, 
  Grid, 
  Paper, 
  Checkbox, 
  FormControlLabel, 
  Accordion, 
  AccordionSummary, 
  AccordionDetails,
  Button,
  Divider,
  Radio,
  RadioGroup,
  FormControl,
  FormLabel,
  IconButton,
  Card,
  CardContent,
  Stack,
  CircularProgress,
  InputAdornment,
  Chip
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import SearchIcon from '@mui/icons-material/Search';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import SaveIcon from '@mui/icons-material/Save';
import SendIcon from '@mui/icons-material/Send';
import DeleteIcon from '@mui/icons-material/Delete';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { DEFAULT_CHECKLIST_TEMPLATE } from './constants';
import { useAppStore } from './store';
import * as XLSX from 'xlsx';

const schema = z.object({
  clientName: z.string().min(1, "Requerido"),
  projectName: z.string().min(1, "Requerido"),
  companySize: z.string().min(1, "Requerido"),
  projectBudget: z.string().min(1, "Requerido"),
});

export default function SurveyForm() {
  const { user, checklistTemplate, setChecklistTemplate } = useAppStore();
  const [selectedProblems, setSelectedProblems] = useState<Record<string, boolean>>({});
  const [solutionDetails, setSolutionDetails] = useState<Record<string, any>>({});
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [lastSurveyId, setLastSurveyId] = useState<string | null>(null);
  const [uploadingItem, setUploadingItem] = useState<string | null>(null);

  const { control, handleSubmit, formState: { errors }, reset } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      clientName: '',
      projectName: '',
      companySize: '',
      projectBudget: '',
    }
  });

  const resetForm = () => {
    reset({
      clientName: '',
      projectName: '',
      companySize: '',
      projectBudget: '',
    });
    setSelectedProblems({});
    setSolutionDetails({});
    setSearchTerm('');
  };

  useEffect(() => {
    if (checklistTemplate.length === 0) {
      setChecklistTemplate(DEFAULT_CHECKLIST_TEMPLATE);
    }
  }, []);

  const handleExcelImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const bstr = evt.target?.result;
      const wb = XLSX.read(bstr, { type: 'binary' });
      const wsname = wb.SheetNames[0];
      const ws = wb.Sheets[wsname];
      const data = XLSX.utils.sheet_to_json(ws);

      // Parse logic: group by 'Capitulo' or 'Seccion'
      const grouped: any = {};
      data.forEach((row: any) => {
        const section = row.Capitulo || row.Seccion || "General";
        const problem = row.Problema || row.Necesidad || row['Necesidades de cliente - problema'];
        if (!grouped[section]) grouped[section] = [];
        if (problem) grouped[section].push(problem);
      });

      const newTemplate = Object.entries(grouped).map(([section, problems]) => ({
        section,
        problems: Array.from(new Set(problems as string[]))
      }));

      setChecklistTemplate(newTemplate);
    };
    reader.readAsBinaryString(file);
  };

  const toggleProblem = (section: string, problem: string) => {
    const key = `${section}|${problem}`;
    setSelectedProblems(prev => {
      const next = { ...prev, [key]: !prev[key] };
      if (!next[key]) {
        const newDetails = { ...solutionDetails };
        delete newDetails[key];
        setSolutionDetails(newDetails);
      }
      return next;
    });
  };

  const updateSolutionDetail = (key: string, field: string, value: any) => {
    setSolutionDetails(prev => ({
      ...prev,
      [key]: { ...prev[key], [field]: value }
    }));
  };

  const handleFileUpload = async (key: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingItem(key);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      
      const contentType = res.headers.get("content-type");
      if (res.ok && contentType && contentType.includes("application/json")) {
        const data = await res.json();
        updateSolutionDetail(key, 'attachments', [...(solutionDetails[key]?.attachments || []), data]);
      } else {
        const text = await res.text();
        console.error("Upload failed:", res.status, text);
        alert(`Error al subir el archivo: ${res.statusText}`);
      }
    } catch (err) {
      console.error("Upload error:", err);
      alert("Error de red al subir el archivo.");
    } finally {
      setUploadingItem(null);
    }
  };

  const removeAttachment = (key: string, index: number) => {
    const attachments = [...(solutionDetails[key]?.attachments || [])];
    attachments.splice(index, 1);
    updateSolutionDetail(key, 'attachments', attachments);
  };

  const onSubmit = async (data: any, status: 'DRAFT' | 'SUBMITTED') => {
    setLoading(true);
    const items = Object.entries(selectedProblems)
      .filter(([_, selected]) => selected)
      .map(([key, _]) => {
        const [section, problemText] = key.split('|');
        const details = solutionDetails[key] || {};
        return {
          section,
          problemText,
          ...details
        };
      });

    const payload = {
      ...data,
      status,
      items
    };

    try {
      const res = await fetch('/api/surveys', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': user?.id || '',
        },
        body: JSON.stringify(payload)
      });

      const contentType = res.headers.get("content-type");
      if (res.ok && contentType && contentType.includes("application/json")) {
        const savedSurvey = await res.json();
        if (status === 'SUBMITTED') {
          setLastSurveyId(savedSurvey.id);
          setShowSuccess(true);
          // Trigger server-side integrations (Drive & Sheets)
          fetch(`/api/surveys/${savedSurvey.id}/integrate`, { 
            method: 'POST',
            headers: { 'x-user-id': user?.id || '' }
          })
          .then(async (res) => {
            const intContentType = res.headers.get("content-type");
            if (!res.ok) {
              const data = intContentType?.includes("application/json") ? await res.json() : { error: await res.text() };
              alert(`Error en integración: ${data.details || data.error || 'Error desconocido'}`);
            } else {
              console.log('Integración completada con éxito');
            }
          })
          .catch(err => {
            console.error(err);
            alert('Error de red al intentar la integración automática.');
          });
        } else {
          alert('Borrador guardado');
        }
      } else {
        const errorText = await res.text();
        console.error("Save failed:", res.status, errorText);
        alert(`Error al guardar: ${res.statusText}. ${errorText.substring(0, 100)}`);
      }
    } catch (err) {
      console.error(err);
      alert("Error inesperado al procesar la encuesta.");
    } finally {
      setLoading(false);
    }
  };

  const generatePDF = async () => {
    if (!lastSurveyId) return;
    
    setLoading(true);
    try {
      const res = await fetch(`/api/surveys/${lastSurveyId}`);
      const survey = await res.json();
      
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF();
      let y = 20;

      // Header
      doc.setFontSize(22);
      doc.setTextColor(0, 82, 155); // SGS Blue
      doc.text('SGS Supply Chain Survey', 105, y, { align: 'center' });
      y += 15;

      doc.setFontSize(12);
      doc.setTextColor(0, 0, 0);
      doc.text(`Cliente: ${survey.clientName}`, 20, y);
      doc.text(`Proyecto: ${survey.projectName}`, 120, y);
      y += 10;
      doc.text(`Facturación: ${survey.companySize}`, 20, y);
      doc.text(`Presupuesto: ${survey.projectBudget} M€`, 120, y);
      y += 10;
      doc.text(`Usuario: ${survey.user?.name || survey.user?.email || 'N/A'}`, 20, y);
      doc.text(`Fecha: ${new Date(survey.createdAt).toLocaleString('es-ES', { timeZone: 'Europe/Madrid' })}`, 120, y);
      y += 15;

      doc.setDrawColor(242, 125, 38); // SGS Orange
      doc.setLineWidth(1);
      doc.line(20, y, 190, y);
      y += 15;

      // Items
      survey.items.forEach((item: any, index: number) => {
        if (y > 250) {
          doc.addPage();
          y = 20;
        }

        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text(`${index + 1}. ${item.problemText}`, 20, y);
        y += 8;

        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text(`Sección: ${item.section}`, 25, y);
        y += 6;
        doc.text(`Tecnología: ${item.technology || 'N/A'}`, 25, y);
        y += 6;
        doc.text(`Funcionalidades: ${item.functionalities || 'N/A'}`, 25, y);
        y += 8;
        
        const splitDesc = doc.splitTextToSize(`Descripción: ${item.description || 'Sin descripción'}`, 160);
        doc.text(splitDesc, 25, y);
        y += (splitDesc.length * 5) + 5;

        // Attachments (simplified for MVP - just listing)
        if (item.attachments && item.attachments.length > 0) {
          doc.setFont('helvetica', 'italic');
          doc.text('Adjuntos:', 25, y);
          y += 5;
          item.attachments.forEach((att: any) => {
            doc.text(`- ${att.filename}`, 30, y);
            y += 5;
          });
          y += 5;
        }

        y += 5;
      });

      doc.save(`SGS_Survey_${survey.clientName}.pdf`);
    } catch (err) {
      console.error("PDF generation error:", err);
    } finally {
      setLoading(false);
    }
  };

  if (showSuccess) {
    return (
      <Container maxWidth="sm" sx={{ py: 10 }}>
        <Paper sx={{ p: 6, textAlign: 'center', borderRadius: 4, boxShadow: '0 10px 30px rgba(0,0,0,0.1)' }}>
          <CheckCircleIcon sx={{ fontSize: 100, color: 'success.main', mb: 2 }} />
          <Typography variant="h4" fontWeight="bold" gutterBottom color="primary">
            ¡Enviado con éxito!
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
            La encuesta ha sido registrada correctamente. El equipo de consultoría revisará los datos en breve.
          </Typography>
          <Stack spacing={2}>
            <Button 
              variant="contained" 
              size="large" 
              fullWidth
              onClick={generatePDF}
              sx={{ py: 1.5, fontSize: '1.1rem' }}
              startIcon={<SendIcon />}
            >
              Descargar Informe PDF
            </Button>
            <Button 
              variant="outlined" 
              size="large" 
              fullWidth
              onClick={() => {
                setShowSuccess(false);
                resetForm();
              }}
              sx={{ py: 1.5, fontSize: '1.1rem' }}
            >
              Crear nueva encuesta
            </Button>
          </Stack>
        </Paper>
      </Container>
    );
  }

  const filteredTemplate = (checklistTemplate || []).map(section => ({
    ...section,
    problems: (section.problems || []).filter((p: string) => 
      p.toLowerCase().includes(searchTerm.toLowerCase())
    )
  })).filter(section => section.problems && section.problems.length > 0);

  const selectedCount = Object.values(selectedProblems).filter(Boolean).length;

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Stack spacing={4}>
        {/* 1. Información General */}
        <Paper sx={{ p: 3, borderRadius: 2 }}>
          <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Box component="span" sx={{ bgcolor: 'primary.main', color: 'white', px: 1, borderRadius: 1 }}>1</Box>
            Información General
          </Typography>
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, md: 6 }}>
              <Controller
                name="clientName"
                control={control}
                render={({ field }) => (
                  <TextField {...field} label="Nombre Cliente" fullWidth error={!!errors.clientName} helperText={errors.clientName?.message} />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <Controller
                name="projectName"
                control={control}
                render={({ field }) => (
                  <TextField {...field} label="Proyecto" fullWidth error={!!errors.projectName} helperText={errors.projectName?.message} />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <Controller
                name="companySize"
                control={control}
                render={({ field }) => (
                  <TextField {...field} select label="Facturación Anual" fullWidth error={!!errors.companySize} helperText={errors.companySize?.message}>
                    <MenuItem value="<15 M">&lt;15 M</MenuItem>
                    <MenuItem value="15-30 M">15-30 M</MenuItem>
                    <MenuItem value=">30 M">&gt;30 M</MenuItem>
                  </TextField>
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <Controller
                name="projectBudget"
                control={control}
                render={({ field }) => (
                  <TextField 
                    {...field} 
                    type="number" 
                    label="Presupuesto Estimado (Millones €)" 
                    fullWidth 
                    error={!!errors.projectBudget} 
                    helperText={errors.projectBudget?.message}
                    slotProps={{
                      input: {
                        startAdornment: <InputAdornment position="start">M€</InputAdornment>,
                      }
                    }}
                  />
                )}
              />
            </Grid>
          </Grid>
        </Paper>

        {/* 2. Checklist de Problemas */}
        <Paper sx={{ p: 3, borderRadius: 2 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box component="span" sx={{ bgcolor: 'primary.main', color: 'white', px: 1, borderRadius: 1 }}>2</Box>
              Checklist de Problemas
            </Typography>
            <Button component="label" variant="outlined" startIcon={<CloudUploadIcon />} size="small">
              Cargar plantilla Excel
              <input type="file" hidden accept=".xlsx, .xls" onChange={handleExcelImport} />
            </Button>
          </Box>

          <TextField
            fullWidth
            placeholder="Buscar problemas..."
            variant="outlined"
            size="small"
            sx={{ mb: 2 }}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon color="action" />
                </InputAdornment>
              ),
            }}
          />

          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Seleccionados: <strong>{selectedCount}</strong>
          </Typography>

          <Box sx={{ maxHeight: 600, overflow: 'auto', pr: 1 }}>
            {filteredTemplate.map((section, idx) => (
              <Accordion key={idx} defaultExpanded={idx < 2} sx={{ mb: 1, border: '1px solid #eee', boxShadow: 'none' }}>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 'bold', color: 'primary.main' }}>
                    {section.section}
                  </Typography>
                </AccordionSummary>
                <AccordionDetails>
                  <Grid container spacing={1}>
                    {section.problems.map((problem: string, pIdx: number) => (
                      <Grid size={{ xs: 12, sm: 6, md: 4 }} key={pIdx}>
                        <FormControlLabel
                          control={
                            <Checkbox 
                              size="small"
                              checked={!!selectedProblems[`${section.section}|${problem}`]}
                              onChange={() => toggleProblem(section.section, problem)}
                            />
                          }
                          label={<Typography variant="body2">{problem}</Typography>}
                        />
                      </Grid>
                    ))}
                  </Grid>
                </AccordionDetails>
              </Accordion>
            ))}
          </Box>
        </Paper>

        {/* 3. Detalle de Soluciones */}
        {selectedCount > 0 && (
          <Paper sx={{ p: 3, borderRadius: 2 }}>
            <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box component="span" sx={{ bgcolor: 'primary.main', color: 'white', px: 1, borderRadius: 1 }}>3</Box>
              Detalle de Soluciones
            </Typography>
            <Stack spacing={3}>
              {Object.entries(selectedProblems)
                .filter(([_, selected]) => selected)
                .map(([key, _]) => {
                  const [section, problem] = key.split('|');
                  return (
                    <Card key={key} variant="outlined" sx={{ borderRadius: 2, borderLeft: '5px solid', borderLeftColor: 'primary.main' }}>
                      <CardContent>
                        <Typography variant="subtitle1" sx={{ fontWeight: 'bold', mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Box sx={{ color: 'error.main' }}>📄</Box> {problem}
                        </Typography>
                        <Grid container spacing={3}>
                          <Grid size={{ xs: 12, md: 6 }}>
                            <FormControl component="fieldset">
                              <FormLabel component="legend" sx={{ fontSize: '0.875rem' }}>5.1 ¿Había alguna solución previa?</FormLabel>
                              <RadioGroup 
                                row 
                                value={solutionDetails[key]?.previousSolution ?? ''} 
                                onChange={(e) => updateSolutionDetail(key, 'previousSolution', e.target.value === 'true')}
                              >
                                <FormControlLabel value="true" control={<Radio size="small" />} label="SÍ" />
                                <FormControlLabel value="false" control={<Radio size="small" />} label="NO" />
                              </RadioGroup>
                            </FormControl>
                          </Grid>
                          <Grid size={{ xs: 12, md: 6 }}>
                            <FormControl component="fieldset">
                              <FormLabel component="legend" sx={{ fontSize: '0.875rem' }}>5.2 ¿Desarrollaremos alguna solución?</FormLabel>
                              <RadioGroup 
                                row
                                value={solutionDetails[key]?.willDevelopSolution ?? ''}
                                onChange={(e) => updateSolutionDetail(key, 'willDevelopSolution', e.target.value === 'true')}
                              >
                                <FormControlLabel value="true" control={<Radio size="small" />} label="SÍ" />
                                <FormControlLabel value="false" control={<Radio size="small" />} label="NO" />
                              </RadioGroup>
                            </FormControl>
                          </Grid>
                          <Grid size={{ xs: 12, md: 6 }}>
                            <TextField 
                              fullWidth 
                              label="Tecnología" 
                              placeholder="Excel, PBI, Airtable..." 
                              size="small" 
                              value={solutionDetails[key]?.technology || ''}
                              onChange={(e) => updateSolutionDetail(key, 'technology', e.target.value)}
                            />
                          </Grid>
                          <Grid size={{ xs: 12, md: 6 }}>
                            <TextField 
                              fullWidth 
                              label="Funcionalidades" 
                              size="small" 
                              value={solutionDetails[key]?.functionalities || ''}
                              onChange={(e) => updateSolutionDetail(key, 'functionalities', e.target.value)}
                            />
                          </Grid>
                          <Grid size={{ xs: 12 }}>
                            <TextField 
                              fullWidth 
                              multiline 
                              rows={2} 
                              label="Descripción breve" 
                              size="small" 
                              value={solutionDetails[key]?.description || ''}
                              onChange={(e) => updateSolutionDetail(key, 'description', e.target.value)}
                            />
                          </Grid>
                          <Grid size={{ xs: 12 }}>
                            <Box>
                              <Button 
                                variant="outlined" 
                                component="label" 
                                startIcon={uploadingItem === key ? <CircularProgress size={20} /> : <CloudUploadIcon />} 
                                size="small"
                                disabled={uploadingItem === key}
                              >
                                {uploadingItem === key ? 'Subiendo...' : 'Adjuntar imagen/archivo'}
                                <input type="file" hidden onChange={(e) => handleFileUpload(key, e)} />
                              </Button>
                              
                              {solutionDetails[key]?.attachments?.length > 0 && (
                                <Stack direction="row" spacing={1} sx={{ mt: 1, flexWrap: 'wrap', gap: 1 }}>
                                  {solutionDetails[key].attachments.map((att: any, idx: number) => (
                                    <Chip 
                                      key={idx} 
                                      label={att.filename} 
                                      onDelete={() => removeAttachment(key, idx)}
                                      size="small"
                                      variant="outlined"
                                    />
                                  ))}
                                </Stack>
                              )}
                            </Box>
                          </Grid>
                        </Grid>
                      </CardContent>
                    </Card>
                  );
                })}
            </Stack>
          </Paper>
        )}

        {/* Footer Actions */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pt: 2, borderTop: '1px solid #eee' }}>
          <Typography variant="caption" color="text.secondary">
            Usuario: <strong>{user?.email}</strong>
          </Typography>
          <Stack direction="row" spacing={2}>
            <Button 
              variant="outlined" 
              startIcon={<SaveIcon />} 
              onClick={handleSubmit((data) => onSubmit(data, 'DRAFT'))}
              disabled={loading}
            >
              Guardar Borrador
            </Button>
            <Button 
              variant="contained" 
              startIcon={<SendIcon />} 
              onClick={handleSubmit((data) => onSubmit(data, 'SUBMITTED'))}
              disabled={loading}
            >
              Enviar Encuesta
            </Button>
          </Stack>
        </Box>
      </Stack>
      {loading && (
        <Box sx={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, bgcolor: 'rgba(255,255,255,0.7)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 9999 }}>
          <CircularProgress />
        </Box>
      )}
    </Container>
  );
}
