#!/usr/bin/env node

/**
 * WordPress Page Updater - Web UI Server
 * Provides a simple web interface for bulk updating WordPress pages
 */

import express from 'express';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import csv from 'csv-parser';

import logger from './lib/logger.js';
import WordPressAPI from './lib/wordpress-api.js';
import CSVProcessor from './lib/csv-processor.js';
import ContentManager from './lib/content-manager.js';
import ElementorManager from './lib/elementor-manager.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const upload = multer({ dest: 'uploads/' });

// Middleware
app.use(express.json());
app.use(express.static('public'));

let currentOperation = null;

/**
 * GET / - Serve the main UI
 */
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const CREDS_FILE = path.join(__dirname, '.credentials.json');

/**
 * Load credentials from file
 */
function loadCredentials() {
  try {
    if (fs.existsSync(CREDS_FILE)) {
      return JSON.parse(fs.readFileSync(CREDS_FILE, 'utf8'));
    }
  } catch (error) {
    console.error('Error loading credentials:', error);
  }
  return {};
}

/**
 * Save credentials to file
 */
function saveCredentials(creds) {
  try {
    fs.writeFileSync(CREDS_FILE, JSON.stringify(creds, null, 2), 'utf8');
  } catch (error) {
    console.error('Error saving credentials:', error);
  }
}

/**
 * GET /api/config - Get list of saved profiles
 */
app.get('/api/config', (req, res) => {
  const creds = loadCredentials();
  res.json({
    profiles: Object.keys(creds),
    current: process.env.CURRENT_PROFILE || null
  });
});

/**
 * POST /api/save-profile - Save a credential profile
 */
app.post('/api/save-profile', express.json(), (req, res) => {
  const { name, siteUrl, username, appPassword } = req.body;

  if (!name || !siteUrl || !username || !appPassword) {
    return res.status(400).json({ error: 'Missing fields' });
  }

  const creds = loadCredentials();
  creds[name] = { siteUrl, username, appPassword };
  saveCredentials(creds);

  res.json({ message: `Profile "${name}" saved`, profiles: Object.keys(creds) });
});

/**
 * POST /api/load-profile - Load a credential profile
 */
app.post('/api/load-profile', express.json(), (req, res) => {
  const { name } = req.body;
  const creds = loadCredentials();

  if (!creds[name]) {
    return res.status(400).json({ error: 'Profile not found' });
  }

  const profile = creds[name];
  res.json({
    siteUrl: profile.siteUrl,
    username: profile.username,
    hasPassword: !!profile.appPassword
  });
});

/**
 * POST /api/delete-profile - Delete a credential profile
 */
app.post('/api/delete-profile', express.json(), (req, res) => {
  const { name } = req.body;
  const creds = loadCredentials();

  delete creds[name];
  saveCredentials(creds);

  res.json({ message: `Profile "${name}" deleted`, profiles: Object.keys(creds) });
});

/**
 * POST /api/preview-csv - Preview CSV file
 */
app.post('/api/preview-csv', upload.single('csv'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  try {
    const rows = [];
    let rowCount = 0;

    await new Promise((resolve, reject) => {
      fs.createReadStream(req.file.path)
        .pipe(csv())
        .on('data', (row) => {
          rowCount++;
          if (rows.length < 5) {
            rows.push(row);
          }
        })
        .on('end', () => resolve())
        .on('error', reject);
    });

    // Clean up uploaded file
    fs.unlinkSync(req.file.path);

    res.json({
      totalRows: rowCount,
      preview: rows,
      columns: rows.length > 0 ? Object.keys(rows[0]) : []
    });
  } catch (error) {
    fs.unlinkSync(req.file.path);
    res.status(400).json({ error: error.message });
  }
});

/**
 * POST /api/run - Run the update process
 */
app.post('/api/run', upload.single('csv'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No CSV file' });
  }

  const { maxPages, profileName } = req.body;

  // Get credentials from saved profile or env
  let siteUrl, username, appPassword;

  if (profileName) {
    const creds = loadCredentials();
    const profile = creds[profileName];
    if (!profile) {
      fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'Profile not found' });
    }
    siteUrl = profile.siteUrl;
    username = profile.username;
    appPassword = profile.appPassword;
  } else {
    siteUrl = process.env.WORDPRESS_SITE_URL;
    username = process.env.WORDPRESS_USERNAME;
    appPassword = process.env.WORDPRESS_APP_PASSWORD;
  }

  // Validate
  if (!siteUrl || !username || !appPassword) {
    fs.unlinkSync(req.file.path);
    return res.status(400).json({ error: 'Missing credentials' });
  }

  // Start processing
  currentOperation = {
    status: 'running',
    totalPages: 0,
    processed: 0,
    updated: 0,
    failed: 0,
    errors: [],
    logs: []
  };

  res.json({ message: 'Processing started', operationId: 'current' });

  // Process in background
  processCSV(req.file.path, siteUrl, username, appPassword, maxPages);
});

/**
 * GET /api/status - Get current operation status
 */
app.get('/api/status', (req, res) => {
  if (!currentOperation) {
    return res.json({ status: 'idle' });
  }
  res.json(currentOperation);
});

/**
 * Process CSV file
 */
async function processCSV(filePath, siteUrl, username, appPassword, maxPages) {
  try {
    const wpApi = new WordPressAPI(siteUrl, username, appPassword);

    // Test connection
    addLog('Testing WordPress API connection...');
    await wpApi.testConnection();
    addLog('✓ Connection successful');

    // Read CSV
    addLog('Reading CSV file...');
    const rows = await CSVProcessor.parseCSV(filePath);
    const limitedRows = maxPages ? rows.slice(0, parseInt(maxPages)) : rows;

    currentOperation.totalPages = limitedRows.length;
    addLog(`✓ Parsed ${limitedRows.length} rows from CSV`);

    // Process each row
    for (let i = 0; i < limitedRows.length; i++) {
      const row = limitedRows[i];
      const rowNumber = i + 1;

      try {
        addLog(`[${rowNumber}/${limitedRows.length}] Processing: ${row.url}`);
        currentOperation.processed = rowNumber;

        // Extract slug
        const slug = CSVProcessor.extractSlug(row.url);
        addLog(`  → Slug: "${slug}"`);

        // Fetch page with meta for Elementor support
        const page = await wpApi.getPageBySlugWithMeta(slug);
        addLog(`  → Found page ID: ${page.id}`);

        let newContent, isNew;

        // Check if Elementor page
        if (page._elementor_data) {
          addLog(`  → Elementor page detected`);
          newContent = ElementorManager.addContentWidget(
            page._elementor_data,
            row.links_html
          );
          isNew = true;
          // Update meta for Elementor
          await wpApi.updatePageMeta(page.id, '_elementor_data', newContent);
        } else {
          // Regular page - update content
          const result = ContentManager.appendLinks(page.content, row.links_html);
          newContent = result.newContent;
          isNew = result.isNew;

          if (newContent === page.content) {
            addLog(`  → Content unchanged, skipping`);
            continue;
          }

          await wpApi.updatePage(page.id, newContent);
        }

        const action = isNew ? 'appended' : 'replaced';
        addLog(`  → ✓ Updated (${action} links)`);
        currentOperation.updated++;
      } catch (error) {
        currentOperation.failed++;
        addLog(`  → ✗ Failed: ${error.message}`);
        currentOperation.errors.push({
          row: rowNumber,
          url: row.url,
          error: error.message
        });
      }

      // Rate limiting
      await sleep(500);
    }

    // Cleanup
    fs.unlinkSync(filePath);

    currentOperation.status = 'complete';
    addLog('');
    addLog('========================================');
    addLog('✓ Processing Complete!');
    addLog('========================================');
    addLog(`Total: ${currentOperation.processed}`);
    addLog(`Updated: ${currentOperation.updated}`);
    addLog(`Failed: ${currentOperation.failed}`);
  } catch (error) {
    currentOperation.status = 'error';
    addLog(`✗ Fatal error: ${error.message}`);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
}

function addLog(message) {
  if (currentOperation) {
    currentOperation.logs.push(message);
  }
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n🚀 WordPress Page Updater UI running at http://localhost:${PORT}`);
  console.log(`\nOpen your browser and go to: http://localhost:${PORT}\n`);
});
