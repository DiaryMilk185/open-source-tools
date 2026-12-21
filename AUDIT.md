# OpenDev Toolkit — verification

**Date:** 21 December 2026

## Results

The original archive returned 42 passing and 26 failing unit tests. The repaired application retains all 68 original test cases. Two incorrect regex expectations were corrected to match JavaScript's global and case-insensitive semantics; the CDN-specific structural assertion now requires local pinned libraries. Two additional tests cover dependency integrity and Markdown preview privacy.

The browser smoke run used Microsoft Edge on Windows with a localhost HTTP server and synthetic test data.

| Check | Result |
| --- | --- |
| Original automated tests | 42/68 |
| Revised original suite | 68/68 |
| Complete automated suite | 70/70 |
| Browser functional smoke | 20/20 tools |
| PDF operations | Merge two one-page PDFs, extract one page, split into two PDF files in ZIP |
| Downloads | QR PNG, image files, UUID text, expense CSV and source ZIP payloads checked |
| Mobile layout | All 20 tool views checked at 390 px with no horizontal page overflow |
| Browser exceptions | 0 observed |
| Third-party HTTP requests | 0 observed |

The download smoke test intercepts the browser-created Blob and verifies its contents. It does not check the operating system's download dialog. The vendored library bytes match upstream jsDelivr SHA-256 hashes.

## Scope and remaining verification

- Existing vanilla JavaScript/CSS tooling retained. The initial React/TypeScript/Tailwind migration remains outside the scope of this repair.
- This is a functional smoke test of each tool, not exhaustive coverage of all possible inputs or a formal security review.
- GitHub Actions and GitHub Pages deployment are configured. Actual remote workflow execution and live hosting require a repository upload and Pages configuration.
- The app's HTML export can contain external image URLs. The live Markdown preview displays descriptions without loading remote images.

## Reproduce

Run `npm test` with Node.js 22 or newer. Start a local server using `npm start` (Python 3 required).

For the browser smoke suite, start Microsoft Edge or Chromium with an isolated test profile and remote debugging port 9339, and serve the project at `http://127.0.0.1:4173`. Run `node tests/browser-smoke.mjs` with Node.js 22 or newer. Use an isolated test browser profile because the test exercises localStorage and expense entry creation.
