import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeMigrationDependencies } from '../src/evaluators/dependencyAnalyzer.js';

test('analyzeMigrationDependencies flags open blockers, hydrated metadata, and version mismatches', () => {
  const issue = {
    key: 'PLAT-104',
    fields: {
      summary: 'Upgrade Checkout MFE to Angular 18',
      labels: ['angular-18'],
      fixVersions: [{ name: '2026.12' }],
      parent: {
        key: 'PLAT-100',
        fields: {
          summary: 'Q4 Frontend Angular 18 Migration Epic',
          status: { name: 'In Progress', statusCategory: { key: 'indeterminate' } },
          issuetype: { name: 'Epic' },
        },
      },
      subtasks: [
        {
          key: 'PLAT-105',
          fields: {
            summary: 'Update unit tests',
            status: { name: 'Done', statusCategory: { key: 'done' } },
            issuetype: { name: 'Sub-task' },
          },
        },
      ],
      issuelinks: [
        {
          type: { name: 'Blocks', inward: 'is blocked by', outward: 'blocks' },
          inwardIssue: {
            key: 'DS-42',
            fields: {
              summary: 'Release shared UI library',
              status: { name: 'In Progress', statusCategory: { key: 'indeterminate' } },
              issuetype: { name: 'Task' },
            },
          },
        },
        {
          type: { name: 'Blocks', inward: 'is blocked by', outward: 'blocks' },
          outwardIssue: {
            key: 'BILL-19',
            fields: {
              summary: 'Adopt Checkout MFE in Billing portal',
              status: { name: 'To Do', statusCategory: { key: 'new' } },
              issuetype: { name: 'Story' },
            },
          },
        },
      ],
    },
  };

  const hydratedIssues = {
    'DS-42': {
      key: 'DS-42',
      fields: {
        summary: 'Release shared UI library',
        description: 'Currently built against Angular 16; Angular 18 upgrade pending.',
        priority: { name: 'High' },
        assignee: { displayName: 'Mitch Davis' },
        fixVersions: [{ name: '2026.12' }],
        status: { name: 'In Progress', statusCategory: { key: 'indeterminate' } },
        issuetype: { name: 'Task' },
      },
    },
  };

  const report = analyzeMigrationDependencies(issue, hydratedIssues);
  assert.equal(report.readinessStatus, 'BLOCKED');
  assert.equal(report.openBlockersCount, 1);
  assert.equal(report.upstreamBlockers[0].key, 'DS-42');
  assert.equal(report.upstreamBlockers[0].assignee, 'Mitch Davis');
  assert.equal(report.upstreamBlockers[0].priority, 'High');
  assert.equal(report.downstreamImpacted[0].key, 'BILL-19');
  assert.equal(report.parentContext.key, 'PLAT-100');
  assert.deepEqual(report.fixVersions, ['2026.12']);
  assert.equal(report.incompleteSubtasksCount, 0);
  assert.equal(report.versionMismatches.length, 1);
  assert.match(report.versionMismatches[0].message, /DS-42 targets angular v16 while PLAT-104 targets v18/);
});

test('analyzeMigrationDependencies reports READY when blockers and subtasks are Done', () => {
  const issue = {
    key: 'PLAT-110',
    fields: {
      summary: 'Upgrade Auth Service to Node 22',
      subtasks: [
        {
          key: 'PLAT-111',
          fields: {
            summary: 'Smoke tests',
            status: { name: 'Done', statusCategory: { key: 'done' } },
          },
        },
      ],
      issuelinks: [
        {
          type: { name: 'Blocks', inward: 'is blocked by', outward: 'blocks' },
          inwardIssue: {
            key: 'CORE-12',
            fields: {
              summary: 'Base image Node 22 published',
              status: { name: 'Closed', statusCategory: { key: 'done' } },
            },
          },
        },
      ],
    },
  };

  const report = analyzeMigrationDependencies(issue);
  assert.equal(report.readinessStatus, 'READY');
  assert.equal(report.openBlockersCount, 0);
  assert.equal(report.versionMismatches.length, 0);
});
