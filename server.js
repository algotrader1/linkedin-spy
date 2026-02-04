/**
 * LinkedIn Spy - Web Interface (No Login Required)
 * Double-click LinkedInSpy.command to start
 */

import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { scrapeLinkedInProfile } from './scraper.js';
import { generatePDF } from './pdf-generator.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const server = createServer(app);
const io = new Server(server);

const PORT = 3000;
const REPORTS_DIR = path.join(__dirname, 'reports');

// Ensure reports directory exists
if (!fs.existsSync(REPORTS_DIR)) {
  fs.mkdirSync(REPORTS_DIR, { recursive: true });
}

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));
app.use('/reports', express.static(REPORTS_DIR, {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.pdf')) {
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'inline');
    }
  }
}));

// API: List reports
app.get('/api/reports', (req, res) => {
  try {
    const files = fs.readdirSync(REPORTS_DIR)
      .filter(f => f.endsWith('.pdf'))
      .map(f => ({
        name: f,
        path: `/reports/${f}`,
        date: fs.statSync(path.join(REPORTS_DIR, f)).mtime
      }))
      .sort((a, b) => b.date - a.date);
    res.json(files);
  } catch {
    res.json([]);
  }
});

// API: Delete report
app.delete('/api/reports/:filename', (req, res) => {
  try {
    const filePath = path.join(REPORTS_DIR, req.params.filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      res.json({ success: true });
    } else {
      res.status(404).json({ error: 'File not found' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Socket.io for real-time updates
io.on('connection', (socket) => {
  console.log('🌐 Navigateur connecté');

  // Scrape request
  socket.on('scrape', async (url) => {
    if (!url || !url.includes('linkedin.com/in/')) {
      socket.emit('log', '❌ URL invalide. Utilise une URL de profil LinkedIn.');
      socket.emit('scrapeError', 'URL invalide');
      return;
    }

    try {
      socket.emit('progress', 5);

      // Extract username for filename
      const usernameMatch = url.match(/linkedin\.com\/in\/([^\/\?]+)/);
      const username = usernameMatch ? usernameMatch[1] : 'profile';
      const timestamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-');
      const filename = `${username}_${timestamp}.pdf`;
      const outputPath = path.join(REPORTS_DIR, filename);

      // Scrape with logging callback
      const profileData = await scrapeLinkedInProfile(url, (msg) => {
        socket.emit('log', msg);

        // Update progress based on message
        if (msg.includes('Chargement')) socket.emit('progress', 20);
        if (msg.includes('Capture')) socket.emit('progress', 40);
        if (msg.includes('Extraction des info')) socket.emit('progress', 50);
        if (msg.includes('expérience')) socket.emit('progress', 60);
        if (msg.includes('éducation')) socket.emit('progress', 70);
        if (msg.includes('posts')) socket.emit('progress', 80);
      });

      socket.emit('log', '📊 Génération du PDF...');
      socket.emit('progress', 90);

      await generatePDF(profileData, outputPath);

      socket.emit('log', `✅ Rapport sauvegardé: ${filename}`);
      socket.emit('progress', 100);

      socket.emit('scrapeSuccess', {
        filename,
        path: `/reports/${filename}`,
        profile: profileData.profile
      });

    } catch (error) {
      socket.emit('log', `❌ Erreur: ${error.message}`);
      socket.emit('scrapeError', error.message);
    }
  });

  socket.on('disconnect', () => {
    console.log('🌐 Navigateur déconnecté');
  });
});

server.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════╗
║       🔍 LinkedIn Spy v2.0             ║
║                                        ║
║   http://localhost:${PORT}               ║
╚════════════════════════════════════════╝
`);
});
