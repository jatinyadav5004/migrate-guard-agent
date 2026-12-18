# MigrateGuard — Complete Product, User & Atlassian Overview

> [!NOTE]
> **Atlassian Codegeist 2026** · Primary Category: **Apps for Software Teams** · Bonus Prizes: **Best Agents (Rovo / Assignable agents)** & **Best app with Atlassian MCP**

---

## 1. What MigrateGuard Is

**MigrateGuard** is a context-aware AI migration and release-readiness teammate built natively on **Atlassian Forge** for **Jira**, **Confluence**, and **Rovo**.

When engineering organizations run large-scale framework upgrades (such as Angular major upgrades), design-token rollouts, or multi-service platform migrations, teams routinely struggle with:
1. **Disconnected documentation**: Migration standards and compliance checklists live in Confluence pages, while daily ticket work happens in Jira.
2. **Late-stage UI & accessibility regressions**: Hardcoded colors/fonts, missing WCAG accessibility checks, and deprecated APIs are often caught only right before release.
3. **Hidden cross-team blockers**: Upstream prerequisite tickets and sibling services targeting incompatible framework versions go undetected across Epics and issue links.

**MigrateGuard** bridges Jira, Confluence, and Rovo Chat (plus MCP clients) so engineers and tech leads can audit any Jira ticket in seconds, surface blocker owners and version mismatches, and publish a standardized, color-coded **Release-Readiness Checklist** straight onto the Jira ticket.

---

## 2. Core Product Capabilities (Non-Technical)

| Capability | What It Does | Output for the User |
| :--- | :--- | :--- |
| **Compliance Auditing** (`Check Compliance`) | Reviews a Jira ticket's summary, description, labels, components, custom fields, and engineering comments alongside linked Confluence migration guides (section by section). | Returns a structured **PASS / WARN / FAIL** evaluation across **UI Theme & Design Tokens**, **WCAG Accessibility Standards**, and **Breaking API & Framework Migration**, plus Confluence section coverage (`ADDRESSED` vs. `NEEDS_REVIEW`). |
| **Dependency & Version Mapping** (`Get Migration Dependencies`) | Inspects the ticket's parent Epic, subtasks, upstream blockers (including assignee, priority, and target release), downstream impacted work, and framework version signals. | Computes **READY**, **AT_RISK**, or **BLOCKED** and flags cross-service major-version mismatches (e.g., Angular, Node.js, React, Design System). |
| **Color-Coded Readiness Checklists** (`Post Readiness Comment`) | Formats audit and dependency findings into a standardized Release-Readiness Checklist comment on the Jira issue. | Publishes a Jira comment topped with a color-coded status banner (**Success** green for `PASS`, **Warning** amber for `WARN`, **Error** red for `FAIL`). |
| **MCP Server Exposure** (`MigrateGuard MCP Server`) | Exposes all three capabilities as Model Context Protocol (MCP) tools. | Lets Rovo Studio custom agents and connected external AI assistants/IDEs invoke MigrateGuard safely using Atlassian permissions. |

---

## 3. How Users Use MigrateGuard

```mermaid
flowchart LR
    User["Engineer / Tech Lead"] --> Rovo["Rovo Chat in Jira or Confluence"]
    User --> MCP["Rovo Studio / External MCP Client"]
    Rovo --> Agent["MigrateGuard Agent"]
    MCP --> Server["MigrateGuard MCP Server"]
    Agent --> Actions["MigrateGuard Actions (Check Compliance, Dependencies, Post Checklist)"]
    Server --> Actions
    Actions --> Jira["Jira Cloud (Tickets, Comments, Epics, Links)"]
    Actions --> Conf["Confluence Cloud (Migration & Compliance Guides)"]
```

### Workflow 1: Run an Audit in Jira Rovo Chat
1. Open **Jira Cloud** (backlog, board, or any issue such as `PLAT-33255`).
2. Click **Ask Rovo** / **Open Rovo Chat** and select **MigrateGuard Agent** from the agent switcher.
3. Pick a conversation starter or ask naturally:
   - *"Run a migration compliance audit on this Jira issue"*
   - *"Check upstream and downstream dependency blockers"*
4. MigrateGuard inspects the ticket and returns a Pass/Warn/Fail breakdown with actionable remediation steps.

### Workflow 2: Evaluate Against a Confluence Migration Guide
1. Link your Confluence migration or architecture compliance guide to the Jira ticket (or paste its Confluence URL into the ticket description or comments).
2. Ask **MigrateGuard Agent** to check compliance (optionally supplying a specific Confluence page ID).
3. MigrateGuard reads the Confluence page heading by heading, extracts rules, and reports which guide sections are satisfied and which still need review.

### Workflow 3: Publish a Release-Readiness Checklist Comment
1. Ask **MigrateGuard Agent**: *"Post the Release-Readiness Checklist comment to this ticket"*.
2. MigrateGuard posts a standardized checklist comment directly on the Jira issue with a green (`PASS`), amber (`WARN`), or red (`FAIL`) callout panel for team sign-off.

### Workflow 4: Use via Rovo Studio or External MCP Clients
1. An organization or site administrator enables **MigrateGuard MCP Server** under **Atlassian Administration → Apps → Sites → Connected apps**.
2. Custom agents in **Rovo Studio** or MCP-compatible AI tools can then invoke **Check Compliance**, **Get Migration Dependencies**, and **Post Readiness Comment**.

> [!NOTE]
> You will see **two** `MigrateGuard Agent` entries in Rovo's agent picker on the demo site because the app is installed into both **Jira** and **Confluence** (required so MigrateGuard holds consent to read both Jira tickets and Confluence pages). Both entries run the same production deployment and actions.

---

## 4. Everything Atlassian Used in This Project

### Atlassian Cloud Products
- **Jira Cloud (Software)**: Ticket details, Epics, subtasks, issue links, remote links, custom fields, engineering comments, and Release-Readiness Checklist comments.
- **Confluence Cloud**: Hosting team migration guides, design-token policies, and WCAG accessibility checklists.
- **Atlassian Rovo**: Conversational AI layer (**Rovo Chat** & **Rovo Agents**) that discovers and orchestrates MigrateGuard's actions.
- **Atlassian Administration**: Organization/site controls and **Connected Apps** governance for MCP access.

### Atlassian Forge Platform & Developer Tooling
- **Atlassian Forge Managed Serverless Runtime (`nodejs22.x`)**: Hosts all app execution on Atlassian's infrastructure (**Runs on Atlassian** eligible—zero external databases, proxies, or servers needed).
- **Forge CLI (`v16.2.0`)**: Used to register, lint, deploy (`development` and `production`), install onto Jira & Confluence, and provision the Rovo-enabled Forge demo site (`one-atlas-n4y1w.atlassian.net`).
- **Atlassian Developer Console**: Used to monitor installations, manage environments, and share the installation link for Codegeist judges.

### Forge Manifest Modules & Discovery Metadata
- **`rovo:agent` (`migrateguard-agent`)**: Defines the agent's persona, instructions, 3 conversation starters, and bound actions.
- **`rovo:mcp` (`migrateguard-mcp`)**: Exposes MigrateGuard's 3 actions as an Atlassian MCP Server.
- **`action` (`check-compliance`, `get-migration-dependencies`, `post-readiness-comment`)**: Typed `GET` and `CREATE` action definitions so Rovo and MCP clients understand inputs and when to invoke each tool.
- **`function` (`checkComplianceFn`, `getDependenciesFn`, `postCommentFn`)**: Serverless execution handlers behind each action.
- **`app.rovo`**: Discovery metadata (`tag: mguard`, short description, and keywords `migration`, `compliance`, `wcag`, `dependencies`).

### Atlassian APIs, Formats & Security Scopes
- **Forge Product Fetch API (`@forge/api`) with `asUser()`**: Runs every Jira and Confluence request under the active user's permissions.
- **Jira Cloud REST API v3**: Reads full issue details, comments, issue links, and remote links, and posts comments.
- **Atlassian Document Format (ADF)**: Parses rich-text Jira descriptions/comments and writes color-coded `panel` banners (`success`, `warning`, `error`, `info`), headings, and formatted checklists.
- **Confluence Cloud REST API v2 (with v1 fallback & CQL search)**: Reads linked Confluence guide pages in storage format and searches for migration/compliance pages when none is explicitly linked.
- **Granular OAuth 2.0 Scopes**:
  - `read:jira-work` — Read Jira issues, Epics, subtasks, links, remote links, and comments.
  - `write:jira-work` — Publish Release-Readiness Checklist comments onto Jira issues.
  - `read:page:confluence` — Fetch linked Confluence migration guide pages via REST API v2.
  - `read:confluence-content.all` — Support Confluence guide retrieval and CQL search.

### Zero Forge LLM Cost
- MigrateGuard relies on **Rovo** rather than `@forge/llm` APIs, so no Forge LLM credits or token fees apply, and standard usage remains within Forge's free monthly allowance.

---

## 5. Verified Live Links, Environments & Status

| Item | Details |
| :--- | :--- |
| **Public GitHub Repo** | <https://github.com/jatinyadav5004/migrate-guard-agent> (`main` synced at `a816fb0`) |
| **Forge App ID** | `ari:cloud:ecosystem::app/1aba6f74-652f-4370-b6c5-95fec231bae7` |
| **Developer Console (Share App)** | <https://developer.atlassian.com/console/myapps/1aba6f74-652f-4370-b6c5-95fec231bae7/manage/distribution> |
| **Judge Installation Link** | <https://developer.atlassian.com/console/install/1aba6f74-652f-4370-b6c5-95fec231bae7?signature=AYABeOc2q%2FVe2faTh%2FL5Q0uUUxcAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB3bNq%2FZ4uOSjgnBT7nraMxAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDJKpCtnOWuu49Zr1ogIBEIA7ZHuPwjLm%2BqP9V8R7fev0ilYiZLtxKIjtzskC5UCaDQN6znEbzLsxejL53qwaGI4AaziYXfXYky7E6AcAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgEsKzkrOGk6DvUKLjzDjR4YAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMxPPDUULm%2BSw9AsdxAgEQgDu5FtDbW%2BSnSLcpsIWk0B%2BACms4RgFSwPN9vtvnt7%2FbZF4kklAFpJOdB2g%2F%2BQYDZEs%2BdHxueVBhmHsz%2BAAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAYL7PqnGKuArS8iIcuS%2FuycAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAw6BcCl1557ji7xnbECARCAOzowPlf5eX9FsgJkRFYbhAmxSK87aGkKzJCrUL%2FL%2F3s0WE2Q%2FaZFM3lhCm7YlblR8dUo5lwlPq9i5rvFAgAAAAAMAAAQAAAAAAAAAAAAAAAAAEF9MLQqV1kLqOVzgOwS1rj%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADLRGAi6jz5ohlWxpMtdH0jFJBUBFO29zsaLMm8slZZQnmv6930Kyi%2B79eRIpmbqTLQzDHJJSyD%2BIbXlQOT%2FIztc%2FjQ%3D&product=confluence&product=jira> |
| **Primary Demo Site (`production`, v2)** | <https://one-atlas-n4y1w.atlassian.net> — Jira (`72ee050b-5c3a-450f-b217-fdd83cd78f6c`) & Confluence (`d0d53d1d-3c1e-407b-9720-d2df0e529348`), `Up-to-date` (active until `2027-03-17`) |
| **Secondary Dev Site (`development`, v2)** | `jatinyadav5004-1797525925349.atlassian.net` — Jira (`c6af8625-c58d-41d2-a54d-b9c8786525c9`) & Confluence (`ccafc347-5d46-4158-a241-236d621b3062`), `Up-to-date` |
| **Automated Checks** | `13/13` unit tests passing (`npm test`) and `forge lint` passing (`No issues found.`) |
| **Live Rovo Verification** | Verified in Jira Rovo Chat on `PLAT-33255` (`https://one-atlas-n4y1w.atlassian.net`) |

---

## 6. Codegeist 2026 Demo Video & Submission Checklist

### Suggested < 5-Minute Public YouTube Demo Flow
1. **0:00 – 0:30 (Problem)**: Explain the risk of unmonitored framework upgrades—Confluence guidelines ignored, hardcoded colors/accessibility regressions slipping in, and cross-service blockers missed.
2. **0:30 – 2:30 (Live Jira + Confluence + Rovo Demo)**:
   - Show a Jira migration ticket linked to a Confluence migration guide (`Angular 18 Migration Guide`).
   - Open **Rovo Chat → MigrateGuard Agent** and ask it to run `check-compliance` and `get-migration-dependencies`.
   - Highlight the **Pass / Warn / Fail** evaluation, Confluence section breakdown, and blocker/version-mismatch report.
3. **2:30 – 3:30 (Readiness Checklist & MCP)**:
   - Ask **MigrateGuard Agent** to post the Release-Readiness Checklist comment and show the color-coded Jira comment panel.
   - Briefly highlight **MigrateGuard MCP Server** (`rovo:mcp`) for Rovo Studio and external MCP clients.
4. **3:30 – 4:30 (Atlassian Stack Recap)**: Summarize Forge `nodejs22.x` (**Runs on Atlassian**), `rovo:agent`, `rovo:mcp`, `action` modules, and Jira v3 + Confluence v2 integration.

### Final Devpost Submission Steps
- [x] Open <https://developer.atlassian.com/console/myapps/1aba6f74-652f-4370-b6c5-95fec231bae7/manage/distribution> and enable **Start sharing your app** (`product=confluence&product=jira` installation link generated).
- [ ] Upload your < 5-minute demo video to YouTube as **Public**.
- [ ] Select Category **Apps for Software Teams** and Bonus Prizes **Best Agents - Rovo/Assignable agents** and **Best app with Atlassian MCP**.
- [ ] Attach your public GitHub URL (`https://github.com/jatinyadav5004/migrate-guard-agent`), judge installation link, and Public YouTube link, then submit before the deadline.
