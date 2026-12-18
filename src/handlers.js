import { evaluateCompliance } from './evaluators/complianceEvaluator.js';
import { analyzeMigrationDependencies } from './evaluators/dependencyAnalyzer.js';
import { buildReadinessCommentAdf } from './formatters/adfChecklistFormatter.js';
import {
  extractCommentTexts,
  extractConfluencePageIds,
  extractTextFromAdf,
} from './utils/textExtractors.js';

const MAX_HYDRATED_BLOCKERS = 3;

/**
 * Resolves the Jira issue key from explicit action inputs or Rovo UI context.
 *
 * @param {object} payload
 * @returns {string}
 */
export function resolveIssueKey(payload = {}) {
  const key =
    payload.issueKey ||
    payload.context?.jira?.issueKey ||
    payload.context?.issueKey ||
    '';
  const normalized = String(key).trim().toUpperCase();
  if (!normalized) {
    throw new Error('Missing required Jira issueKey in action input or context.');
  }
  return normalized;
}

/**
 * Fetches linked Confluence pages gracefully without failing the whole audit
 * if a particular page cannot be read or Confluence is unlinked.
 *
 * @param {object} client
 * @param {string[]} pageIds
 * @param {string} fallbackSearchQuery
 */
async function loadConfluenceGuides(client, pageIds, fallbackSearchQuery) {
  const pages = [];
  const warnings = [];

  for (const pageId of pageIds) {
    try {
      const page = await client.getConfluencePage(pageId);
      pages.push(page);
    } catch (err) {
      warnings.push(`Could not fetch linked Confluence page ${pageId}: ${err.message}`);
    }
  }

  if (pages.length === 0 && fallbackSearchQuery) {
    try {
      const discovered = await client.searchConfluenceGuides(fallbackSearchQuery);
      pages.push(...discovered);
    } catch (err) {
      warnings.push(`Confluence guide search skipped: ${err.message}`);
    }
  }

  return { pages, warnings };
}

/**
 * Hydrates up to `MAX_HYDRATED_BLOCKERS` open upstream blockers so assignee,
 * priority, and description version signals are surfaced in the report.
 *
 * @param {object} client
 * @param {object} initialReport
 * @returns {Promise<Record<string, object>>}
 */
async function hydrateOpenBlockers(client, initialReport) {
  const openKeys = (initialReport.upstreamBlockers || [])
    .filter((b) => !b.isDone && b.key && b.key !== 'UNKNOWN')
    .map((b) => b.key)
    .slice(0, MAX_HYDRATED_BLOCKERS);

  const hydrated = {};
  for (const blockerKey of openKeys) {
    try {
      hydrated[blockerKey] = await client.getIssue(blockerKey);
    } catch (err) {
      console.warn(`Could not hydrate blocker ${blockerKey}:`, err.message);
    }
  }
  return hydrated;
}

/**
 * Factory creating the 3 MigrateGuard Rovo / MCP action handlers with injectable
 * dependencies for straightforward unit testing.
 *
 * @param {object} client
 */
export function createHandlers(client) {
  return {
    /**
     * Rovo & MCP Action: `check-compliance`
     * Evaluates Jira issue details, comments, and linked Confluence guide sections
     * across UI theme/token, WCAG accessibility, and breaking API rules.
     */
    async checkCompliance(payload) {
      const issueKey = resolveIssueKey(payload);
      const issue = await client.getIssue(issueKey);

      let remoteLinks = [];
      try {
        remoteLinks = await client.getIssueRemoteLinks(issueKey);
      } catch (err) {
        console.warn(`Remote link lookup failed for ${issueKey}:`, err.message);
      }

      const descriptionText = extractTextFromAdf(issue?.fields?.description);
      const commentText = extractCommentTexts(issue?.fields?.comment)
        .map((c) => c.text)
        .join(' ');
      const pageIds = extractConfluencePageIds(remoteLinks, `${descriptionText} ${commentText}`);
      if (payload?.confluencePageId) {
        const explicitId = String(payload.confluencePageId).trim();
        if (explicitId && !pageIds.includes(explicitId)) {
          pageIds.unshift(explicitId);
        }
      }

      const fallbackQuery = issue?.fields?.summary ? 'migration compliance' : '';
      const { pages, warnings } = await loadConfluenceGuides(client, pageIds, fallbackQuery);

      const evaluation = evaluateCompliance({ issue, confluencePages: pages });
      if (warnings.length > 0) {
        evaluation.notes.push(...warnings);
      }

      console.log(`MigrateGuard checkCompliance completed for ${issueKey}: ${evaluation.overallStatus}`);
      return evaluation;
    },

    /**
     * Rovo & MCP Action: `get-migration-dependencies`
     * Inspects parent epic, subtasks, linked blockers (hydrating open blockers),
     * and cross-service version compatibility.
     */
    async getDependencies(payload) {
      const issueKey = resolveIssueKey(payload);
      const issue = await client.getIssue(issueKey);
      const initialReport = analyzeMigrationDependencies(issue);
      const hydrated = await hydrateOpenBlockers(client, initialReport);
      const report =
        Object.keys(hydrated).length > 0
          ? analyzeMigrationDependencies(issue, hydrated)
          : initialReport;

      console.log(
        `MigrateGuard getDependencies completed for ${issueKey}: ${report.readinessStatus}`
      );
      return report;
    },

    /**
     * Rovo & MCP Action: `post-readiness-comment`
     * Converts Markdown checklist content to colored-panel ADF and publishes it on Jira.
     */
    async postComment(payload) {
      const issueKey = resolveIssueKey(payload);
      const checklistContent = String(payload?.checklistContent || '').trim();
      if (!checklistContent) {
        throw new Error('Missing required checklistContent for post-readiness-comment.');
      }

      const adfDocument = buildReadinessCommentAdf(checklistContent, {
        issueKey,
        overallStatus: payload?.overallStatus,
      });
      const created = await client.addIssueComment(issueKey, adfDocument);

      console.log(`MigrateGuard posted readiness comment ${created?.id || ''} to ${issueKey}`);
      return {
        success: true,
        issueKey,
        commentId: created?.id || null,
        createdAt: created?.created || null,
      };
    },
  };
}
