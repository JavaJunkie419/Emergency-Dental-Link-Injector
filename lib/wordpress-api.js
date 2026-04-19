import axios from 'axios';

/**
 * WordPress REST API wrapper class
 * Handles authentication and API calls for page operations
 */
class WordPressAPI {
  /**
   * Initialize WordPress API client
   * @param {string} siteUrl - Base URL of WordPress site (e.g., https://example.com)
   * @param {string} username - WordPress username
   * @param {string} appPassword - WordPress Application Password
   */
  constructor(siteUrl, username, appPassword) {
    if (!siteUrl || !username || !appPassword) {
      throw new Error('Missing required WordPress credentials');
    }

    this.siteUrl = siteUrl.replace(/\/$/, ''); // Remove trailing slash
    this.username = username;
    this.appPassword = appPassword;

    // Create axios instance with Basic Auth
    const authString = Buffer.from(`${username}:${appPassword}`).toString('base64');

    this.client = axios.create({
      baseURL: `${this.siteUrl}/wp-json/wp/v2`,
      headers: {
        Authorization: `Basic ${authString}`,
        'Content-Type': 'application/json'
      },
      timeout: 10000
    });
  }

  /**
   * Get a page by its slug
   * @param {string} slug - Page slug (e.g., 'hello-world')
   * @returns {Promise<object>} Page object with id and content
   */
  async getPageBySlug(slug) {
    try {
      const response = await this.client.get('/pages', {
        params: {
          slug: slug,
          per_page: 1
        }
      });

      if (!response.data || response.data.length === 0) {
        throw new Error(`Page with slug "${slug}" not found`);
      }

      const page = response.data[0];

      return {
        id: page.id,
        title: page.title?.rendered || '',
        slug: page.slug,
        content: page.content?.raw || page.content?.rendered || '',
        status: page.status || 'publish'
      };
    } catch (error) {
      // Re-throw with more context
      if (error.response?.status === 404) {
        throw new Error(`Page with slug "${slug}" not found (404)`);
      }
      throw new Error(
        `Failed to fetch page by slug "${slug}": ${error.message}`
      );
    }
  }

  /**
   * Update a page's content
   * @param {number} pageId - WordPress page ID
   * @param {string} content - New page content (HTML)
   * @param {object} options - Additional options (status, title, etc.)
   * @returns {Promise<object>} Updated page object
   */
  async updatePage(pageId, content, options = {}) {
    try {
      const updateData = {
        content: content,
        status: options.status || 'publish'
      };

      // Include title if provided
      if (options.title) {
        updateData.title = options.title;
      }

      const response = await this.client.post(`/pages/${pageId}`, updateData);

      return {
        id: response.data.id,
        title: response.data.title?.rendered || '',
        slug: response.data.slug,
        updated: true,
        status: response.data.status
      };
    } catch (error) {
      if (error.response?.status === 404) {
        throw new Error(`Page with ID ${pageId} not found (404)`);
      }
      if (error.response?.status === 401) {
        throw new Error(
          'Authentication failed. Check your credentials and Application Password.'
        );
      }
      throw new Error(
        `Failed to update page ${pageId}: ${error.message}`
      );
    }
  }

  /**
   * Test the connection by fetching a single page
   * Useful for validating credentials on startup
   * @returns {Promise<boolean>} True if connection successful
   */
  async testConnection() {
    try {
      await this.client.get('/pages', {
        params: {
          per_page: 1
        }
      });
      return true;
    } catch (error) {
      throw new Error(
        `Failed to connect to WordPress API: ${error.message}`
      );
    }
  }

  /**
   * Get full page data including meta (for Elementor support)
   * @param {string} slug - Page slug
   * @returns {Promise<object>} Full page object with meta data
   */
  async getPageBySlugWithMeta(slug) {
    try {
      const response = await this.client.get('/pages', {
        params: {
          slug: slug,
          per_page: 1,
          context: 'edit'
        }
      });

      if (!response.data || response.data.length === 0) {
        throw new Error(`Page with slug "${slug}" not found`);
      }

      const page = response.data[0];

      return {
        id: page.id,
        title: page.title?.rendered || '',
        slug: page.slug,
        content: page.content?.raw || page.content?.rendered || '',
        meta: page.meta || {},
        _elementor_data: page.meta?._elementor_data || null,
        status: page.status || 'publish'
      };
    } catch (error) {
      throw new Error(
        `Failed to fetch page by slug "${slug}": ${error.message}`
      );
    }
  }

  /**
   * Update page meta data (for Elementor)
   * @param {number} pageId - WordPress page ID
   * @param {string} metaKey - Meta field key
   * @param {*} metaValue - Meta field value
   * @returns {Promise<object>} Update result
   */
  async updatePageMeta(pageId, metaKey, metaValue) {
    try {
      const updateData = {
        meta: {
          [metaKey]: metaValue
        }
      };

      const response = await this.client.post(`/pages/${pageId}`, updateData);

      return {
        id: response.data.id,
        updated: true,
        meta: response.data.meta
      };
    } catch (error) {
      if (error.response?.status === 404) {
        throw new Error(`Page with ID ${pageId} not found (404)`);
      }
      throw new Error(`Failed to update page meta ${pageId}: ${error.message}`);
    }
  }
}

export default WordPressAPI;
