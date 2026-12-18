# MigrateGuard — Atlassian Codegeist 2026

A context-aware **Rovo Agent** built on **Atlassian Forge** (`nodejs22.x`) to orchestrate framework upgrades, design token/UI theme compliance, WCAG accessibility checks, cross-service dependency audits, and standardized Release-Readiness Checklist comments in Jira.

## Architecture

- [`manifest.yml`](manifest.yml) — Defines the `migrateguard-agent` (`rovo:agent`), 3 Rovo actions (`check-compliance`, `get-migration-dependencies`, `post-readiness-comment`), Forge function handlers (`index.*`), and Jira + Confluence OAuth scopes.
- [`src/index.js`](src/index.js) — Forge entry point wiring `@forge/api` to action handlers.
- [`src/handlers.js`](src/handlers.js) — Action orchestration for all 3 Rovo actions.
- [`src/services/atlassianClient.js`](src/services/atlassianClient.js) — Authenticated `api.asUser()` wrapper for Jira REST API v3 and Confluence REST API v2/v1.
- [`src/evaluators/complianceEvaluator.js`](src/evaluators/complianceEvaluator.js) — Evaluates UI theme/design tokens, WCAG accessibility, and breaking API changes across Jira issue fields + linked Confluence guides.
- [`src/evaluators/dependencyAnalyzer.js`](src/evaluators/dependencyAnalyzer.js) — Inspects parent epics, subtasks, blockers, and cross-service version mismatches.
- [`src/formatters/adfChecklistFormatter.js`](src/formatters/adfChecklistFormatter.js) — Converts Markdown checklists into Atlassian Document Format (ADF) for Jira v3 comments.

## Local Verification

```powershell
npm test
```

## Setup, Registration & Deployment (Windows PowerShell)

> **Important:** Forge CLI requires Node.js LTS **22.x** (`22.23.4+`) or **24.x** (`24.22.1+`). If `node -v` shows an older release (such as `v18.x`), switch via `nvm` before installing `@forge/cli`.

1. **Activate Node 22 LTS in PowerShell and verify `@forge/cli`:**
   ```powershell
   $env:PATH = "C:\Users\jatin\AppData\Roaming\nvm\v22.24.0;$env:PATH"
   node -v
   forge --version
   ```
   *(If you previously installed Node 18 standalone at `C:\Program Files\nodejs`, uninstalling that standalone Node 18 allows `nvm use 22.24.0` to take over `C:\Program Files\nodejs` globally.)*

2. **Project dependencies are already installed (`npm install`):**
   ```powershell
   cd C:\Users\jatin\.gemini\antigravity\scratch\migrateguard
   npm test
   ```

3. **Authenticate with your Scoped Atlassian API Token:**
   Create a Forge API token at <https://id.atlassian.com/manage-profile/security/api-tokens>, then run:
   ```powershell
   forge login
   ```

4. **Register this codebase as your Forge app (populates `app.id` in `manifest.yml`):**
   ```powershell
   forge register
   forge lint
   ```

5. **Deploy & install onto your developer site:**
   ```powershell
   forge deploy
   forge install --site jatinyadav5004-1797525925349.atlassian.net --product jira
   ```
   *(Also install on Confluence if prompted or via `forge install --site jatinyadav5004-1797525925349.atlassian.net --product confluence` so Confluence scopes are consented.)*

6. **Live local debugging:**
   ```powershell
   forge tunnel
   ```
