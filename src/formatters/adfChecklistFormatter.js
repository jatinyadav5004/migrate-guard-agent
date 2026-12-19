/**
 * Converts Markdown checklist output into valid Atlassian Document Format (ADF)
 * with colored status panels for Jira Cloud REST API v3 issue comments.
 */

const STATUS_PANEL_MAP = {
  PASS: { panelType: 'success', badge: '✅ PASS' },
  WARN: { panelType: 'warning', badge: '⚠️ WARN' },
  FAIL: { panelType: 'error', badge: '❌ FAIL' },
  INFO: { panelType: 'info', badge: 'ℹ️ AUDIT' },
};

/**
 * Resolves the ADF panel type from explicit status or checklist text signals.
 * info
 * @param {string} checklistContent
 * @param {string} [explicitStatus]
 * @returns {{ panelType: 'success'|'warning'|'error'|'info', badge: string }}
 */
export function resolvePanelStyle(checklistContent, explicitStatus) {
  const normalized = String(explicitStatus || '').trim().toUpperCase();
  if (STATUS_PANEL_MAP[normalized]) {
    return STATUS_PANEL_MAP[normalized];
  }

  const text = String(checklistContent || '');
  if (/\b(overall(\s+status)?:\s*fail|\bfail\b|❌|blocked)\b/i.test(text)) {
    return STATUS_PANEL_MAP.FAIL;
  }
  if (/\b(overall(\s+status)?:\s*warn|\bwarn\b|⚠️|at_risk)\b/i.test(text)) {
    return STATUS_PANEL_MAP.WARN;
  }
  if (/\b(overall(\s+status)?:\s*pass|\bpass\b|✅\s*ready)\b/i.test(text)) {
    return STATUS_PANEL_MAP.PASS;
  }
  return STATUS_PANEL_MAP.INFO;
}

/**
 * Parses inline markdown (`**bold**` and `` `code` ``) into ADF text nodes.
 *
 * @param {string} line
 * @returns {Array<object>}
 */
function parseInlineNodes(line) {
  const nodes = [];
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;

  for (const match of line.matchAll(tokenRegex)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      nodes.push({ type: 'text', text: line.slice(lastIndex, idx) });
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push({
        type: 'text',
        text: token.slice(2, -2),
        marks: [{ type: 'strong' }],
      });
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push({
        type: 'text',
        text: token.slice(1, -1),
        marks: [{ type: 'code' }],
      });
    }
    lastIndex = idx + token.length;
  }

  if (lastIndex < line.length) {
    nodes.push({ type: 'text', text: line.slice(lastIndex) });
  }

  return nodes.length > 0 ? nodes : [{ type: 'text', text: ' ' }];
}

/**
 * Normalizes markdown checkbox prefixes (`- [x]`, `- [ ]`) into readable
 * status badges for Jira comment bullet lists.
 *
 * @param {string} itemText
 * @returns {string}
 */
function normalizeChecklistItem(itemText) {
  if (/^\[x\]\s*/i.test(itemText)) {
    return `✅ ${itemText.replace(/^\[x\]\s*/i, '')}`;
  }
  if (/^\[\s?\]\s*/.test(itemText)) {
    return `⬜ ${itemText.replace(/^\[\s?\]\s*/, '')}`;
  }
  return itemText;
}

/**
 * Builds an ADF `doc` (version 1) wrapping `checklistContent` in a colored
 * Atlassian ADF `panel` banner + structured checklist content.
 *
 * @param {string} checklistContent
 * @param {{ issueKey?: string, overallStatus?: string, timestamp?: string }} [meta]
 * @returns {object}
 */
export function buildReadinessCommentAdf(checklistContent, meta = {}) {
  const timestamp = meta.timestamp || new Date().toISOString();
  const { panelType, badge } = resolvePanelStyle(checklistContent, meta.overallStatus);
  const lines = String(checklistContent || '').split(/\r?\n/);

  const content = [
    {
      type: 'panel',
      attrs: { panelType },
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: `MigrateGuard Release-Readiness Checklist — ${badge}`,
              marks: [{ type: 'strong' }],
            },
          ],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: `Automated migration & compliance audit for ${meta.issueKey || 'Jira issue'}.`,
            },
          ],
        },
      ],
    },
  ];

  let bulletBuffer = [];
  let orderedBuffer = [];

  const flushBullets = () => {
    if (bulletBuffer.length === 0) return;
    content.push({
      type: 'bulletList',
      content: bulletBuffer.map((item) => ({
        type: 'listItem',
        content: [{ type: 'paragraph', content: parseInlineNodes(item) }],
      })),
    });
    bulletBuffer = [];
  };

  const flushOrdered = () => {
    if (orderedBuffer.length === 0) return;
    content.push({
      type: 'orderedList',
      content: orderedBuffer.map((item) => ({
        type: 'listItem',
        content: [{ type: 'paragraph', content: parseInlineNodes(item) }],
      })),
    });
    orderedBuffer = [];
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushBullets();
      flushOrdered();
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      flushBullets();
      flushOrdered();
      content.push({ type: 'rule' });
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      flushBullets();
      flushOrdered();
      const level = Math.min(Math.max(headingMatch[1].length, 1), 6);
      content.push({
        type: 'heading',
        attrs: { level },
        content: parseInlineNodes(headingMatch[2]),
      });
      continue;
    }

    const bulletMatch = trimmed.match(/^[-*]\s+(.+)$/);
    if (bulletMatch) {
      flushOrdered();
      bulletBuffer.push(normalizeChecklistItem(bulletMatch[1]));
      continue;
    }

    const orderedMatch = trimmed.match(/^\d+\.\s+(.+)$/);
    if (orderedMatch) {
      flushBullets();
      orderedBuffer.push(orderedMatch[1]);
      continue;
    }

    flushBullets();
    flushOrdered();
    content.push({
      type: 'paragraph',
      content: parseInlineNodes(trimmed),
    });
  }

  flushBullets();
  flushOrdered();

  content.push({ type: 'rule' });
  content.push({
    type: 'paragraph',
    content: [
      {
        type: 'text',
        text: `Generated by MigrateGuard Rovo Agent (${meta.issueKey || 'Jira'}) • ${timestamp}`,
        marks: [{ type: 'em' }],
      },
    ],
  });

  return {
    type: 'doc',
    version: 1,
    content,
  };
}
