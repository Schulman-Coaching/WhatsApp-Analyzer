import express from 'express';
import multer from 'multer';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { parseWhatsAppChat, extractMemberDirectory } from './whatsapp-parser.js';
import { analyzeForOpportunities, generateSalesReport } from './ai-analyzer.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Configure multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/plain' || file.originalname.endsWith('.txt')) {
      cb(null, true);
    } else {
      cb(new Error('Only .txt files are allowed'));
    }
  },
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Store analysis results in memory (in production, use a database)
const analysisResults = new Map();

// Routes
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Upload and analyze chat
app.post('/api/analyze', upload.single('chatFile'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const chatText = req.file.buffer.toString('utf-8');
    const apiKey = req.body.apiKey || process.env.OPENAI_API_KEY;

    // Parse the chat
    console.log('Parsing WhatsApp chat...');
    const chatData = parseWhatsAppChat(chatText);

    if (chatData.members.length === 0) {
      return res.status(400).json({
        error: 'Could not parse any messages from the file. Please ensure this is a valid WhatsApp chat export.',
      });
    }

    // Extract member directory
    console.log('Extracting member directory...');
    const memberDirectory = extractMemberDirectory(chatData.members);

    // Analyze for opportunities
    console.log('Analyzing for AI/automation opportunities...');
    const opportunities = await analyzeForOpportunities(chatData, apiKey);

    // Generate sales report
    const report = generateSalesReport(opportunities, memberDirectory);

    // Store results
    const analysisId = Date.now().toString(36) + Math.random().toString(36).substr(2);
    analysisResults.set(analysisId, {
      chatData,
      memberDirectory,
      opportunities,
      report,
      createdAt: new Date(),
    });

    res.json({
      success: true,
      analysisId,
      summary: {
        totalMembers: memberDirectory.length,
        totalMessages: chatData.totalMessages,
        dateRange: chatData.dateRange,
        opportunitiesFound: opportunities.opportunities?.length || 0,
      },
      memberDirectory,
      opportunities,
      report,
    });
  } catch (error) {
    console.error('Analysis error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get analysis by ID
app.get('/api/analysis/:id', (req, res) => {
  const result = analysisResults.get(req.params.id);
  if (!result) {
    return res.status(404).json({ error: 'Analysis not found' });
  }
  res.json(result);
});

// Export report as JSON
app.get('/api/export/:id', (req, res) => {
  const result = analysisResults.get(req.params.id);
  if (!result) {
    return res.status(404).json({ error: 'Analysis not found' });
  }

  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="whatsapp-analysis-${req.params.id}.json"`);
  res.json(result.report);
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════════════════════╗
║           WhatsApp Chat Analyzer Platform                      ║
╠═══════════════════════════════════════════════════════════════╣
║  Server running at: http://localhost:${PORT}                      ║
║                                                                ║
║  Upload a WhatsApp chat export (.txt) to:                     ║
║  - Generate member directory                                   ║
║  - Identify AI/automation sales opportunities                  ║
╚═══════════════════════════════════════════════════════════════╝
  `);
});
