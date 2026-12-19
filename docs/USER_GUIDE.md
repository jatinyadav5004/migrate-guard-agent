# Migrate Guard — User Guide

**Migrate Guard** is an AI assistant inside **Atlassian Rovo** for **Jira** and **Confluence** that helps software teams verify migration & release compliance, spot hidden blockers across tickets, and publish standardized Release-Readiness Checklists directly onto Jira issues.

---

## 1. Install Migrate Guard

### Before You Start (Prerequisites)
- An **Atlassian Cloud** site with **Jira** (and **Confluence** if your team stores guidelines in Confluence pages).
- **Atlassian Rovo** enabled on your site.
- **Site Admin** access to install the app once (after installation, any Jira/Confluence team member can use it with their normal permissions).

### Installation Link
1. Open the installation link below:
   - [**Install Migrate Guard (Jira & Confluence)**](https://developer.atlassian.com/console/install/1aba6f74-652f-4370-b6c5-95fec231bae7?signature=AYABeBkZzL0GTiYTVxtuf6WrAW8AAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBjMnuV%2Bo3ffkDImXMsC5q5wAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDJEn5RmKpX1R4yPpOQIBEIA7PMNoV%2FjdZYtupfnZUPSPYNEOevRDOHsccZtrMtnPBbUyDtvv%2Fjm1BaXspHRRZyI28lZlr2ZFiyW3gYIAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgE3F4Pw%2BEx1HomAC%2BlRKg37AAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMjtPbPRg4TqTMy1tuAgEQgDvlci1xd1Wb3xyTf7iaSrV%2FGm%2FSmFNuo0tby6kN5WsR6hnIGCpJJIURhK6AixWkXc%2Bv09dWUNK4NQgLVgAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAVHeaQJc5g3nKXxYmyY4RxUAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAxW1RaO0bdxMg3htYwCARCAOxSfI67TK2uvpFWvLZpt2lPZ75OiMxYX%2BEJsrQwSQ3cRQ5wIZIHy1c4znM8jGKH6oLwKWTnSzATi6PAOAgAAAAAMAAAQAAAAAAAAAAAAAAAAAKhPzp%2Bku3lThkK71ux0%2Fyb%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADLG8EG21jLeJcffmfsYyaXYRZl%2FCg1oBH%2BdmLOKSRfwB8bN2pEhje9kHcO1Rg%2BKeEh8ZCUS0PWSM39F7GHgQlZkcfQ%3D&product=confluence&product=jira)
2. Click **Get app**.
3. Choose your Atlassian Cloud site and approve installing it for **both Jira and Confluence** so Migrate Guard can read tickets, read linked Confluence guides, and post readiness comments.

---

## 2. What You Can Do With Migrate Guard

- **Audit Tickets Against Team Standards**: Checks Jira ticket descriptions, labels, custom fields, and engineering comments against your linked Confluence guidelines and returns a clear **PASS / WARN / FAIL** verdict across:
  - **UI Theme & Design Tokens** (catches hardcoded hex colors, `!important` overrides, or deprecated styling instead of design tokens).
  - **Accessibility (WCAG)** (checks for contrast, keyboard navigation, ARIA/alt attributes, or skipped accessibility checks).
  - **Breaking APIs & Legacy Packages** (flags deprecated APIs, dependency conflicts, or unverified test coverage).
  - **Confluence Guide Coverage** (shows which sections of your linked Confluence page are addressed vs. need review).
- **Find Blockers & Cross-Service Version Mismatches**: Inspects parent Epics, subtasks, upstream blockers (including assignee and priority), downstream impacted work, and version mismatches across related services (such as Angular, Node.js, React, or Design System versions), returning **READY**, **AT_RISK**, or **BLOCKED**.
- **Post Release-Readiness Checklist Comments**: Publishes a standardized checklist comment directly on the Jira ticket with a color-coded status banner (**Green = PASS**, **Amber = WARN**, **Red = FAIL**) for team sign-off.
- **Beyond Migrations**: You can also use the same workflow for **release-readiness reviews, QA sign-off gates, accessibility checks, and security/API governance checklists** backed by Confluence pages.

---

## 3. How to Use Migrate Guard (Step by Step)

1. **Link Your Guide *(Optional)***: On your Jira ticket, attach your team's Confluence guideline page (or paste its link in the ticket description or comments).
2. **Open Rovo Chat**: Open any Jira board or ticket and click **Ask Rovo** (or **Open Rovo Chat**).
3. **Select Migrate Guard Agent**: Open the agent switcher at the top of Rovo Chat and choose **MigrateGuard Agent**.
4. **Ask for an Audit**: Click a suggested starter prompt or type a question:
   - *"Check compliance and dependencies for `PLAT-104`."*
   - *"Audit this ticket against our linked Confluence migration guide."*
   - *"Are any upstream tickets or version mismatches blocking `PLAT-104`?"*
5. **Publish the Checklist**: Once you review the results, ask:
   - *"Post the Release-Readiness Checklist comment to `PLAT-104`."*
6. **Refresh & Sign Off**: As engineers fix issues or add verification notes in Jira comments, re-run the check anytime to update the verdict to **PASS**.

---

## 4. Real-World Examples

### Example 1: Catching UI & Accessibility Issues Before Release (`FAIL`)
- **Ticket (`PLAT-205`)**: *"Quick patch using `#ff00aa` and `::ng-deep` with `rxjs-compat`. Skip a11y for now due to deadline."*
- **What Migrate Guard Reports**:
  - **UI Theme & Design Tokens — `FAIL`**: Hardcoded hex color `#ff00aa` and deprecated `::ng-deep` detected; replace with design tokens.
  - **WCAG Accessibility — `FAIL`**: Explicitly skipped accessibility check (`Skip a11y`).
  - **Breaking APIs — `FAIL`**: Legacy `rxjs-compat` package detected.
- **Result**: Publishes a **red `FAIL` checklist banner** on `PLAT-205` with clear remediation items so the regressions never ship.

### Example 2: Spotting a Cross-Team Blocker & Version Mismatch (`BLOCKED`)
- **Ticket (`PLAT-104`)**: *"Upgrade Checkout UI to Angular 18"* — linked as blocked by `DS-42` (*Shared UI Kit*, still In Progress and targeting **Angular 16**).
- **What Migrate Guard Reports**:
  - **Readiness — `BLOCKED`**: 1 open upstream blocker (`DS-42`, assigned to the UI kit owner, priority High).
  - **Version Mismatch Alert**: *`DS-42` targets Angular v16 while `PLAT-104` targets Angular v18.*
- **Result**: Engineering leads immediately see who owns the blocker and why the two services cannot release together yet.

### Example 3: Missing Verification Evidence (`WARN` → `PASS`)
- **Ticket (`PLAT-300`)**: *"Update dashboard module"* — short description with no mention of design tokens, WCAG checks, or test results.
- **What Migrate Guard Reports**:
  - **Overall — `WARN`**: No explicit violations found, but verification evidence is missing across all 3 areas.
- **Follow-up**: After the engineer verifies theme tokens, WCAG 2.1 AA contrast (`4.5:1`), keyboard navigation, and passing unit tests in a Jira comment, re-running Migrate Guard returns **`PASS`** and posts a **green `PASS` Release-Readiness Checklist** on the ticket.
