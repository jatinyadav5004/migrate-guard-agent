import assert from 'node:assert/strict';
import test from 'node:test';
import { buildReadinessCommentAdf, resolvePanelStyle } from '../src/formatters/adfChecklistFormatter.js';
import { createHandlers, resolveIssueKey } from '../src/handlers.js';

test('resolvePanelStyle maps explicit and inferred statuses to ADF panel types', () => {
  assert.equal(resolvePanelStyle('anything', 'PASS').panelType, 'success');
  assert.equal(resolvePanelStyle('anything', 'FAIL').panelType, 'error');
  assert.equal(resolvePanelStyle('Overall Status: WARN').panelType, 'warning');
  assert.equal(resolvePanelStyle('General summary').panelType, 'info');
});

test('buildReadinessCommentAdf builds valid Jira ADF doc with colored panel, checklists, and marks', () => {
  const markdown = [
    '## Compliance Summary',
    '- [x] **Design Tokens**: Migrated `--ds-surface` variables',
    '- [ ] **WCAG 2.1 AA**: Pending screen-reader audit',
    '---',
    '1. Resolve `DS-42` blocker',
  ].join('\n');

  const adf = buildReadinessCommentAdf(markdown, {
    issueKey: 'PLAT-104',
    overallStatus: 'WARN',
    timestamp: '2026-12-17T17:00:00.000Z',
  });

  assert.equal(adf.type, 'doc');
  assert.equal(adf.version, 1);
  assert.equal(adf.content[0].type, 'panel');
  assert.equal(adf.content[0].attrs.panelType, 'warning');
  const bulletList = adf.content.find((n) => n.type === 'bulletList');
  assert.ok(bulletList);
  assert.equal(bulletList.content.length, 2);
  const firstParagraphNodes = bulletList.content[0].content[0].content;
  assert.ok(firstParagraphNodes.some((n) => n.marks?.[0]?.type === 'strong'));
  assert.ok(firstParagraphNodes.some((n) => n.marks?.[0]?.type === 'code'));
  assert.ok(adf.content.some((n) => n.type === 'orderedList'));
});

test('resolveIssueKey reads explicit input or Rovo Jira context', () => {
  assert.equal(resolveIssueKey({ issueKey: ' plat-104 ' }), 'PLAT-104');
  assert.equal(resolveIssueKey({ context: { jira: { issueKey: 'ENG-9' } } }), 'ENG-9');
  assert.throws(() => resolveIssueKey({}), /Missing required Jira issueKey/);
});

test('createHandlers wires checkCompliance, hydrated getDependencies, and postComment end-to-end', async () => {
  const posted = [];
  const mockClient = {
    async getIssue(key) {
      if (key === 'DS-42') {
        return {
          key: 'DS-42',
          fields: {
            summary: 'Shared UI Kit',
            description: 'Compatible with Angular 16',
            priority: { name: 'Blocker' },
            assignee: { displayName: 'Alex' },
            status: { name: 'In Progress', statusCategory: { key: 'indeterminate' } },
          },
        };
      }
      return {
        key,
        fields: {
          summary: 'Upgrade UI to Angular 18',
          description: 'Using design tokens and WCAG 2.1 AA checks, ng update complete, unit tests pass.',
          issuelinks: [
            {
              type: { name: 'Blocks', inward: 'is blocked by', outward: 'blocks' },
              inwardIssue: {
                key: 'DS-42',
                fields: {
                  summary: 'Shared UI Kit',
                  status: { name: 'In Progress', statusCategory: { key: 'indeterminate' } },
                },
              },
            },
          ],
          subtasks: [],
        },
      };
    },
    async getIssueRemoteLinks() {
      return [{ globalId: 'appId=x&pageId=777' }];
    },
    async getConfluencePage(id) {
      return { id, title: 'Frontend Migration Guide', storageHtml: '<h2>Accessibility</h2><p>Must verify WCAG 2.1 AA.</p>' };
    },
    async searchConfluenceGuides() {
      return [];
    },
    async addIssueComment(key, adf) {
      posted.push({ key, adf });
      return { id: '10099', created: '2026-12-17T17:00:00.000Z' };
    },
  };

  const handlers = createHandlers(mockClient);

  const compliance = await handlers.checkCompliance({ issueKey: 'PLAT-104' });
  assert.equal(compliance.issueKey, 'PLAT-104');
  assert.equal(compliance.overallStatus, 'PASS');
  assert.equal(compliance.confluenceSectionsEvaluated.length, 1);

  const deps = await handlers.getDependencies({ issueKey: 'PLAT-104' });
  assert.equal(deps.readinessStatus, 'BLOCKED');
  assert.equal(deps.upstreamBlockers[0].assignee, 'Alex');
  assert.equal(deps.versionMismatches.length, 1);

  const commentRes = await handlers.postComment({
    issueKey: 'PLAT-104',
    overallStatus: 'FAIL',
    checklistContent: '- [x] Ready for release',
  });
  assert.equal(commentRes.success, true);
  assert.equal(commentRes.commentId, '10099');
  assert.equal(posted[0].adf.type, 'doc');
  assert.equal(posted[0].adf.content[0].attrs.panelType, 'error');
});
