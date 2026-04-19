/**
 * Content Manager handles HTML content manipulation
 * Specifically for managing related links markers in page content
 */
class ContentManager {
  // Markers for related links section
  static START_MARKER = '<!-- related-links-start -->';
  static END_MARKER = '<!-- related-links-end -->';

  /**
   * Check if content already contains the related links markers
   * @param {string} content - Existing page content
   * @returns {boolean} True if markers are present
   */
  static hasLinksMarkers(content) {
    if (!content) return false;
    return (
      content.includes(this.START_MARKER) && content.includes(this.END_MARKER)
    );
  }

  /**
   * Replace the existing related links section with new content
   * If markers don't exist, appends the new section
   * @param {string} content - Existing page content
   * @param {string} linksHtml - New links HTML to insert
   * @returns {object} { newContent, isNew } - Updated content and whether this is a new section
   */
  static appendLinks(content, linksHtml) {
    if (!content) content = '';

    const hasMarkers = this.hasLinksMarkers(content);

    if (hasMarkers) {
      // Replace existing section between markers
      const regex = new RegExp(
        `${this.escapeHtml(this.START_MARKER)}[\\s\\S]*?${this.escapeHtml(
          this.END_MARKER
        )}`,
        'g'
      );

      const newSection = `${this.START_MARKER}\n${linksHtml}\n${this.END_MARKER}`;
      const newContent = content.replace(regex, newSection);

      return {
        newContent,
        isNew: false,
        wasUpdated: true
      };
    } else {
      // Append new section to the end
      const newSection = `\n\n${this.START_MARKER}\n${linksHtml}\n${this.END_MARKER}`;
      const newContent = content + newSection;

      return {
        newContent,
        isNew: true,
        wasUpdated: true
      };
    }
  }

  /**
   * Remove the related links section from content
   * Useful for cleaning up before re-adding
   * @param {string} content - Existing page content
   * @returns {string} Content without markers section
   */
  static stripMarkers(content) {
    if (!content) return content;

    const regex = new RegExp(
      `\\n?\\n?${this.escapeHtml(this.START_MARKER)}[\\s\\S]*?${this.escapeHtml(
        this.END_MARKER
      )}\\n?\\n?`,
      'g'
    );

    return content.replace(regex, '').trimEnd();
  }

  /**
   * Escape special regex characters in HTML comments
   * @param {string} str - String to escape
   * @returns {string} Escaped string for use in regex
   */
  static escapeHtml(str) {
    return str
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(/</g, '\\<')
      .replace(/>/g, '\\>');
  }

  /**
   * Get the current related links content if it exists
   * @param {string} content - Page content
   * @returns {string|null} The HTML content between markers, or null if not found
   */
  static getExistingLinks(content) {
    if (!this.hasLinksMarkers(content)) {
      return null;
    }

    const startIdx = content.indexOf(this.START_MARKER) + this.START_MARKER.length;
    const endIdx = content.indexOf(this.END_MARKER);

    return content.substring(startIdx, endIdx).trim();
  }
}

export default ContentManager;
