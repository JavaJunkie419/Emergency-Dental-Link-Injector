/**
 * Elementor Manager - handles adding content to Elementor pages
 */
class ElementorManager {
  /**
   * Check if a page is built with Elementor
   * @param {object} page - Page object from WordPress API
   * @returns {boolean}
   */
  static isElementorPage(page) {
    return page._elementor_data && typeof page._elementor_data === 'string';
  }

  /**
   * Parse Elementor data
   * @param {string} elementorDataJson - Raw Elementor JSON string
   * @returns {object} Parsed Elementor structure
   */
  static parseElementorData(elementorDataJson) {
    try {
      return JSON.parse(elementorDataJson);
    } catch (error) {
      throw new Error(`Failed to parse Elementor data: ${error.message}`);
    }
  }

  /**
   * Add HTML content as a text widget to Elementor page
   * @param {string} elementorDataJson - Raw Elementor JSON string
   * @param {string} htmlContent - HTML content to add
   * @param {string} searchText - Optional: text to search for to insert after
   * @returns {string} Updated Elementor JSON string
   */
  static addContentWidget(elementorDataJson, htmlContent, searchText = null) {
    const data = this.parseElementorData(elementorDataJson);

    // Create a new text widget element
    const newWidget = {
      id: `text-${Date.now()}`,
      elType: 'widget',
      settings: {
        editor: htmlContent,
        editor_type: 'visual'
      },
      widgetType: 'text-editor',
      elements: []
    };

    // Find the main container
    if (Array.isArray(data) && data.length > 0) {
      const mainContainer = data[0];

      if (!mainContainer.elements) {
        mainContainer.elements = [];
      }

      // If searchText provided, try to find it and insert after
      if (searchText) {
        let insertIndex = -1;

        // Search for element containing the text
        for (let i = 0; i < mainContainer.elements.length; i++) {
          const element = mainContainer.elements[i];
          const elementText = JSON.stringify(element);

          if (elementText.includes(searchText)) {
            insertIndex = i + 1;
            break;
          }
        }

        if (insertIndex > -1) {
          // Insert after the found element
          mainContainer.elements.splice(insertIndex, 0, newWidget);
          return JSON.stringify(data);
        }
      }

      // Default: add to end if not found or no search text
      mainContainer.elements.push(newWidget);
    }

    return JSON.stringify(data);
  }

  /**
   * Check if content already exists in Elementor data
   * @param {string} elementorDataJson - Raw Elementor JSON string
   * @param {string} searchText - Text to search for
   * @returns {boolean}
   */
  static contentExists(elementorDataJson, searchText) {
    return elementorDataJson.includes(searchText);
  }
}

export default ElementorManager;
