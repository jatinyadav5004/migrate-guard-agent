import {
  extractCommentTexts,
  extractConfluenceSections,
  extractCustomFieldTexts,
  extractTextFromAdf,
  stripConfluenceHtml,
} from '../utils/textExtractors.js';

/**
 * Rule definitions for the three MigrateGuard compliance domains.
 * Each rule inspects combined Jira ticket + comments + Confluence guide context
 * and produces deterministic Pass / Warn / Fail findings.
 */
const COMPLIANCE_CATEGORIES = [
  {
    id: 'ui-theme-tokens',
    name: 'UI Theme & Design Token Compliance',
    positivePatterns: [
      /\bdesign\s+tokens?\b/i,
      /\bads\b|\batlassian\s+design\b/i,
      /\bcss\s+var(iable)?s?\b|--ds-[a-z0-9-]+/i,
      /\btheme\s+(provider|tokens?|migration)\b/i,
      /\btypography\s+tokens?\b|\bfont\s+tokens?\b/i,
    ],
    riskPatterns: [
      {
        pattern: /#[0-9a-f]{3,8}\b/i,
        reason: 'Hardcoded hex color literal detected; replace with semantic design tokens.',
      },
      {
        pattern: /!important\b/i,
        reason: 'CSS !important override detected; may break upgraded theme specificity.',
      },
      {
        pattern: /\b(hardcoded\s+font|legacy\s+font|arial|times\s+new\s+roman|::ng-deep)\b/i,
        reason: 'Deprecated styling/font override (e.g., ::ng-deep or legacy font) detected.',
      },
    ],
    missingEvidenceWarning:
      'No explicit design token, CSS variable, or typography migration verification noted in ticket or comments.',
    remediation:
      'Replace hardcoded hex colors/fonts with semantic design tokens and verify theme switching.',
  },
  {
    id: 'wcag-accessibility',
    name: 'WCAG Accessibility Standards',
    positivePatterns: [
      /\bwcag\s*2\.[012](\s*(aa|aaa))?\b/i,
      /\ba11y\b|\baccessibility\b/i,
      /\bcontrast\s+ratio\b|\b4\.5:1\b/i,
      /\baria-[a-z-]+\b|\bscreen\s*reader\b|\bkeyboard\s+nav(igation)?\b/i,
      /\baxe(-core)?\b|\blighthouse\s+accessibility\b/i,
    ],
    riskPatterns: [
      {
        pattern: /\b(missing\s+alt|no\s+alt\s+text|missing\s+aria|skip\s+a11y|bypass\s+wcag)\b/i,
        reason: 'Accessibility gap explicitly flagged (missing alt/ARIA or skipped check).',
      },
      {
        pattern: /\b(low\s+contrast|contrast\s+fail|tabindex\s*>\s*0|positive\s+tabindex)\b/i,
        reason: 'WCAG contrast or focus-order violation mentioned.',
      },
      {
        pattern: /\bclickable\s+div\b|\bdiv\s+onClick\b/i,
        reason: 'Non-semantic interactive element detected; use native <button> or <a>.',
      },
    ],
    missingEvidenceWarning:
      'No WCAG 2.1/2.2 AA, keyboard navigation, contrast, or ARIA verification documented.',
    remediation:
      'Run automated axe/Lighthouse accessibility checks and verify keyboard focus + 4.5:1 contrast.',
  },
  {
    id: 'breaking-api-changes',
    name: 'Breaking API & Framework Migration',
    positivePatterns: [
      /\bng\s+update\b|\bmigration\s+guide\b|\bchangelog\b/i,
      /\bstandalone\s+components?\b|\bprovidehttpclient\b|\bcontrol\s+flow\b/i,
      /\bunit\s+tests?\s+(pass|updated|green)\b|\be2e\s+tests?\b/i,
      /\bpeer\s+dependenc(y|ies)\s+resolved\b|\bpolyfill\b/i,
    ],
    riskPatterns: [
      {
        pattern: /\b(breaking\s+change|removed\s+api|deprecated\s+api|httpmodule\s+removed)\b/i,
        reason: 'Breaking or removed framework API referenced without confirmed resolution.',
      },
      {
        pattern: /\b(peer\s+dep(endency)?\s+conflict|ERESOLVE|incompatible\s+version)\b/i,
        reason: 'Dependency/peer-dependency conflict flagged.',
      },
      {
        pattern: /\b(viewengine|tslint|protractor|rxjs-compat)\b/i,
        reason: 'Legacy/removed Angular ecosystem package (ViewEngine/TSLint/Protractor/rxjs-compat) detected.',
      },
    ],
    missingEvidenceWarning:
      'No framework upgrade test coverage, changelog review, or API compatibility verification noted.',
    remediation:
      'Verify breaking API replacements against the Confluence migration guide and confirm CI test suite passes.',
  },
];

const REQUIREMENT_LINE_REGEX =
  /\b(must|required|deprecated|do not|avoid|wcag|token|breaking|upgrade|minimum|forbidden|verify|ensure)\b/i;

const STOP_WORDS = new Set([
  'about', 'after', 'against', 'always', 'before', 'check', 'ensure', 'every',
  'guide', 'migration', 'must', 'never', 'other', 'required', 'should', 'their',
  'these', 'those', 'using', 'verify', 'where', 'which', 'with',
]);

/**
 * Extracts normative requirements/guidance lines from Confluence guide plain text.
 *
 * @param {string} guideText
 * @returns {string[]}
 */
export function extractGuideRequirements(guideText) {
  if (!guideText) return [];
  const lines = guideText
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length >= 12 && line.length <= 280);

  return lines.filter((line) => REQUIREMENT_LINE_REGEX.test(line)).slice(0, 12);
}

/**
 * Extracts significant technical keywords from a Confluence section to evaluate
 * whether the Jira ticket or comments address that section.
 *
 * @param {string} text
 * @returns {string[]}
 */
function extractSectionKeywords(text) {
  const tokens = String(text || '')
    .toLowerCase()
    .match(/[a-z0-9][a-z0-9._-]{3,}/g) || [];
  const unique = [];
  for (const token of tokens) {
    if (!STOP_WORDS.has(token) && !unique.includes(token)) {
      unique.push(token);
    }
  }
  return unique.slice(0, 12);
}

/**
 * Evaluates each Confluence section against combined Jira ticket + comment text.
 *
 * @param {{ id: string, title: string, storageHtml: string }} page
 * @param {string} ticketTextLower
 */
function evaluateConfluenceSections(page, ticketTextLower) {
  const sections = extractConfluenceSections(page.storageHtml || '');
  return sections
    .map((section) => {
      const ruleLines = section.lines.filter((l) => REQUIREMENT_LINE_REGEX.test(l));
      const candidateLines = ruleLines.length > 0 ? ruleLines : section.lines;
      const keywords = extractSectionKeywords(`${section.heading} ${candidateLines.join(' ')}`);
      const matchedKeywords = keywords.filter((kw) => ticketTextLower.includes(kw));

      return {
        pageId: page.id,
        pageTitle: page.title,
        sectionHeading: section.heading,
        ruleCount: ruleLines.length,
        matchedKeywords: matchedKeywords.slice(0, 5),
        status: matchedKeywords.length >= 2 || (keywords.length <= 2 && matchedKeywords.length >= 1)
          ? 'ADDRESSED'
          : 'NEEDS_REVIEW',
        sampleRules: candidateLines.slice(0, 3),
      };
    })
    .slice(0, 10);
}

/**
 * Computes overall evaluation status across category statuses.
 *
 * @param {Array<{ status: 'PASS' | 'WARN' | 'FAIL' }>} categories
 * @returns {'PASS' | 'WARN' | 'FAIL'}
 */
function aggregateStatus(categories) {
  if (categories.some((c) => c.status === 'FAIL')) return 'FAIL';
  if (categories.some((c) => c.status === 'WARN')) return 'WARN';
  return 'PASS';
}

/**
 * Evaluates a single compliance category against ticket text and Confluence guides.
 *
 * @param {typeof COMPLIANCE_CATEGORIES[number]} rule
 * @param {string} ticketText
 * @param {string[]} guideRequirements
 */
function evaluateCategory(rule, ticketText, guideRequirements) {
  const failures = [];
  for (const risk of rule.riskPatterns) {
    if (risk.pattern.test(ticketText)) {
      failures.push(risk.reason);
    }
  }

  const evidence = [];
  for (const pattern of rule.positivePatterns) {
    const match = ticketText.match(pattern);
    if (match) {
      evidence.push(`Matched ticket signal: "${match[0]}"`);
    }
  }

  const relatedGuideRules = guideRequirements.filter(
    (line) =>
      rule.positivePatterns.some((p) => p.test(line)) ||
      rule.riskPatterns.some((r) => r.pattern.test(line))
  );

  let status = 'PASS';
  const findings = [];

  if (failures.length > 0) {
    status = 'FAIL';
    findings.push(...failures);
  } else if (evidence.length === 0) {
    status = 'WARN';
    findings.push(rule.missingEvidenceWarning);
  } else {
    findings.push(...evidence);
  }

  if (relatedGuideRules.length > 0) {
    findings.push(`Confluence guide rules checked: ${relatedGuideRules.slice(0, 2).join(' | ')}`);
  }

  return {
    id: rule.id,
    category: rule.name,
    status,
    findings,
    remediation: status === 'PASS' ? null : rule.remediation,
  };
}

/**
 * Runs a full MigrateGuard compliance evaluation on a Jira issue (including
 * description, custom fields, and comments) and its linked Confluence guides.
 *
 * @param {{
 *   issue: object,
 *   confluencePages?: Array<{ id: string, title: string, storageHtml: string, url?: string }>
 * }} params
 */
export function evaluateCompliance({ issue, confluencePages = [] }) {
  const fields = issue?.fields || {};
  const issueKey = issue?.key || 'UNKNOWN';
  const summary = fields.summary || '';
  const descriptionText = extractTextFromAdf(fields.description);
  const labels = Array.isArray(fields.labels) ? fields.labels : [];
  const components = Array.isArray(fields.components)
    ? fields.components.map((c) => c.name).filter(Boolean)
    : [];
  const customFields = extractCustomFieldTexts(fields);
  const comments = extractCommentTexts(fields.comment);

  const combinedTicketText = [
    summary,
    descriptionText,
    labels.join(' '),
    components.join(' '),
    customFields.map((cf) => cf.text).join(' '),
    comments.map((c) => c.text).join(' '),
  ]
    .filter(Boolean)
    .join('\n');

  const ticketTextLower = combinedTicketText.toLowerCase();

  const analyzedGuides = confluencePages.map((page) => {
    const plainText = stripConfluenceHtml(page.storageHtml || '');
    const requirements = extractGuideRequirements(plainText);
    const sectionsEvaluated = evaluateConfluenceSections(page, ticketTextLower);
    return {
      id: page.id,
      title: page.title,
      url: page.url || null,
      extractedRequirementsCount: requirements.length,
      requirements,
      sectionsEvaluated,
    };
  });

  const allGuideRequirements = analyzedGuides.flatMap((g) => g.requirements);
  const confluenceSectionsEvaluated = analyzedGuides.flatMap((g) => g.sectionsEvaluated);
  const categories = COMPLIANCE_CATEGORIES.map((rule) =>
    evaluateCategory(rule, combinedTicketText, allGuideRequirements)
  );

  const notes = [];
  if (analyzedGuides.length === 0) {
    notes.push(
      'No linked Confluence migration guide was found on this ticket; evaluation used built-in MigrateGuard rules.'
    );
  }

  const overallStatus = aggregateStatus(categories);
  const recommendedActions = categories
    .filter((c) => c.remediation)
    .map((c) => `[${c.status}] ${c.category}: ${c.remediation}`);

  return {
    issueKey,
    summary,
    statusName: fields.status?.name || 'Unknown',
    issueType: fields.issuetype?.name || 'Unknown',
    labels,
    components,
    customFieldsEvaluated: customFields.length,
    commentsEvaluated: comments.length,
    overallStatus,
    categories,
    confluenceGuidesAnalyzed: analyzedGuides.map(({ requirements, sectionsEvaluated, ...meta }) => ({
      ...meta,
      sectionsCount: sectionsEvaluated.length,
      sampleRequirements: requirements.slice(0, 5),
    })),
    confluenceSectionsEvaluated,
    notes,
    recommendedActions,
  };
}
