/**
 * Analyzes Jira issue dependencies, parent epics, subtasks, and cross-service
 * framework/library versions to flag incomplete prerequisites or mismatches.
 */

const DONE_CATEGORY_KEYS = new Set(['done']);
const DONE_STATUS_NAMES = new Set(['done', 'closed', 'resolved', 'completed', 'released']);

/**
 * Determines whether a Jira issue status represents completion.
 *
 * @param {object} statusObj
 * @returns {boolean}
 */
export function isIssueDone(statusObj) {
  const categoryKey = statusObj?.statusCategory?.key?.toLowerCase();
  if (categoryKey && DONE_CATEGORY_KEYS.has(categoryKey)) return true;
  const name = statusObj?.name?.toLowerCase();
  return Boolean(name && DONE_STATUS_NAMES.has(name));
}

/**
 * Extracts framework/runtime major version mentions from text (e.g. "Angular 18",
 * "Node 22", "Design System v3") so cross-service mismatches can be surfaced.
 *
 * @param {string} text
 * @returns {Array<{ stack: string, major: number, raw: string }>}
 */
export function extractVersionSignals(text = '') {
  if (!text) return [];
  const patterns = [
    { stack: 'angular', regex: /\bangular\s*v?(\d{1,2})\b/gi },
    { stack: 'node', regex: /\bnode(?:\.js)?\s*v?(\d{1,2})\b/gi },
    { stack: 'react', regex: /\breact\s*v?(\d{1,2})\b/gi },
    { stack: 'design-system', regex: /\b(?:design[- ]system|ui[- ]kit|tokens?)\s*v?(\d{1,2})\b/gi },
  ];

  const signals = [];
  for (const { stack, regex } of patterns) {
    for (const match of text.matchAll(regex)) {
      signals.push({
        stack,
        major: Number(match[1]),
        raw: match[0],
      });
    }
  }
  return signals;
}

/**
 * Summarizes a linked Jira issue record consistently.
 *
 * @param {object} linkedIssue
 * @param {string} relationship
 */
function summarizeLinkedIssue(linkedIssue, relationship) {
  const status = linkedIssue?.fields?.status;
  return {
    key: linkedIssue?.key || 'UNKNOWN',
    summary: linkedIssue?.fields?.summary || '',
    issueType: linkedIssue?.fields?.issuetype?.name || 'Unknown',
    status: status?.name || 'Unknown',
    isDone: isIssueDone(status),
    relationship,
  };
}

/**
 * Inspects a Jira issue's parent, subtasks, and issue links to compute
 * migration readiness and cross-service version compatibility.
 *
 * @param {object} issue
 */
export function analyzeMigrationDependencies(issue) {
  const fields = issue?.fields || {};
  const issueKey = issue?.key || 'UNKNOWN';
  const primarySummary = fields.summary || '';
  const primarySignals = extractVersionSignals(
    `${primarySummary} ${(fields.labels || []).join(' ')}`
  );

  const parentContext = fields.parent
    ? summarizeLinkedIssue(fields.parent, 'Parent / Epic')
    : null;

  const subtasks = (Array.isArray(fields.subtasks) ? fields.subtasks : []).map((sub) =>
    summarizeLinkedIssue(sub, 'Subtask')
  );
  const incompleteSubtasks = subtasks.filter((s) => !s.isDone);

  const upstreamBlockers = [];
  const downstreamImpacted = [];
  const relatedIssues = [];

  for (const link of Array.isArray(fields.issuelinks) ? fields.issuelinks : []) {
    const linkName = link?.type?.name || 'Relates';
    if (link.inwardIssue) {
      const inwardDesc = link?.type?.inward || linkName;
      const item = summarizeLinkedIssue(link.inwardIssue, inwardDesc);
      if (/block|depend|require|precede/i.test(inwardDesc)) {
        upstreamBlockers.push(item);
      } else {
        relatedIssues.push(item);
      }
    }
    if (link.outwardIssue) {
      const outwardDesc = link?.type?.outward || linkName;
      const item = summarizeLinkedIssue(link.outwardIssue, outwardDesc);
      if (/block|depend|require/i.test(outwardDesc)) {
        downstreamImpacted.push(item);
      } else {
        relatedIssues.push(item);
      }
    }
  }

  const openBlockers = upstreamBlockers.filter((b) => !b.isDone);

  // Detect cross-service version mismatches between the primary ticket and linked issues
  const allLinked = [
    ...(parentContext ? [parentContext] : []),
    ...upstreamBlockers,
    ...downstreamImpacted,
    ...relatedIssues,
    ...subtasks,
  ];
  const versionMismatches = [];

  for (const linked of allLinked) {
    const linkedSignals = extractVersionSignals(linked.summary);
    for (const pSig of primarySignals) {
      for (const lSig of linkedSignals) {
        if (pSig.stack === lSig.stack && pSig.major !== lSig.major) {
          versionMismatches.push({
            stack: pSig.stack,
            primaryIssue: { key: issueKey, version: pSig.major, match: pSig.raw },
            linkedIssue: { key: linked.key, version: lSig.major, match: lSig.raw, status: linked.status },
            message: `${linked.key} targets ${pSig.stack} v${lSig.major} while ${issueKey} targets v${pSig.major}.`,
          });
        }
      }
    }
  }

  let readinessStatus = 'READY';
  if (openBlockers.length > 0 || versionMismatches.length > 0) {
    readinessStatus = 'BLOCKED';
  } else if (incompleteSubtasks.length > 0) {
    readinessStatus = 'AT_RISK';
  }

  return {
    issueKey,
    summary: primarySummary,
    readinessStatus,
    parentContext,
    upstreamBlockers,
    openBlockersCount: openBlockers.length,
    downstreamImpacted,
    relatedIssues,
    subtasks,
    incompleteSubtasksCount: incompleteSubtasks.length,
    versionMismatches,
  };
}
