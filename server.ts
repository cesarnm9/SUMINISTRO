import express from "express";
import { createServer as createViteServer } from "vite";
import { PrismaClient } from "@prisma/client";
import multer from "multer";
import path from "path";
import fs from "fs";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import { google } from "googleapis";

dotenv.config();

// Google Auth Setup
const auth = new google.auth.GoogleAuth({
  credentials: {
    client_email: (() => {
      const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
      if (!email) return undefined;
      return email.replace(/["']/g, '').trim();
    })(),
    private_key: (() => {
      const rawKey = process.env.GOOGLE_PRIVATE_KEY;
      if (!rawKey) return undefined;
      
      let key = rawKey.trim();
      
      // If the user pasted the entire JSON, parse it properly
      if (key.startsWith('{')) {
        try {
          const parsed = JSON.parse(key);
          if (parsed.private_key) {
            return parsed.private_key; // JSON.parse handles \n correctly
          }
        } catch (e) {
          // Fallback to manual cleaning if JSON parse fails
        }
      }
      
      // Manual cleaning for string-only input
      return key
        .replace(/^["']|["']$/g, '') // Remove surrounding quotes
        .replace(/\\n/g, '\n')       // Convert literal \n to real newlines
        .trim();
    })(),
  },
  scopes: [
    'https://www.googleapis.com/auth/drive.file',
    'https://www.googleapis.com/auth/spreadsheets',
  ],
});

const drive = google.drive({ version: 'v3', auth });
const sheets = google.sheets({ version: 'v4', auth });

const DRIVE_FOLDER_ID = (process.env.GOOGLE_DRIVE_FOLDER_ID || '1_9SSCRBivmzguorCQVgbCuOF7OHHmkOk').replace(/["']/g, '').trim();
const SPREADSHEET_ID = (process.env.GOOGLE_SHEETS_ID || '1S2SdboWyKQjWSON2dgd-UCXBa86tCUn5cDiMd8EBVcI').replace(/["']/g, '').trim();

const prisma = new PrismaClient({
  log: ['error', 'warn'],
});
const upload = multer({ dest: "uploads/" });

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Ensure uploads directory exists
  if (!fs.existsSync("uploads")) {
    fs.mkdirSync("uploads");
  }

  // --- Auth Routes ---

  app.post("/api/auth/register", async (req, res) => {
    const { email, name, password } = req.body;
    console.log(`[Auth] Registering user: ${email}`);
    
    if (!email || !password) {
      return res.status(400).json({ error: "Email y contraseña son obligatorios" });
    }

    try {
      // Check if user exists first to avoid generic 500 on unique constraint
      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        return res.status(400).json({ error: "El usuario ya existe" });
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      const adminEmails = (process.env.ADMIN_EMAILS || "").split(",");
      
      const user = await prisma.user.create({
        data: {
          email,
          name: name || email.split('@')[0],
          password: hashedPassword,
          role: adminEmails.includes(email) ? "ADMIN" : "USER",
        },
      });

      console.log(`[Auth] Registration successful for: ${user.email}`);
      res.json({ id: user.id, email: user.email, name: user.name, role: user.role });
    } catch (error: any) {
      console.error("[Auth] Registration error details:", error);
      res.status(500).json({ 
        error: "Error interno del servidor al registrar", 
        details: error.message || String(error) 
      });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    console.log("Login attempt:", req.body.email);
    const { email, password } = req.body;
    try {
      const user = await prisma.user.findUnique({ where: { email } });
      if (user && await bcrypt.compare(password, user.password)) {
        console.log("Login success:", email);
        res.json({ id: user.id, email: user.email, name: user.name, role: user.role });
      } else {
        res.status(401).json({ error: "Credenciales inválidas" });
      }
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ error: "Error interno del servidor al iniciar sesión" });
    }
  });

  // --- User Routes ---
  app.get("/api/users", async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "ADMIN") return res.status(403).json({ error: "Forbidden" });

    const users = await prisma.user.findMany({
      select: { id: true, email: true, name: true, role: true },
      orderBy: { email: "asc" },
    });
    res.json(users);
  });

  // --- Integration Routes ---
  app.post("/api/surveys/:id/integrate", async (req, res) => {
    const { id } = req.params;
    try {
      const survey = await prisma.survey.findUnique({
        where: { id },
        include: { 
          items: {
            include: { attachments: true }
          }, 
          user: true 
        }
      });

      if (!survey) return res.status(404).json({ error: "Survey not found" });

      // 1. Append to Google Sheets
      const rows = survey.items.map(item => [
        survey.id,
        survey.clientName,
        survey.projectName,
        survey.projectBudget, // Presupuesto en millones
        survey.user?.name || survey.user?.email || 'Unknown',
        new Date(survey.createdAt).toLocaleString('es-ES', { timeZone: 'Europe/Madrid' }),
        item.section,
        item.problemText,
        item.previousSolution ? 'SÍ' : 'NO',
        item.willDevelopSolution ? 'SÍ' : 'NO',
        item.technology || '',
        item.functionalities || '',
        item.description || ''
      ]);

      await sheets.spreadsheets.values.append({
        spreadsheetId: SPREADSHEET_ID,
        range: 'A:A', 
        valueInputOption: 'USER_ENTERED',
        requestBody: { values: rows },
      });

      // 2. Generate and Upload PDF to Drive
      try {
        const { jsPDF } = await import("jspdf");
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
        doc.text(`Usuario: ${survey.user?.name || survey.user?.email}`, 20, y);
        doc.text(`Fecha: ${new Date(survey.createdAt).toLocaleString('es-ES', { timeZone: 'Europe/Madrid' })}`, 120, y);
        y += 15;

        doc.setDrawColor(242, 125, 38); // SGS Orange
        doc.setLineWidth(1);
        doc.line(20, y, 190, y);
        y += 15;
        
        for (const [index, item] of survey.items.entries()) {
          if (y > 240) { doc.addPage(); y = 20; }

          doc.setFontSize(14);
          doc.setFont('helvetica', 'bold');
          doc.text(`${index + 1}. ${item.problemText}`, 20, y);
          y += 8;

          doc.setFontSize(10);
          doc.setFont('helvetica', 'normal');
          doc.text(`Sección: ${item.section}`, 25, y);
          y += 6;
          doc.text(`¿Solución previa?: ${item.previousSolution ? 'SÍ' : 'NO'}`, 25, y);
          doc.text(`¿Desarrollar?: ${item.willDevelopSolution ? 'SÍ' : 'NO'}`, 120, y);
          y += 6;
          doc.text(`Tecnología: ${item.technology || 'N/A'}`, 25, y);
          y += 6;
          doc.text(`Funcionalidades: ${item.functionalities || 'N/A'}`, 25, y);
          y += 8;

          const splitDesc = doc.splitTextToSize(`Descripción: ${item.description || 'Sin descripción'}`, 160);
          doc.text(splitDesc, 25, y);
          y += (splitDesc.length * 5) + 5;

          // Add images if any
          if (item.attachments && item.attachments.length > 0) {
            for (const att of item.attachments) {
              if (att.mimeType.startsWith('image/')) {
                const imgPath = path.join(process.cwd(), att.url.replace(/^\//, ''));
                if (fs.existsSync(imgPath)) {
                  try {
                    const imgData = fs.readFileSync(imgPath).toString('base64');
                    const imgType = att.mimeType.split('/')[1].toUpperCase();
                    
                    if (y > 180) { doc.addPage(); y = 20; }
                    
                    doc.addImage(imgData, imgType === 'JPEG' ? 'JPEG' : 'PNG', 25, y, 100, 60);
                    y += 70;
                  } catch (e) {
                    console.error("Error adding image to PDF:", e);
                  }
                }
              } else {
                doc.text(`Adjunto: ${att.filename}`, 25, y);
                y += 6;
              }
            }
          }
          y += 10;
        }

        const pdfBuffer = Buffer.from(doc.output('arraybuffer'));
        const fileName = `${survey.clientName}_${survey.projectName}.pdf`.replace(/[^a-zA-Z0-9_]/g, '_');
        const tempPath = path.join(process.cwd(), `temp_${id}.pdf`);

        fs.writeFileSync(tempPath, pdfBuffer);

        try {
          const driveResponse = await drive.files.create({
            requestBody: {
              name: fileName,
              parents: [DRIVE_FOLDER_ID],
            },
            media: {
              mimeType: 'application/pdf',
              body: fs.createReadStream(tempPath),
            },
            fields: 'id',
            supportsAllDrives: true,
          });
          console.log(`[Integration] PDF uploaded to Drive with ID: ${driveResponse.data.id}`);
        } catch (driveError: any) {
          console.error("[Integration] Drive upload failed:", driveError.message);
          if (driveError.message.includes("storage quota")) {
            console.error("[Integration] HINT: Service Accounts need a Shared Drive or Domain-wide Delegation to upload files if they hit quota limits. Ensure the folder is in a Shared Drive.");
          }
          // We don't throw here, so Sheets integration is still considered "success"
        }

        if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
      } catch (pdfError: any) {
        console.error("[Integration] PDF generation error:", pdfError);
      }

      console.log(`[Integration] Successfully integrated survey ${id}`);
      res.json({ success: true });
    } catch (error: any) {
      console.error("[Integration] Error:", error);
      res.status(500).json({ 
        error: "Integration failed", 
        details: error.message || String(error) 
      });
    }
  });

  // --- API Routes ---

  // Auth Middleware (Simple header based for demo, in production use JWT)
  app.use(async (req, res, next) => {
    const userId = req.headers["x-user-id"] as string;
    if (userId) {
      const user = await prisma.user.findUnique({ where: { id: userId } });
      (req as any).user = user;
    }
    next();
  });

  // Get Surveys
  app.get("/api/surveys", async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const where = user.role === "ADMIN" ? {} : { createdBy: user.id };
    const surveys = await prisma.survey.findMany({
      where,
      include: { user: true },
      orderBy: { updatedAt: "desc" },
    });
    res.json(surveys);
  });

  // Get Survey Detail
  app.get("/api/surveys/:id", async (req, res) => {
    const { id } = req.params;
    const survey = await prisma.survey.findUnique({
      where: { id },
      include: {
        items: {
          include: { attachments: true },
        },
      },
    });
    res.json(survey);
  });

  // Create/Update Survey
  app.post("/api/surveys", async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const { id, clientName, projectName, companySize, projectBudget, status, items } = req.body;

    const surveyData = {
      clientName,
      projectName,
      companySize,
      projectBudget: parseFloat(projectBudget),
      status,
      createdBy: user.id,
    };

    let survey;
    if (id) {
      // Update
      survey = await prisma.survey.update({
        where: { id },
        data: surveyData,
      });

      // Simple sync for items: delete and recreate (for MVP)
      await prisma.surveyItem.deleteMany({ where: { surveyId: id } });
    } else {
      // Create
      survey = await prisma.survey.create({
        data: surveyData,
      });
    }

    // Create items
    if (items && items.length > 0) {
      for (const item of items) {
        await prisma.surveyItem.create({
          data: {
            surveyId: survey.id,
            section: item.section,
            problemText: item.problemText,
            previousSolution: item.previousSolution,
            willDevelopSolution: item.willDevelopSolution,
            technology: item.technology,
            functionalities: item.functionalities,
            description: item.description,
          },
        });
      }
    }

    res.json(survey);
  });

  // Stats Endpoint
  app.get("/api/stats", async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const where = user.role === "ADMIN" ? {} : { createdBy: user.id };
    const surveys = await prisma.survey.findMany({
      where,
      include: { items: true, user: true },
      orderBy: { createdAt: "desc" },
    });

    const totalSurveys = surveys.length;
    const totalProblems = surveys.reduce((acc, s) => acc + s.items.length, 0);
    const avgProblems = totalSurveys > 0 ? totalProblems / totalSurveys : 0;

    // Section frequency
    const sectionCounts: Record<string, number> = {};
    surveys.forEach(s => {
      s.items.forEach(item => {
        sectionCounts[item.section] = (sectionCounts[item.section] || 0) + 1;
      });
    });

    const topSections = Object.entries(sectionCounts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    res.json({
      totalSurveys,
      totalProblems,
      avgProblems,
      topSections,
      surveys, // For detailed charts
    });
  });

  // File Upload
  app.post("/api/upload", upload.single("file"), (req: any, res) => {
    if (!req.file) return res.status(400).send("No file uploaded.");
    res.json({
      filename: req.file.originalname,
      url: `/uploads/${req.file.filename}`,
      mimeType: req.file.mimetype,
      size: req.file.size,
    });
  });

  app.use("/uploads", express.static("uploads"));

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    
    // SPA Fallback for dev mode
    app.get("*", async (req, res, next) => {
      if (req.originalUrl.startsWith("/api") || req.originalUrl.startsWith("/uploads")) {
        return next();
      }
      try {
        let template = fs.readFileSync(path.resolve("index.html"), "utf-8");
        template = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ "Content-Type": "text/html" }).end(template);
      } catch (e) {
        next(e);
      }
    });
  } else {
    // Production mode
    const distPath = path.resolve("dist");
    
    // Serve static files from dist
    app.use(express.static(distPath, { index: false }));
    
    // Catch-all for SPA
    app.get("*", (req, res, next) => {
      // Skip API and uploads
      if (req.originalUrl.startsWith("/api") || req.originalUrl.startsWith("/uploads")) {
        return next();
      }
      
      const indexPath = path.join(distPath, "index.html");
      res.sendFile(indexPath, (err) => {
        if (err) {
          console.error("Error sending index.html:", err);
          res.status(404).send("Application build not found. Please contact support.");
        }
      });
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
