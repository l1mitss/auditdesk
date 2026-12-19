# AuditDesk

A security review workspace that keeps project data on the device. Built with JavaScript, CSS, SVG and a service worker. No account, backend or analytics.

**[Open AuditDesk](https://l1mitss.github.io/auditdesk/index.html)** · [Mobile preview](mobile.jpg)

[![AuditDesk dashboard showing fictional review data](preview.jpg)](https://l1mitss.github.io/auditdesk/index.html)

## First review

1. Open the fictional Atlas project or select **New project** for a clean checklist.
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
