# WordPress Page Updater

A Node.js automation tool that bulk updates WordPress pages with related links via the WordPress REST API. This application reads a CSV file containing WordPress page URLs and associated HTML link snippets, then programmatically updates each page while preventing duplicate link insertions.

## Features

- ✓ **Bulk Processing**: Update multiple WordPress pages from a single CSV file
- ✓ **REST API Integration**: Uses WordPress REST API with Application Passwords authentication
- ✓ **Smart Content Management**: Automatically detects and replaces existing related links sections
- ✓ **Rate Limiting**: Built-in 500ms delay between requests to prevent overwhelming the server
- ✓ **Comprehensive Logging**: Logs to both console (with color coding) and timestamped files
- ✓ **Error Handling**: Gracefully handles failures and continues processing other pages
- ✓ **Summary Statistics**: Detailed report of successes, skips, and failures

## Prerequisites

- **Node.js** 18.0.0 or higher
- **WordPress Site** with REST API enabled
- **WordPress Application Passwords** enabled in WordPress settings
- A valid **WordPress Application Password** (generated from user profile in WordPress admin)

### Setting up WordPress Application Passwords

1. Log in to WordPress admin dashboard
2. Navigate to **Users** → **Your Profile**
3. Scroll to **Application Passwords** section
4. Create a new application password (e.g., "Page Updater Bot")
5. Copy the generated password (you'll only see it once)

## Installation

1. Clone or download this repository

```bash
cd "1 - SEO Marketing Experts NYC\Jaxsens Link App"
```

2. Install dependencies

```bash
npm install
```

3. Create a `.env` file by copying the example

```bash
cp .env.example .env
```

4. Edit `.env` with your WordPress credentials

```
WORDPRESS_SITE_URL=https://your-wordpress-site.com
WORDPRESS_USERNAME=your_wordpress_username
WORDPRESS_APP_PASSWORD=xxxx xxxx xxxx xxxx xxxx xxxx
DELAY_MS=500
```

## CSV File Format

Create a `pages.csv` file in the root directory with the following format:

```
url,links_html
https://example.com/sample-page,"<p><strong>Related Links:</strong></p><ul><li><a href='https://example.com/link1'>Link 1</a></li></ul>"
https://example.com/another-page,"<div><h3>Resources</h3><ul><li><a href='https://example.com/resource'>Resource</a></li></ul></div>"
```

### CSV Columns

| Column | Description | Required |
|--------|-------------|----------|
| `url` | Full URL of the WordPress page (e.g., `https://example.com/blog/page-title`) | Yes |
| `links_html` | HTML snippet containing links to append to the page | Yes |

### CSV Best Practices

- **URLs must be valid**: Include the protocol (`https://`) and full path
- **HTML must be valid**: Use proper HTML syntax in the `links_html` column
- **Escape quotes in HTML**: Use `"` to escape quotes within the CSV value
- **Single quotes work too**: You can use single quotes for HTML attributes to avoid CSV escaping

### Example CSV

See `pages.csv.example` for sample data.

## Usage

Run the application:

```bash
npm start
```

Or directly with Node:

```bash
node index.js
```

### What the Script Does

1. **Validates credentials** and connects to WordPress API
2. **Reads and parses** the `pages.csv` file
3. **For each row**:
   - Extracts the page slug from the URL
   - Fetches the page from WordPress REST API
   - Checks for existing related links markers
   - Appends new links or replaces existing ones
   - Updates the page via REST API
   - Logs success or failure
   - Waits 500ms before processing the next page
4. **Generates a summary** with statistics and log file location

### Output Example

```
[12:34:56] ℹ Starting WordPress Page Updater...
[12:34:56] ℹ Target WordPress site: https://example.com
[12:34:56] ℹ Testing WordPress API connection...
[12:34:57] ✓ WordPress API connection successful
[12:34:57] ℹ Reading CSV file: /path/to/pages.csv
[12:34:57] ✓ Parsed 3 rows from CSV
[12:34:57] ℹ [1/3] Processing: https://example.com/sample-page
[12:34:57] ℹ   → Extracted slug: "sample-page"
[12:34:57] ℹ   → Fetching page...
[12:34:58] ℹ   → Found page ID: 42
[12:34:58] ℹ   → Updating page content...
[12:34:59] ✓   → Page updated successfully (appended new related links section)
...
============================================================
✓ WordPress Page Updater Complete
============================================================
Total processed: 3
✓ Successfully updated: 2
ℹ Skipped (no changes): 1
✗ Failed: 0

Log file: /path/to/logs/update-2024-01-15-12-34-56.log
```

## Content Management

### Markers System

The application uses HTML comments as markers to identify related links sections:

```html
<!-- related-links-start -->
Your related links HTML here
<!-- related-links-end -->
```

### Behavior

- **First Run**: If a page doesn't have markers, the links are appended to the end with new markers
- **Subsequent Runs**: If markers already exist, the content between them is **replaced** with new links
- **Skipping**: If the content is already identical, the update is skipped (no unnecessary API calls)

## Environment Variables

### Required

- `WORDPRESS_SITE_URL` - Base URL of your WordPress site (e.g., `https://example.com`)
- `WORDPRESS_USERNAME` - WordPress username
- `WORDPRESS_APP_PASSWORD` - WordPress Application Password (spaces included)

### Optional

- `DELAY_MS` - Milliseconds to wait between API requests (default: `500`)

## Logging

The application creates timestamped log files in the `logs/` directory:

- **File format**: `update-YYYY-MM-DD-HHmmss.log`
- **Contents**: All console output is duplicated to the log file
- **Location**: Check console output for exact log file path

### Log Levels

- **✓** (green) - Success
- **✗** (red) - Error
- **⚠** (yellow) - Warning
- **⊘** (cyan) - Skipped
- **ℹ** (default) - Info

## Troubleshooting

### "Missing required environment variable"

**Error**: `Error: Missing required environment variable: WORDPRESS_SITE_URL`

**Solution**: 
1. Create `.env` file: `cp .env.example .env`
2. Edit `.env` and fill in all required variables
3. Verify the file is in the project root directory

### "Authentication failed"

**Error**: `Error: Authentication failed. Check your credentials and Application Password.`

**Solution**:
1. Verify your WordPress username is correct
2. Check that Application Passwords are enabled in WordPress
3. Ensure the password was copied exactly (includes spaces)
4. Regenerate the Application Password in WordPress and update `.env`

### "Page with slug not found"

**Error**: `Error: Failed to fetch page by slug "sample-page": Page with slug "sample-page" not found (404)`

**Solution**:
1. Verify the page exists in WordPress
2. Check that the URL is correct in your CSV
3. Ensure the page slug matches the URL path (use actual WordPress slug, not custom permalink)
4. Pages must be published to be accessible via REST API

### "CSV file not found"

**Error**: `Error: CSV file not found: /path/to/pages.csv`

**Solution**:
1. Create a `pages.csv` file in the project root directory
2. See `pages.csv.example` for the correct format
3. Verify the file has the columns: `url` and `links_html`

### "Invalid URL format"

**Error**: `Error: Row 2: Invalid URL format: "example.com/page"`

**Solution**:
1. Ensure all URLs include the protocol: `https://` or `http://`
2. Full URL should be: `https://example.com/page`

### "Missing required columns"

**Error**: `Error: Row 3: Missing required columns. Expected 'url' and 'links_html'.`

**Solution**:
1. Verify your CSV has exactly these column headers: `url,links_html`
2. Check that there are no extra spaces around column names
3. Ensure every row has values for both columns

## API Rate Limiting

The application includes a configurable 500ms delay between requests. This prevents rate limiting on your WordPress server:

- Default: `500ms` per request
- Typical WordPress: ~10 requests/second (100ms per request)
- Safe buffer: `500ms` is conservative

Adjust if needed (not recommended to go below 300ms):

```bash
# In .env
DELAY_MS=300
```

## Project Structure

```
wordpress-page-updater/
├── index.js                    # Main entry point
├── package.json               # Dependencies and scripts
├── .env.example               # Environment template
├── .gitignore                 # Git ignore rules
├── README.md                  # This file
├── pages.csv.example          # Example CSV data
├── lib/
│   ├── logger.js              # Logging utility (console + file)
│   ├── wordpress-api.js       # WordPress REST API wrapper
│   ├── csv-processor.js       # CSV parsing and validation
│   └── content-manager.js     # Content manipulation utilities
└── logs/                      # Timestamped log files (created on first run)
```

## Code Style

- Modern JavaScript (ES modules)
- Async/await for asynchronous operations
- Comprehensive error handling
- Detailed comments for complex logic
- Production-ready code quality

## Security Notes

- **Never commit `.env` file** - It's in `.gitignore` for a reason
- **Store passwords securely** - Use `.env` for local development only
- **Use HTTPS URLs** - All WordPress sites should use HTTPS in production
- **Limit account permissions** - Create a dedicated WordPress user for automation tasks
- **Review logs for sensitive data** - Log files may contain usernames or URLs

## Contributing

Feel free to fork, modify, and use this tool for your WordPress automation needs.

## License

MIT License - Use freely for personal and commercial projects.

## Support

For issues or questions:
1. Check the **Troubleshooting** section above
2. Review the log file: `logs/update-*.log`
3. Verify your `.env` configuration
4. Ensure WordPress REST API is enabled and responsive

---

**Version**: 1.0.0  
**Last Updated**: 2024
