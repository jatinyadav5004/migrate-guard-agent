import { evaluateCompliance } from './evaluators/complianceEvaluator.js';
import { analyzeMigrationDependencies } from './evaluators/dependencyAnalyzer.js';
import { buildReadinessCommentAdf } from './formatters/adfChecklistFormatter.js';
import { extractConfluencePageIds, extractTextFromAdf } from './utils/textExtractors.js';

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
 * Factory creating the 3 MigrateGuard Rovo action handlers with injectable
 * dependencies for straightforward unit testing.
 *
 * @param {object} client
 */
export function createHandlers(client) {
  return {
    /**
     * Rovo Action: `check-compliance`
     * Evaluates Jira issue details and linked Confluence guides across UI theme/token,
     * WCAG accessibility, and breaking API rules.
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
      const pageIds = extractConfluencePageIds(remoteLinks, descriptionText);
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
     * Rovo Action: `get-migration-dependencies`
     * Inspects parent epic, subtasks, linked blockers, and cross-service version compatibility.
     */
    async getDependencies(payload) {
      const issueKey = resolveIssueKey(payload);
      const issue = await client.getIssue(issueKey);
      const report = analyzeMigrationDependencies(issue);

      console.log(
        `MigrateGuard getDependencies completed for ${issueKey}: ${report.readinessStatus}`
      );
      return report;
    },

    /**
     * Rovo Action: `post-readiness-comment`
     * Converts Markdown checklist content to ADF and publishes it on the Jira issue.
     */
    async postComment(payload) {
      const issueKey = resolveIssueKey(payload);
      const checklistContent = String(payload?.checklistContent || '').trim();
      if (!checklistContent) {
        throw new Error('Missing required checklistContent for post-readiness-comment.');
      }

      const adfDocument = buildReadinessCommentAdf(checklistContent, { issueKey });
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
