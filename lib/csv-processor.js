import fs from 'fs';
import path from 'path';
import csvParser from 'csv-parser';

/**
 * CSV Processor for parsing and validating pages.csv
 */
class CSVProcessor {
  /**
   * Parse CSV file and return array of validated rows
   * @param {string} filePath - Path to CSV file
   * @returns {Promise<Array>} Array of validated rows with url and links_html
   */
  static async parseCSV(filePath) {
    return new Promise((resolve, reject) => {
      const rows = [];
      let rowNumber = 0;

      if (!fs.existsSync(filePath)) {
        return reject(new Error(`CSV file not found: ${filePath}`));
      }

      fs.createReadStream(filePath)
        .pipe(csvParser())
        .on('data', (row) => {
          rowNumber++;
          try {
            const validatedRow = this.validateRow(row, rowNumber);
            if (validatedRow) {
              rows.push(validatedRow);
            }
          } catch (error) {
            throw error;
          }
        })
        .on('end', () => {
          if (rows.length === 0) {
            return reject(new Error('CSV file is empty or contains no valid rows'));
          }
          resolve(rows);
        })
        .on('error', (error) => {
          reject(new Error(`Error reading CSV: ${error.message}`));
        });
    });
  }

  /**
   * Validate a single CSV row
   * @param {object} row - Row object from CSV
   * @param {number} rowNumber - Row number (for error reporting)
   * @returns {object|null} Validated row or null if invalid
   */
  static validateRow(row, rowNumber) {
    // Check required fields
    if (!row.url || !row.links_html) {
      throw new Error(
        `Row ${rowNumber}: Missing required columns. Expected 'url' and 'links_html'.`
      );
    }

    // Validate URL format
    try {
      new URL(row.url);
    } catch (error) {
      throw new Error(`Row ${rowNumber}: Invalid URL format: "${row.url}"`);
    }

    // Validate links_html is not empty
    const linksHtml = row.links_html.trim();
    if (!linksHtml) {
      throw new Error(`Row ${rowNumber}: links_html is empty`);
    }

    return {
      url: row.url.trim(),
      links_html: linksHtml
    };
  }

  /**
   * Extract page slug from WordPress URL
   * Example: https://example.com/blog/hello-world -> hello-world
   * @param {string} url - Full WordPress page URL
   * @returns {string} Page slug
   */
  static extractSlug(url) {
    try {
      const pathname = new URL(url).pathname;
      const parts = pathname.split('/').filter(Boolean);

      if (parts.length === 0) {
        throw new Error('Could not extract slug from URL');
      }

      // Return the last non-empty part (the page slug)
      return parts[parts.length - 1];
    } catch (error) {
      throw new Error(`Failed to extract slug from URL "${url}": ${error.message}`);
    }
  }
}

export default CSVProcessor;
