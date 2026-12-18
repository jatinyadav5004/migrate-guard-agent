/**
 * Shared text extraction utilities for Atlassian Document Format (ADF),
 * Confluence storage XHTML, and Jira custom fields.
 */

/**
 * Recursively extracts readable plain text from an Atlassian Document Format (ADF) node.
 * Handles plain strings gracefully as well.
 *
 * @param {unknown} node
 * @returns {string}
 */
export function extractTextFromAdf(node) {
  if (node == null) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) {
    return node.map(extractTextFromAdf).filter(Boolean).join(' ');
  }
  if (typeof node !== 'object') return String(node);

  const parts = [];
  if (typeof node.text === 'string') {
    parts.push(node.text);
  }
  if (node.attrs && typeof node.attrs.url === 'string') {
    parts.push(node.attrs.url);
  }
  if (node.attrs && typeof node.attrs.text === 'string') {
    parts.push(node.attrs.text);
  }
  if (Array.isArray(node.content)) {
    const childText = node.content.map(extractTextFromAdf).filter(Boolean).join(' ');
    if (childText) parts.push(childText);
  }

  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

/**
 * Converts Confluence storage XHTML into clean plain text while preserving
 * line breaks at block boundaries.
 *
 * @param {string} html
 * @returns {string}
 */
export function stripConfluenceHtml(html) {
  if (!html || typeof html !== 'string') return '';

  return html
    .replace(/<\/(p|li|h[1-6]|tr|div|br)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n+/g, '\n')
    .trim();
}

/**
 * Extracts Confluence page IDs from Jira remote links and raw text URLs.
 *
 * @param {Array<object>} remoteLinks
 * @param {string} rawText
 * @returns {string[]} Deduplicated array of numeric Confluence page IDs.
 */
export function extractConfluencePageIds(remoteLinks = [], rawText = '') {
  const ids = new Set();

  const tryAddFromString = (value) => {
    if (!value || typeof value !== 'string') return;

    // Matches /wiki/spaces/KEY/pages/123456/... or /pages/123456
    const pathMatches = value.matchAll(/\/pages\/(\d+)/g);
    for (const match of pathMatches) {
      ids.add(match[1]);
    }

    // Matches pageId=123456 in query strings or Jira remote link globalId
    const paramMatches = value.matchAll(/pageId=(\d+)/gi);
    for (const match of paramMatches) {
      ids.add(match[1]);
    }
  };

  for (const link of remoteLinks) {
    tryAddFromString(link?.globalId);
    tryAddFromString(link?.object?.url);
  }

  tryAddFromString(rawText);

  return [...ids];
}

/**
 * Extracts readable values from Jira custom fields (`customfield_*`).
 *
 * @param {Record<string, unknown>} fields
 * @returns {Array<{ key: string, text: string }>}
 */
export function extractCustomFieldTexts(fields = {}) {
  const results = [];

  for (const [key, value] of Object.entries(fields)) {
    if (!key.startsWith('customfield_') || value == null) continue;

    let text = '';
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      text = String(value);
    } else if (Array.isArray(value)) {
      text = value
        .map((item) => {
          if (typeof item === 'string') return item;
          if (item && typeof item === 'object') {
            return item.value || item.name || extractTextFromAdf(item);
          }
          return '';
        })
        .filter(Boolean)
        .join(', ');
    } else if (typeof value === 'object') {
      if (value.type === 'doc') {
        text = extractTextFromAdf(value);
      } else {
        text = value.value || value.name || value.displayName || '';
      }
    }

    const cleaned = text.trim();
    if (cleaned) {
      results.push({ key, text: cleaned });
    }
  }

  return results;
}
