/**
 * Shared text extraction utilities for Atlassian Document Format (ADF),
 * Confluence storage XHTML, Jira comments, and Jira custom fields.
 */

const GENERATED_CHECKLIST_MARKER = 'MigrateGuard Release-Readiness Checklist';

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
 * Decodes common HTML entities and normalizes whitespace.
 *
 * @param {string} raw
 * @returns {string}
 */
function cleanHtmlFragment(raw) {
  return String(raw || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, ' ')
    .trim();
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
 * Parses Confluence storage XHTML into heading-scoped sections so compliance
 * evaluation can cross-reference specific guide sections against ticket evidence.
 *
 * @param {string} html
 * @returns {Array<{ heading: string, lines: string[] }>}
 */
export function extractConfluenceSections(html) {
  if (!html || typeof html !== 'string') return [];

  const tokenRegex = /<(h[1-6]|p|li)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  const sections = [];
  let current = { heading: 'Overview', lines: [] };

  for (const match of html.matchAll(tokenRegex)) {
    const tag = match[1].toLowerCase();
    const text = cleanHtmlFragment(match[2]);
    if (!text) continue;

    if (tag.startsWith('h')) {
      if (current.lines.length > 0 || current.heading !== 'Overview') {
        sections.push(current);
      }
      current = { heading: text, lines: [] };
    } else {
      current.lines.push(text);
    }
  }

  if (current.lines.length > 0 || (sections.length === 0 && cleanHtmlFragment(html))) {
    if (current.lines.length === 0) {
      const fallbackLines = stripConfluenceHtml(html).split('\n').filter(Boolean);
      current.lines.push(...fallbackLines);
    }
    if (current.lines.length > 0) {
      sections.push(current);
    }
  }

  return sections;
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

    const pathMatches = value.matchAll(/\/pages\/(\d+)/g);
    for (const match of pathMatches) {
      ids.add(match[1]);
    }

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
 * Extracts readable text from Jira issue comments while ignoring prior
 * auto-generated MigrateGuard checklists so previous warnings do not pollute
 * fresh audits.
 *
 * @param {object} commentField
 * @returns {Array<{ id: string, author: string, text: string }>}
 */
export function extractCommentTexts(commentField) {
  const comments = Array.isArray(commentField?.comments) ? commentField.comments : [];
  const results = [];

  for (const comment of comments) {
    const text = extractTextFromAdf(comment?.body);
    if (!text || text.includes(GENERATED_CHECKLIST_MARKER)) continue;
    results.push({
      id: String(comment.id || ''),
      author: comment?.author?.displayName || 'Unknown',
      text,
    });
  }

  return results;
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
