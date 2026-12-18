import assert from 'node:assert/strict';
import test from 'node:test';
import { buildReadinessCommentAdf } from '../src/formatters/adfChecklistFormatter.js';
import { createHandlers, resolveIssueKey } from '../src/handlers.js';

test('buildReadinessCommentAdf builds valid Jira ADF doc with headings, checklists, and marks', () => {
  const markdown = [
    '## Compliance Summary',
    '- [x] **Design Tokens**: Migrated `--ds-surface` variables',
    '- [ ] **WCAG 2.1 AA**: Pending screen-reader audit',
    '---',
    '1. Resolve `DS-42` blocker',
  ].join('\n');

  const adf = buildReadinessCommentAdf(markdown, {
    issueKey: 'PLAT-104',
    timestamp: '2026-12-17T17:00:00.000Z',
  });

  assert.equal(adf.type, 'doc');
  assert.equal(adf.version, 1);
  assert.equal(adf.content[0].type, 'heading');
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

test('createHandlers wires checkCompliance, getDependencies, and postComment end-to-end', async () => {
  const posted = [];
  const mockClient = {
    async getIssue(key) {
      return {
        key,
        fields: {
          summary: 'Upgrade UI to Angular 18',
          description: 'Using design tokens and WCAG 2.1 AA checks, ng update complete, unit tests pass.',
          issuelinks: [],
          subtasks: [],
        },
      };
    },
    async getIssueRemoteLinks() {
      return [{ globalId: 'appId=x&pageId=777' }];
    },
    async getConfluencePage(id) {
      return { id, title: 'Frontend Migration Guide', storageHtml: '<p>Must verify WCAG 2.1 AA.</p>' };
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

  const deps = await handlers.getDependencies({ issueKey: 'PLAT-104' });
  assert.equal(deps.readinessStatus, 'READY');

  const commentRes = await handlers.postComment({
    issueKey: 'PLAT-104',
    checklistContent: '- [x] Ready for release',
  });
  assert.equal(commentRes.success, true);
  assert.equal(commentRes.commentId, '10099');
  assert.equal(posted.length, 1);
  assert.equal(posted[0].adf.type, 'doc');
});
