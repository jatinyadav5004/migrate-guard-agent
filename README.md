# MigrateGuard — Atlassian Codegeist 2026

A context-aware **Rovo Agent** and **Atlassian MCP Server** built on **Atlassian Forge** (`nodejs22.x`) to orchestrate framework upgrades, design token/UI theme compliance, WCAG accessibility checks, cross-service dependency audits, and color-coded Release-Readiness Checklist comments in Jira.

- [`docs/PROJECT_GUIDE.md`](docs/PROJECT_GUIDE.md) — Non-code product overview, user workflows, full Atlassian stack summary, and verified installation/demo links.

## Judge Installation Link

Install MigrateGuard (`production`) onto a Rovo-enabled Jira + Confluence site:
- [Install MigrateGuard on Jira & Confluence](https://developer.atlassian.com/console/install/1aba6f74-652f-4370-b6c5-95fec231bae7?signature=AYABeOc2q%2FVe2faTh%2FL5Q0uUUxcAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB3bNq%2FZ4uOSjgnBT7nraMxAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDJKpCtnOWuu49Zr1ogIBEIA7ZHuPwjLm%2BqP9V8R7fev0ilYiZLtxKIjtzskC5UCaDQN6znEbzLsxejL53qwaGI4AaziYXfXYky7E6AcAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgEsKzkrOGk6DvUKLjzDjR4YAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMxPPDUULm%2BSw9AsdxAgEQgDu5FtDbW%2BSnSLcpsIWk0B%2BACms4RgFSwPN9vtvnt7%2FbZF4kklAFpJOdB2g%2F%2BQYDZEs%2BdHxueVBhmHsz%2BAAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAYL7PqnGKuArS8iIcuS%2FuycAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAw6BcCl1557ji7xnbECARCAOzowPlf5eX9FsgJkRFYbhAmxSK87aGkKzJCrUL%2FL%2F3s0WE2Q%2FaZFM3lhCm7YlblR8dUo5lwlPq9i5rvFAgAAAAAMAAAQAAAAAAAAAAAAAAAAAEF9MLQqV1kLqOVzgOwS1rj%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADLRGAi6jz5ohlWxpMtdH0jFJBUBFO29zsaLMm8slZZQnmv6930Kyi%2B79eRIpmbqTLQzDHJJSyD%2BIbXlQOT%2FIztc%2FjQ%3D&product=confluence&product=jira)

## Architecture

- [`manifest.yml`](manifest.yml) — Defines `migrateguard-agent` (`rovo:agent`), `migrateguard-mcp` (`rovo:mcp` exposing the 3 tools as an MCP server), 3 `action` modules (`check-compliance`, `get-migration-dependencies`, `post-readiness-comment`), Forge function handlers (`index.*`), and Jira + Confluence OAuth scopes.
- [`src/index.js`](src/index.js) — Forge entry point wiring `@forge/api` to action handlers.
- [`src/handlers.js`](src/handlers.js) — Action orchestration for all 3 Rovo/MCP actions (including comment Confluence link discovery and open blocker hydration).
- [`src/services/atlassianClient.js`](src/services/atlassianClient.js) — Authenticated `api.asUser()` wrapper for Jira REST API v3 and Confluence REST API v2/v1.
- [`src/evaluators/complianceEvaluator.js`](src/evaluators/complianceEvaluator.js) — Evaluates UI theme/design tokens, WCAG accessibility, and breaking API changes across Jira descriptions, comments, custom fields, and Confluence guide sections.
- [`src/evaluators/dependencyAnalyzer.js`](src/evaluators/dependencyAnalyzer.js) — Inspects parent epics, subtasks, hydrated blockers, and cross-service version mismatches.
- [`src/formatters/adfChecklistFormatter.js`](src/formatters/adfChecklistFormatter.js) — Converts Markdown checklists into Atlassian Document Format (ADF) with color-coded `success` / `warning` / `error` status panels for Jira v3 comments.

## Local Verification

```powershell
npm test
```

## Setup, Registration & Deployment (Windows PowerShell)

1. **Activate Node 22 LTS in PowerShell and verify `@forge/cli`:**
   ```powershell
   $env:PATH = "C:\Users\jatin\AppData\Roaming\nvm\v22.24.0;$env:PATH"
   node -v
   forge --version
   ```

2. **Run tests & lint:**
   ```powershell
   cd C:\Users\jatin\.gemini\antigravity\scratch\migrateguard
   npm test
   forge lint
   ```

3. **Deploy to `production` & install:**
   ```powershell
   forge deploy -e production
   forge install -p Jira -s one-atlas-n4y1w.atlassian.net -e production --confirm-scopes
   forge install -p Confluence -s one-atlas-n4y1w.atlassian.net -e production --confirm-scopes
   ```

## Judge Testing Guide (Sample Ticket & Confluence Guide)

1. **Create a Confluence page** titled `Angular 18 Migration Guide` with sections:
   - `## Design Tokens`: *Teams must replace hardcoded hex colors with `--ds-surface` design tokens.*
   - `## WCAG Accessibility`: *Verify WCAG 2.1 AA contrast ratio 4.5:1 and keyboard navigation.*
   - `## Breaking APIs`: *Use `ng update`, standalone components, and `provideHttpClient`.*
2. **Test `FAIL` vs `PASS` in Jira + Rovo Chat**:
   - **Fail case**: Create a Jira issue containing `#ff00aa`, `::ng-deep`, `rxjs-compat`, or `"Skip a11y"`. Ask **MigrateGuard Agent**: *"Run check-compliance and get-migration-dependencies on `<KEY>` and post the Release-Readiness Checklist comment."*
   - **Pass case**: Update the ticket with design token, WCAG 2.1 AA, and `ng update` verification details and link the Confluence guide, then re-run **MigrateGuard Agent**.
3. **MCP Server (`rovo:mcp`)**: External MCP clients (or Rovo Studio custom agents) can connect via **Atlassian Administration → Apps → Sites → Connected apps** to invoke `check-compliance`, `get-migration-dependencies`, and `post-readiness-comment`.
