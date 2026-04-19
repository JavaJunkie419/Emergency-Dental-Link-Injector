#!/usr/bin/env node

/**
 * WordPress Page Updater
 * Bulk updates WordPress pages with related links via REST API
 * Usage: node index.js
 */

import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import logger from './lib/logger.js';
import WordPressAPI from './lib/wordpress-api.js';
import CSVProcessor from './lib/csv-processor.js';
import ContentManager from './lib/content-manager.js';
import FTPCacheClearer from './lib/ftp-cache-clearer.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load environment variables
dotenv.config();

/**
 * Main application entry point
 */
async function main() {
  try {
    logger.info('Starting WordPress Page Updater...');

    // Validate environment variables
    const config = validateConfig();
    logger.info(`Target WordPress site: ${config.siteUrl}`);

    // Initialize WordPress API client
    const wpApi = new WordPressAPI(
      config.siteUrl,
      config.username,
      config.appPassword
    );

    // Initialize FTP cache clearer (optional)
    let ftpClearer = null;
    if (config.ftpHost && config.ftpUser && config.ftpPassword) {
      ftpClearer = new FTPCacheClearer(
        config.ftpHost,
        config.ftpUser,
        config.ftpPassword
      );
      logger.info('FTP cache clearer initialized');
    }

    // Test connection
    logger.info('Testing WordPress API connection...');
    await wpApi.testConnection();
    logger.success('WordPress API connection successful');

    // Parse CSV file
    const csvPath = path.join(__dirname, 'pages.csv');
    logger.info(`Reading CSV file: ${csvPath}`);
    const rows = await CSVProcessor.parseCSV(csvPath);
    logger.success(`Parsed ${rows.length} rows from CSV`);

    // Process each row
    const stats = {
      processed: 0,
      updated: 0,
      skipped: 0,
      failed: 0,
      errors: []
    };

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowNumber = i + 1;

      try {
        logger.info(
          `[${rowNumber}/${rows.length}] Processing: ${row.url}`
        );

        // Extract slug from URL
        const slug = CSVProcessor.extractSlug(row.url);
        logger.info(`  → Extracted slug: "${slug}"`);

        // Fetch page from WordPress
        logger.info(`  → Fetching page...`);
        const page = await wpApi.getPageBySlug(slug);
        logger.info(`  → Found page ID: ${page.id}`);

        // Check for existing markers and append/update links
        const { newContent, isNew } = ContentManager.appendLinks(
          page.content,
          row.links_html
        );

        if (newContent === page.content) {
          logger.skip(`  → Content unchanged, skipping update`);
          stats.skipped++;
        } else {
          // Update page
          logger.info(`  → Updating page content...`);
          await wpApi.updatePage(page.id, newContent);

          const action = isNew ? 'appended new' : 'replaced';
          logger.success(
            `  → Page updated successfully (${action} related links section)`
          );

          // Clear Elementor cache if FTP is configured
          if (ftpClearer) {
            try {
              logger.info(`  → Clearing Elementor cache...`);
              await ftpClearer.clearElementorCache();
              logger.success(`  → Cache cleared`);
            } catch (cacheError) {
              logger.warn(`  → Cache clear failed: ${cacheError.message}`);
              // Don't fail the update if cache clearing fails
            }
          }

          stats.updated++;
        }

        stats.processed++;

        // Delay before next request (rate limiting)
        if (i < rows.length - 1) {
          await sleep(config.delayMs);
        }
      } catch (error) {
        stats.failed++;
        stats.processed++;
        const errorMsg = error.message || 'Unknown error';
        logger.error(`  → Failed: ${errorMsg}`);
        stats.errors.push({
          row: rowNumber,
          url: row.url,
          error: errorMsg
        });
      }
    }

    // Print summary
    logger.info('');
    logger.info('='.repeat(60));
    logger.success('WordPress Page Updater Complete');
    logger.info('='.repeat(60));
    logger.info(`Total processed: ${stats.processed}`);
    logger.success(`Successfully updated: ${stats.updated}`);
    logger.info(`Skipped (no changes): ${stats.skipped}`);
    logger.error(`Failed: ${stats.failed}`);

    if (stats.errors.length > 0) {
      logger.info('');
      logger.warn('Failed rows:');
      stats.errors.forEach((err) => {
        logger.error(`  Row ${err.row}: ${err.url}`);
        logger.error(`    Error: ${err.error}`);
      });
    }

    logger.info('');
    logger.info(`Log file: ${logger.getLogFilePath()}`);

    // Exit with appropriate code
    process.exit(stats.failed > 0 ? 1 : 0);
  } catch (error) {
    logger.error(`Fatal error: ${error.message}`);
    process.exit(1);
  }
}

/**
 * Validate and load configuration from environment variables
 * @returns {object} Configuration object
 */
function validateConfig() {
  const siteUrl = process.env.WORDPRESS_SITE_URL;
  const username = process.env.WORDPRESS_USERNAME;
  const appPassword = process.env.WORDPRESS_APP_PASSWORD;
  const delayMs = parseInt(process.env.DELAY_MS || '500', 10);

  // FTP is optional
  const ftpHost = process.env.FTP_HOST;
  const ftpUser = process.env.FTP_USER;
  const ftpPassword = process.env.FTP_PASSWORD;

  if (!siteUrl) {
    throw new Error('Missing required environment variable: WORDPRESS_SITE_URL');
  }
  if (!username) {
    throw new Error('Missing required environment variable: WORDPRESS_USERNAME');
  }
  if (!appPassword) {
    throw new Error(
      'Missing required environment variable: WORDPRESS_APP_PASSWORD'
    );
  }

  // Validate URL format
  try {
    new URL(siteUrl);
  } catch (error) {
    throw new Error(
      `Invalid WORDPRESS_SITE_URL format: "${siteUrl}". Must be a valid URL.`
    );
  }

  return {
    siteUrl,
    username,
    appPassword,
    delayMs,
    ftpHost,
    ftpUser,
    ftpPassword
  };
}

/**
 * Sleep utility for rate limiting
 * @param {number} ms - Milliseconds to sleep
 * @returns {Promise<void>}
 */
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Run main function
main();
