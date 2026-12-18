import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateCompliance } from '../src/evaluators/complianceEvaluator.js';
import {
  extractCommentTexts,
  extractConfluencePageIds,
  extractConfluenceSections,
  extractCustomFieldTexts,
  extractTextFromAdf,
  stripConfluenceHtml,
} from '../src/utils/textExtractors.js';

test('extractTextFromAdf extracts nested text and link URLs', () => {
  const adf = {
    type: 'doc',
    version: 1,
    content: [
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'Upgrade to Angular 18 using design tokens.' },
          { type: 'inlineCard', attrs: { url: 'https://example.atlassian.net/wiki/spaces/ENG/pages/987654/Guide' } },
        ],
      },
    ],
  };

  const text = extractTextFromAdf(adf);
  assert.match(text, /Angular 18/);
  assert.match(text, /pages\/987654/);
});

test('extractConfluencePageIds deduplicates remote links and description URLs', () => {
  const remoteLinks = [
    { globalId: 'appId=abc&pageId=111222', object: { url: 'https://site.atlassian.net/wiki/spaces/ENG/pages/111222/Migration' } },
    { object: { url: 'https://site.atlassian.net/wiki/pages/viewpage.action?pageId=333444' } },
  ];
  const ids = extractConfluencePageIds(
    remoteLinks,
    'See https://site.atlassian.net/wiki/spaces/ENG/pages/111222/Migration and /pages/555666'
  );

  assert.deepEqual(ids, ['111222', '333444', '555666']);
});

test('stripConfluenceHtml, extractConfluenceSections, and extractCustomFieldTexts parse Confluence and custom fields', () => {
  const html =
    '<h2>Design Tokens</h2><p>Must replace hardcoded colors with --ds-surface tokens.</p><h2>Accessibility</h2><ul><li>Verify WCAG 2.1 AA contrast.</li></ul>';
  const clean = stripConfluenceHtml(html);
  assert.match(clean, /Design Tokens\nMust replace hardcoded colors/);

  const sections = extractConfluenceSections(html);
  assert.equal(sections.length, 2);
  assert.equal(sections[0].heading, 'Design Tokens');
  assert.equal(sections[1].heading, 'Accessibility');

  const cfs = extractCustomFieldTexts({
    summary: 'ignored',
    customfield_10042: [{ value: 'Angular 18' }, { value: 'WCAG AA' }],
    customfield_10043: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Checked changelog' }] }] },
  });
  assert.equal(cfs.length, 2);
  assert.equal(cfs[0].text, 'Angular 18, WCAG AA');
  assert.equal(cfs[1].text, 'Checked changelog');
});

test('extractCommentTexts includes engineering comments and skips generated MigrateGuard checklists', () => {
  const comments = extractCommentTexts({
    comments: [
      {
        id: '1',
        author: { displayName: 'Alice' },
        body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'MigrateGuard Release-Readiness Checklist — WARN' }] }] },
      },
      {
        id: '2',
        author: { displayName: 'Bob' },
        body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Verified WCAG 2.1 AA with axe-core and --ds-surface design tokens.' }] }] },
      },
    ],
  });

  assert.equal(comments.length, 1);
  assert.equal(comments[0].author, 'Bob');
});

test('evaluateCompliance scans comments and matches Confluence sections', () => {
  const issue = {
    key: 'PLAT-104',
    fields: {
      summary: 'Migrate Billing UI to Angular 18',
      description: {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'Migrated colors to --ds-surface design tokens and typography tokens. Ran ng update migration guide with standalone components and unit tests pass.',
              },
            ],
          },
        ],
      },
      comment: {
        comments: [
          {
            id: '10',
            author: { displayName: 'QA Engineer' },
            body: {
              type: 'doc',
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: 'Verified WCAG 2.1 AA contrast ratio 4.5:1 and keyboard navigation with axe-core.' }],
                },
              ],
            },
          },
        ],
      },
      labels: ['angular-18', 'a11y-verified'],
      status: { name: 'In Review' },
      issuetype: { name: 'Story' },
    },
  };

  const result = evaluateCompliance({
    issue,
    confluencePages: [
      {
        id: '101',
        title: 'Angular 18 Migration Guide',
        storageHtml:
          '<h2>Design Tokens</h2><p>Teams must replace hardcoded hex colors with design tokens.</p>' +
          '<h2>WCAG Compliance</h2><p>Verify WCAG 2.1 AA keyboard navigation and contrast.</p>' +
          '<h2>Observability Telemetry</h2><p>Must configure OpenTelemetry tracing spans and Grafana alerts.</p>',
      },
    ],
  });

  assert.equal(result.overallStatus, 'PASS');
  assert.equal(result.commentsEvaluated, 1);
  assert.equal(result.categories.length, 3);
  assert.ok(result.categories.every((c) => c.status === 'PASS'));
  assert.equal(result.confluenceGuidesAnalyzed.length, 1);
  assert.equal(result.confluenceSectionsEvaluated.length, 3);
  assert.equal(result.confluenceSectionsEvaluated[0].status, 'ADDRESSED');
  assert.equal(result.confluenceSectionsEvaluated[2].status, 'NEEDS_REVIEW');
});

test('evaluateCompliance returns FAIL on hardcoded hex colors and legacy packages', () => {
  const issue = {
    key: 'PLAT-205',
    fields: {
      summary: 'Quick patch using #ff00aa and ::ng-deep with rxjs-compat',
      description: 'Skip a11y for now due to deadline.',
      status: { name: 'In Progress' },
    },
  };

  const result = evaluateCompliance({ issue, confluencePages: [] });
  assert.equal(result.overallStatus, 'FAIL');
  assert.equal(result.categories.find((c) => c.id === 'ui-theme-tokens').status, 'FAIL');
  assert.equal(result.categories.find((c) => c.id === 'wcag-accessibility').status, 'FAIL');
  assert.equal(result.categories.find((c) => c.id === 'breaking-api-changes').status, 'FAIL');
});

test('evaluateCompliance returns WARN when evidence is missing without explicit violations', () => {
  const issue = {
    key: 'PLAT-300',
    fields: {
      summary: 'Update dashboard module',
      description: 'Routine cleanup task.',
      status: { name: 'To Do' },
    },
  };

  const result = evaluateCompliance({ issue, confluencePages: [] });
  assert.equal(result.overallStatus, 'WARN');
  assert.ok(result.categories.every((c) => c.status === 'WARN'));
});
