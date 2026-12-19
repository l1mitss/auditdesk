# AuditDesk

A security review workspace that keeps project data on the device. Built with JavaScript, CSS, SVG and a service worker. No account, backend or analytics.

**[Open AuditDesk](https://l1mitss.github.io/auditdesk/index.html)** · [Mobile preview](mobile.jpg) · [Overview](overview.jpg) · [Mobile report](report-mobile.jpg)

[![AuditDesk overview in light and dark mode](preview.jpg)](https://l1mitss.github.io/auditdesk/index.html)

Use the moon or sun in the sidebar or phone header to switch themes. The theme stays on this device. Refreshing keeps the active page and board or list view.

## First review

1. Open the fictional Atlas project or go to Overview and select **New project** for a clean checklist.
2. Choose one of 11 categories or add your own checks. Record the status, severity, review result and private notes separately.
3. Select **Report** to export text or print to PDF. Reports omit private notes. Anything written in the result field goes into the report.
4. Open **Local data** to back up or import projects. Import adds copies.

## Offline use

On Android, open the site in Chrome and choose **Install app** or **Add to Home screen**. On iPhone, use Safari’s Share menu. Wait for **Offline access ready** under Local data before disconnecting. Browser installation is optional.

Only static assets are fetched. The hosting provider receives normal page requests. A service worker caches the interface and localStorage holds project records. There is no account recovery or cross-device sync. Changing browsers, clearing site data or losing the device can lose work. Backups contain unencrypted notes. Keep them safe and avoid storing secrets. Browser storage is shared with other scripts on the same origin. For sensitive reviews use a dedicated trusted origin.

The 33 starter checks are documentation prompts for manual review. The app never connects to a reviewed system.

## Run locally

From the repository directory, run `python3 -m http.server 8791 --bind 127.0.0.1` and open [localhost](http://127.0.0.1:8791/). No build step is required. Update the cache version in sw.js when changing cached assets.

## Browser checks

With the local server running, install the test dependency using `npm install --no-save playwright`, run `npx playwright install chromium` and then `node test.cjs`. Tests use isolated browser contexts at five widths and disable networking after installation. They exercise project editing, finding updates, search, local persistence, backup import and report redaction.

DM Sans and Lucide notices are in [LICENSES.txt](LICENSES.txt).

## Checklist edition

New projects follow the original 11 categories and 33 task titles. Open a task for its review objective, expected result, evidence and remediation. Search includes the guide text. Older projects keep their original questions, results and notes. Start a new project to use the updated template.

The guides are written for defensive review and work offline. Reference material includes [OWASP ASVS 5.0.0](https://asvs.owasp.org/), [OWASP API Security Top 10 2023](https://owasp.org/API-Security/editions/2023/en/0x11-t10/), [NIST SP 800-63B-4](https://pages.nist.gov/800-63-4/sp800-63b.html) and [ICANN RDAP guidance](https://www.icann.org/en/contracted-parties/registry-operators/resources/registration-data-access-protocol). This is a selected checklist, not a certification of compliance.

## Task board

Switch between Board and List. Drag a card between columns on desktop or open it and change Status on any screen. The Reviewed column includes passed, skipped and false-positive checks. Subtask progress stays separate from the review outcome.

Open a card to edit its priority, due date and assignee, add subtasks and comments, or attach small files (512 KB each, subject to browser storage). Select Save check to keep changes. Assignments are labels on this device. No invitation is sent. Backups include attachments and comments in plain form, while reports leave them out.

## Notes and reports

Notes brings together the project notebook and private notes from individual checks. Select a task note to edit its check. The report groups findings first and lets you focus on them. Both the text export and print view include every check, regardless of the selected tab. Only the review result is included from the task’s free-text fields.
