import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Logger class that writes to both console and file
 * Logs are stored in logs/ directory with timestamp-based filenames
 */
class Logger {
  constructor() {
    this.logsDir = path.join(__dirname, '..', 'logs');
    this.ensureLogsDirectory();
    this.logFile = this.createLogFile();
  }

  /**
   * Ensure logs directory exists
   */
  ensureLogsDirectory() {
    if (!fs.existsSync(this.logsDir)) {
      fs.mkdirSync(this.logsDir, { recursive: true });
    }
  }

  /**
   * Create a new log file with timestamp
   * Format: update-YYYY-MM-DD-HHmmss.log
   */
  createLogFile() {
    const now = new Date();
    const timestamp = now
      .toISOString()
      .replace(/T/, '-')
      .replace(/:\d{2}\.\d{3}Z/, '')
      .replace(/:/g, '');
    const filename = `update-${timestamp}.log`;
    return path.join(this.logsDir, filename);
  }

  /**
   * Format timestamp as HH:MM:SS
   */
  getTimestamp() {
    return new Date().toLocaleTimeString('en-US', { hour12: false });
  }

  /**
   * Log a message with status indicator
   * @param {string} message - Message to log
   * @param {string} status - Status type: 'success', 'error', 'warning', 'info', 'skip'
   */
  log(message, status = 'info') {
    const timestamp = this.getTimestamp();
    const statusIcon = this.getStatusIcon(status);
    const formattedMessage = `[${timestamp}] ${statusIcon} ${message}`;

    // Log to console
    this.logToConsole(formattedMessage, status);

    // Log to file
    this.logToFile(formattedMessage);
  }

  /**
   * Get status icon based on status type
   */
  getStatusIcon(status) {
    const icons = {
      success: '✓',
      error: '✗',
      warning: '⚠',
      skip: '⊘',
      info: 'ℹ'
    };
    return icons[status] || '•';
  }

  /**
   * Log to console with appropriate color coding
   */
  logToConsole(message, status = 'info') {
    const colors = {
      success: '\x1b[32m', // Green
      error: '\x1b[31m', // Red
      warning: '\x1b[33m', // Yellow
      skip: '\x1b[36m', // Cyan
      info: '\x1b[0m' // Reset
    };

    const color = colors[status] || '\x1b[0m';
    const reset = '\x1b[0m';
    console.log(`${color}${message}${reset}`);
  }

  /**
   * Log to file
   */
  logToFile(message) {
    try {
      fs.appendFileSync(this.logFile, `${message}\n`, 'utf-8');
    } catch (error) {
      console.error('Failed to write to log file:', error.message);
    }
  }

  /**
   * Log success
   */
  success(message) {
    this.log(message, 'success');
  }

  /**
   * Log error
   */
  error(message) {
    this.log(message, 'error');
  }

  /**
   * Log warning
   */
  warn(message) {
    this.log(message, 'warning');
  }

  /**
   * Log info
   */
  info(message) {
    this.log(message, 'info');
  }

  /**
   * Log skip
   */
  skip(message) {
    this.log(message, 'skip');
  }

  /**
   * Get the path to the current log file
   */
  getLogFilePath() {
    return this.logFile;
  }
}

export default new Logger();
