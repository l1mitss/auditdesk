"use strict";
const groups = [
  [
    "Information Gathering",
    "WHOIS Lookup",
    "DNS Enumeration",
    "Subdomain Discovery",
    "Directory Enumeration",
    "Technology Fingerprinting",
    "Robots.txt Inspection",
    "Sitemap Review",
    "HTTP Headers Analysis",
  ],
  [
    "Authentication Testing",
    "Login Form Analysis",
    "Default Credentials",
    "Password Policy Testing",
    "Account Lockout Testing",
    "MFA Testing",
    "Session Timeout Testing",
  ],
  [
    "SQL Injection Testing",
    "Test GET Parameters for SQL Injection",
    "Test POST Parameters for SQL Injection",
    "Test Authentication Pages for SQL Injection",
  ],
  [
    "Cross-Site Scripting (XSS)",
    "Reflected XSS Testing",
    "Stored XSS Testing",
    "DOM-Based XSS Testing",
  ],
  ["Command Injection", "Command Injection Testing"],
  ["File Upload Testing", "Extension Bypass Testing"],
  ["Access Control Testing", "IDOR Testing", "Role/Privilege Escalation"],
  [
    "Session Management",
    "Cookie Security Analysis",
    "Session Fixation Testing",
    "Logout Functionality Testing",
  ],
  [
    "Security Misconfiguration",
    "Default Pages Detection",
    "Missing Security Headers",
  ],
  [
    "Sensitive Data Exposure",
    "HTTPS/TLS Configuration",
    "API Key & Credential Exposure",
  ],
  ["API Testing", "API Documentation Discovery", "API Authentication Testing"],
];
const guidance = [
  [
    "Confirm who controls renewal and transfer of each registered domain.",
    "Registrar records identify a current owner, renewal date and recovery contact. Use RDAP records for generic top-level domains where WHOIS has been retired.",
    "Record the renewal ticket and owner role. Correct stale contacts and enable registrar protection.",
    "ICANN RDAP",
  ],
  [
    "Account for the records in the managed DNS zone.",
    "Each record in the approved zone export belongs to an active service. Changes require a named approver.",
    "Reference the zone revision and change log. Retire stale records through change control.",
  ],
  [
    "Give every subdomain a service owner.",
    "The internal asset register maps each hostname to an environment, responsible team and retirement date.",
    "Link the inventory review. Include DNS cleanup in the service retirement checklist.",
  ],
  [
    "Keep private files outside the published directory tree.",
    "The release manifest contains only intended public assets. Directory browsing is disabled unless explicitly approved.",
    "Record the build manifest revision. Exclude backups and internal documents from packaging.",
  ],
  [
    "Track software versions without disclosing unnecessary build details.",
    "The release has a current software bill of materials and a support owner for each runtime. Public banners omit internal build identifiers.",
    "Record the release and patch ticket. Upgrade unsupported components before changing cosmetic banners.",
  ],
  [
    "Separate crawler preferences from access permissions.",
    "The approved robots.txt contains no sensitive locations or secrets. Server policies independently restrict private content.",
    "Cite the published file revision and access policy. Remove sensitive comments and enforce authorization.",
  ],
  [
    "Keep the public sitemap limited to published content.",
    "The sitemap generator includes only canonical, public URLs and excludes drafts, account links and identifiers.",
    "Save the publishing rule and build result. Filter entries by publication status and visibility.",
  ],
  [
    "Review what response metadata reveals.",
    "Approved response samples omit internal hostnames, stack details and personal data. Private responses have an appropriate cache policy.",
    "Record a redacted header summary. Remove debug headers at the service or gateway.",
  ],
  [
    "Protect credentials during sign-in.",
    "The form submits over HTTPS. Logs and analytics exclude credentials. Failure messages do not reveal whether an account exists.",
    "Cite the form configuration and logging rules. Use one generic failure response and support password managers.",
  ],
  [
    "Eliminate shared factory credentials.",
    "Provisioning disables unused built-in accounts and uses unique initial credentials or verified enrollment.",
    "Record the provisioning policy, never passwords. Revoke shared access and rotate inherited credentials.",
  ],
  [
    "Apply the password policy across enrollment, change and recovery.",
    "Require at least 15 characters for a single-factor password, or at least 8 when always paired with another factor. Allow at least 64. Block common and compromised choices.",
    "Record the policy version. Remove arbitrary composition rules and routine expiry. Require a change when compromise is suspected.",
    "NIST SP 800-63B-4 §3.1.1",
  ],
  [
    "Limit repeated failures while preserving account recovery.",
    "Sign-in and recovery policies specify rate limits, temporary delays and a safe way to regain access.",
    "Cite the identity provider policy and alert owner. Replace indefinite lockouts with bounded delays and verified recovery.",
    "NIST SP 800-63B-4 §3.2.2",
  ],
  [
    "Cover enrollment, sign-in and factor replacement.",
    "Privileged users have phishing-resistant authentication such as WebAuthn. Factor changes require verification and trigger a notification.",
    "Record coverage by role and approved exceptions. Strengthen recovery and revoke retired authenticators.",
    "NIST SP 800-63B-4",
  ],
  [
    "Bound the lifetime of signed-in sessions.",
    "The server enforces both inactivity and overall lifetime limits appropriate to the assurance level. Sensitive actions require recent authentication.",
    "Record the two limits and server policy. Align application and identity provider reauthentication rules.",
    "NIST SP 800-63B-4 §5",
  ],
  [
    "Keep URL parameters separate from SQL syntax.",
    "The query layer binds filter values as parameters. Sort fields and directions map to a fixed list of supported options.",
    "Cite a reviewed query builder and unit test. Replace string interpolation with bound values and approved identifiers.",
  ],
  [
    "Protect writes from form and JSON data.",
    "Insert and update statements bind every value, including those in batch operations. Only declared fields are accepted.",
    "Reference the repository method and schema. Use typed request models and parameterized writes.",
  ],
  [
    "Keep identity lookups independent of SQL construction.",
    "Login and recovery use bound account identifiers. Password verification uses the identity provider or a maintained password verification library.",
    "Cite the authentication module revision. Centralize account lookups and keep database diagnostics out of responses.",
  ],
  [
    "Render request text safely in immediate responses.",
    "Search terms and validation messages use escaping appropriate to their output context. Templates keep automatic escaping enabled.",
    "Cite the template and rendering test. Use text components and restrict link schemes.",
  ],
  [
    "Keep saved content safe in every view.",
    "Comments, previews and staff consoles render plain text by default. Allowed rich text passes through a maintained sanitizer.",
    "Record the sanitizer policy and covered views. Apply the same policy to older records and previews.",
  ],
  [
    "Keep browser data out of executable contexts.",
    "Client components use textContent or framework text binding for plain text. HTML rendering is confined to reviewed components.",
    "Cite component tests. Replace unnecessary HTML insertion and consider Trusted Types where supported.",
  ],
  [
    "Keep external input separate from operating system commands.",
    "Prefer library functions. Required processes use a fixed executable, validated arguments and a least-privileged identity without shell interpretation.",
    "Record the process wrapper and permission policy. Remove shell string construction.",
  ],
  [
    "Validate the file itself and control how it is served.",
    "An allowlist covers file extensions, content validation and size limits. Storage uses generated names outside executable paths.",
    "Record the upload policy and storage permissions. Reject inconsistent types and authorize downloads independently.",
  ],
  [
    "Tie each object operation to the requester’s permissions.",
    "Read, edit, delete and export policies enforce tenant membership and object permissions on the server.",
    "Record the access matrix and authorization test results. Scope data access to the current principal.",
  ],
  [
    "Enforce permissions for privileged operations.",
    "The server checks the required action and role on each privileged route. Unassigned permissions default to denial.",
    "Cite the role matrix and approval record. Centralize enforcement and revoke stale assignments.",
  ],
  [
    "Limit where session cookies travel.",
    "Session cookies use Secure, HttpOnly, explicit SameSite behavior and narrow scope. Cross-site exceptions have documented CSRF protection.",
    "Record flags without values. Prefer host-only cookies and review exceptions for federated sign-in.",
  ],
  [
    "Rotate session identifiers after trust changes.",
    "Sign-in and privilege changes issue fresh identifiers. The server retires the previous session identifier.",
    "Reference the session lifecycle test. Enable rotation in the authentication middleware.",
  ],
  [
    "End access when a user signs out.",
    "Logout invalidates server sessions, clears local session state and revokes applicable refresh tokens. Global logout has a documented scope.",
    "Cite revocation tests. Coordinate application and identity provider logout and bound token lifetimes.",
  ],
  [
    "Ship only production routes and assets.",
    "The release manifest excludes sample pages, setup screens and debug consoles. Error pages provide a support reference without internal details.",
    "Record the release approval. Remove development assets from the production build.",
  ],
  [
    "Apply browser protections consistently.",
    "The response policy defines CSP including frame-ancestors, nosniff and a referrer policy. HSTS follows HTTPS readiness. Error pages are covered.",
    "Cite the gateway policy. Resolve report-only CSP violations before enforcement and document route exceptions.",
  ],
  [
    "Protect connections and certificate renewal.",
    "The TLS baseline prefers TLS 1.3 and retains TLS 1.2 only as needed. Certificate validation, hostname coverage and renewal alerts have owners.",
    "Record the approved TLS profile and expiry monitor. Retire legacy protocols and automate renewal.",
  ],
  [
    "Keep secrets out of distributed artifacts.",
    "Build rules exclude private keys from browser bundles, logs and example files. Server credentials have limited permissions and rotation owners.",
    "Record only the incident or secret reference. Revoke exposed credentials, replace them and remove retained copies.",
  ],
  [
    "Maintain an accurate API inventory.",
    "Every deployed version has an owner, environment, audience and retirement plan. Documentation visibility matches the intended audience.",
    "Reference the API catalog and release revision. Reconcile obsolete versions and restrict internal documentation.",
    "OWASP API9:2023",
  ],
  [
    "Validate the caller at every protected API boundary.",
    "The service verifies token authenticity, issuer, audience and expiry with a maintained library. Authorization separately enforces action and resource scope.",
    "Reference middleware tests without storing tokens. Apply a shared authentication policy and document public exceptions.",
    "OWASP API2:2023",
  ],
];
if (groups.reduce((n, g) => n + g.length - 1, 0) !== guidance.length)
  throw Error("Checklist content mismatch");
