import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateCompliance } from '../src/evaluators/complianceEvaluator.js';
import {
  extractConfluencePageIds,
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

test('stripConfluenceHtml and extractCustomFieldTexts parse Confluence and custom fields', () => {
  const clean = stripConfluenceHtml('<h2>Rules</h2><p>Must use <strong>WCAG 2.1 AA</strong> &amp; design tokens.</p>');
  assert.match(clean, /Rules\nMust use WCAG 2\.1 AA & design tokens\./);

  const cfs = extractCustomFieldTexts({
    summary: 'ignored',
    customfield_10042: [{ value: 'Angular 18' }, { value: 'WCAG AA' }],
    customfield_10043: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Checked changelog' }] }] },
  });
  assert.equal(cfs.length, 2);
  assert.equal(cfs[0].text, 'Angular 18, WCAG AA');
  assert.equal(cfs[1].text, 'Checked changelog');
});

test('evaluateCompliance returns PASS when all 3 compliance domains have positive evidence', () => {
  const issue = {
    key: 'PLAT-104',
    fields: {
      summary: 'Migrate Billing UI to Angular 18 with design tokens',
      description: {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'Migrated colors to --ds-surface CSS variables and typography tokens. Verified WCAG 2.1 AA contrast ratio 4.5:1 and keyboard navigation with axe-core. Ran ng update migration guide, switched to standalone components and provideHttpClient, unit tests pass.',
              },
            ],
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
        storageHtml: '<p>Teams must replace hardcoded hex colors with design tokens and verify WCAG 2.1 AA.</p>',
      },
    ],
  });

  assert.equal(result.overallStatus, 'PASS');
  assert.equal(result.categories.length, 3);
  assert.ok(result.categories.every((c) => c.status === 'PASS'));
  assert.equal(result.confluenceGuidesAnalyzed.length, 1);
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
