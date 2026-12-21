# Security Policy

## Reporting a vulnerability

Please **do not** open a public issue for security vulnerabilities.

Use [GitHub private vulnerability reporting](https://github.com/DiaryMilk185/open-source-tools/security/advisories/new)
if enabled, or contact the repository owner privately with:

- A description of the issue and its impact
- Steps to reproduce, or a proof of concept
- Affected browser(s) and version
- Any suggested fix, if you have one

The maintainer will review reports as availability permits.

## Supported versions

| Version | Supported |
|---------|-----------|
| 1.0.x (main branch) | ✅ |
| < 1.0 | ❌ pre-release |

## Threat model

OpenDev Toolkit is deliberately a **static, client-only** application. There is no server, no database
and no account system, which removes entire classes of attack — but it does not make the app immune to
problems.

### In scope

- Any mechanism by which **user content leaves the browser** without explicit user action (for example
  a tool accidentally posting text, files or passwords to a remote endpoint).
- Cross-site scripting reachable from user-supplied input, especially the Markdown preview, JSON
  viewer, regex highlighter and QR content, all of which render or reflect strings.
- Unsafe use of `innerHTML` with unescaped input.
- Compromised third-party scripts (mitigated by pinned, locally served distributions with documented
  SHA-256 hashes).
- Sensitive data leaking into `localStorage` (passwords are never written to storage by design).
- Denial-of-service via pathological input (very large files, pathological regex, deep JSON).

### Out of scope

- Attacks requiring physical access to an unlocked device, or a compromised operating system.
- Browser vulnerabilities, Web Crypto weaknesses, or issues in third-party libraries themselves
  (report those upstream).
- Social engineering of contributors.
- Findings that require a malicious local browser extension.

### Mitigations already in place

| Risk | Mitigation |
|------|------------|
| Regex denial of service | Dedicated worker, bounded input, zero-length-match guard and 800 ms execution timeout |
| XSS from Markdown / JSON / regex output | All dynamic strings pass through `esc()` before `innerHTML`; links get `rel="noopener noreferrer"` |
| Pathological image/PDF sizes | Raster input is capped at 40 MB and processing at 40 megapixels; splitting into individual PDF files is capped at 60 pages |
| Password predictability | `crypto.getRandomValues` with rejection sampling (no modulo bias); no `Math.random()` in password paths |
| Data at rest | Preferences, Markdown drafts and expense entries can contain personal data in localStorage; clear them via browser site-data controls |
| Transport | The app must be served over HTTPS; Web Crypto features refuse to run outside a secure context |

## Deployment security

- GitHub Pages serves the repository over HTTPS with HSTS.
- CI runs the test suite on every push and pull request; deployment is a separate workflow that
  requires a green build.
- There are no secrets, tokens or API keys in this repository.
