# OpenDev Toolkit

**20 privacy-first utilities that run entirely in your browser.** No uploads, no accounts, no telemetry, no build step.

[![CI](https://img.shields.io/badge/CI-GitHub%20Actions-1f6feb)](.github/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Tools](https://img.shields.io/badge/tools-20-D8451F)](index.html)

OpenDev Toolkit is a single-file web application for developers, students and everyday users who need
common utilities but do not want their data leaving the machine. Everything — passwords, images, PDFs,
text, hashes — is processed with in-browser APIs.

---

## Contents

- [Tools](#tools)
- [Quick start](#quick-start)
- [Project structure](#project-structure)
- [Architecture notes](#architecture-notes)
- [Privacy model](#privacy-model)
- [Testing](#testing)
- [Deployment (GitHub Pages)](#deployment-github-pages)
- [Browser support](#browser-support)
- [Known limitations](#known-limitations)
- [Contributing](#contributing)
- [Licence](#licence)

---

## Tools

| № | Tool | What it does |
|---|------|--------------|
| 01 | Scientific calculator | Shunting-yard expression engine: trig (deg/rad), logs, roots, exponents, factorials, constants, history |
| 02 | Unit converter | 11 dimensions / 60+ units including temperature and binary vs decimal data units |
| 03 | JSON formatter & validator | Pretty-print (2/4/tab), minify, recursive key sort, error line/column, document statistics |
| 04 | Base64 encoder & decoder | UTF-8 safe, URL-safe alphabet option, invalid-input reporting |
| 05 | URL encoder & decoder | Component vs full-URI percent-encoding plus a query-string parser |
| 06 | Word & character counter | Words, chars, lines, paragraphs, sentences, unique tokens, reading/speaking time, top keywords |
| 07 | Text case converter | 12 conversions: upper, lower, title, sentence, camel, Pascal, snake, kebab, CONSTANT, alternating, inverse, whitespace cleanup |
| 08 | Markdown editor | Live preview: headings, lists, tables, blockquotes, fenced code, images, links; persists locally |
| 09 | Regex tester | Flags, capture groups, indices, match highlighting, replacement preview, execution time, pattern library |
| 10 | Secure password generator | `crypto.getRandomValues` with rejection sampling, entropy in bits, ambiguity filter, uniqueness mode |
| 11 | SHA-256 hash generator | Text or file digests via Web Crypto: SHA-1/256/384/512 with timing |
| 12 | UUID generator | RFC 4122 v4 and RFC 9562 v7 batches, uppercase/hyphen options, text export |
| 13 | QR code generator | PNG/SVG download, four error-correction levels, custom colours, capacity meter |
| 14 | Image compressor & resizer | Re-encode at chosen quality and max width with a before/after size comparison |
| 15 | Image format converter | PNG ⇄ JPEG ⇄ WebP (AVIF when the browser supports it) |
| 16 | PDF merger & splitter | Ordered merge, page-range extraction, split-to-zip — powered by pdf-lib |
| 17 | Colour picker & converter | Hex/RGB/HSL, shade ramp, WCAG contrast audit with AA/AAA badges |
| 18 | Unix timestamp converter | Live epoch clock, timestamp ⇄ date in s/ms/µs, relative time |
| 19 | Pomodoro timer | Focus/short/long cycles, precision ring, chime, persistent settings |
| 20 | Expense tracker | Income/spending ledger, category chart, filters, CSV export, localStorage persistence |

Plus: collapsible numbered sidebar, favourites and recents, **⌘K / Ctrl+K command palette** with fuzzy
search and keyboard navigation, dark/light themes, hash routing, toast notifications, and responsive
layouts for desktop, tablet and phone.

---

## Quick start

No install, no build, no bundler.

```bash
git clone https://github.com/DiaryMilk185/open-source-tools.git
cd open-source-tools

# Python 3 static server, no internet connection required:
python -m http.server 4173 --bind 127.0.0.1
```

Then open the printed URL. Opening `index.html` directly from disk (`file://`) also works for most
tools, but Web Crypto hashing and clipboard access require a secure context — use a local server.

### Requirements

| Purpose | Requirement |
|---------|-------------|
| Run the app | Any modern browser (Chrome/Edge 90+, Firefox 90+, Safari 15.4+) |
| Run the tests | Node.js 22+ (built-in test runner, zero dependencies) |
| Deploy | A GitHub repository with Pages enabled on `github-pages` |

---

## Project structure

```
opendev-toolkit/
├── index.html                     # the entire application (markup, design system, tools, shell)
├── README.md                      # this file
├── CONTRIBUTING.md                # how to propose changes
├── CODE_OF_CONDUCT.md             # Contributor Covenant 2.1
├── SECURITY.md                    # vulnerability reporting and threat model
├── CHANGELOG.md                   # Keep a Changelog format
├── LICENSE                        # MIT
├── package.json                   # scripts only — no runtime dependencies
├── .gitignore
├── tests/
│   └── core.test.mjs              # unit tests for the pure logic inside index.html
└── .github/workflows/
    ├── ci.yml                     # runs the test suite on push / PR
    └── pages.yml                  # deploys the repository to GitHub Pages
```

---

## Architecture notes

The application is organised as four clearly separated sections inside `index.html`:

1. **UTIL** — DOM helpers (`el`, `$`), the icon set, `localStorage` wrapper, toasts, clipboard and
   download helpers, lazy script loader.
2. **CORE LOGIC** — a block delimited by `// @begin-core-logic` and `// @end-core-logic` containing
   **pure, DOM-free functions**: the expression evaluator, password generator, text statistics, case
   conversions, unit tables, colour maths, JSON inspection, Base64/URL codecs, timestamps, UUIDs,
   hashing, regex runners and the Markdown renderer. This block is extracted and unit-tested directly
   by `tests/core.test.mjs`.
3. **TOOLS** — one `defineTool({...})` registration per tool (`id`, `group`, `icon`, `name`, `desc`,
   `keywords`, `render(body)`). Adding a tool means adding one registration; numbering, sidebar,
   search and routing pick it up automatically.
4. **SHELL** — theme, favourites/recents, sidebar rendering, hash router, home index, About page,
   command palette, keyboard shortcuts and boot.

The existing application uses vanilla JavaScript and CSS in `index.html`. The core logic tests
execute the shipped source directly. The three pinned browser libraries and their license notices
are in [vendor/](vendor/README.md).

---

## Privacy model

| Data | Where it goes |
|------|---------------|
| Files you drop (images, PDFs) | Decoded in this tab via `FileReader`/`Image`/canvas. Never uploaded. |
| Text you type | Processed in memory. Never sent anywhere. |
| Passwords / UUIDs | Generated from `crypto.getRandomValues`. Never stored or transmitted. |
| Hashes | Computed with `crypto.subtle.digest` locally. |
| Preferences, favourites, expenses, drafts | `localStorage` on your device (`odt.*` keys). |
| Network requests made by the page | Static files from the app's own origin. Markdown's live preview displays image descriptions and makes no image requests. Exported HTML can contain image URLs. |

There are no analytics scripts, no cookies, no beacons, no service workers and no backend.

---

## Testing

```bash
npm test
```

`tests/core.test.mjs` reads `index.html`, extracts the delimited CORE LOGIC block, evaluates it in a
sandbox and asserts real behaviour: expression parsing and evaluation, password entropy and character
classes, text statistics, every case conversion, unit and temperature maths, colour/contrast maths,
JSON error positions, UTF-8 Base64 round-trips, URL encoding, timestamp formatting, UUID shape,
the published SHA-256 test vector for `"abc"`, regex matching/replacement, Markdown rendering and
HTML escaping. It also asserts structural invariants of the app: all 20 tools are registered, no
external data endpoints are referenced, and the documentation files exist.

---

## Deployment (GitHub Pages)

1. Push this repository to GitHub.
2. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
3. Push to `main` (or run the *Deploy to GitHub Pages* workflow manually).

`pages.yml` uploads the repository as a static artifact and deploys it with the official
`actions/deploy-pages` action. Because routing is hash-based (`#/t/json`), no server-side rewrites
are needed, so the project works from a repository sub-path as well as from a custom domain.

---

## Browser support

| Feature | Minimum |
|---------|---------|
| CSS `color-mix()`, `clamp()` | Chrome 111, Firefox 113, Safari 16.2 |
| `crypto.randomUUID` | Chrome 92, Firefox 95, Safari 15.4 (a random fallback is implemented) |
| `crypto.subtle` | Any browser in a secure context |
| Canvas `toBlob` formats | PNG/JPEG/WebP everywhere; AVIF only where supported (feature-detected) |

On older browsers the layout degrades gracefully (the shell, text tools and calculators still work).

---

## Known limitations

Documented honestly rather than hidden:

- **Single-file build.** Not a compiled React/TypeScript bundle — see [Architecture notes](#architecture-notes).
- **Raster images only.** SVG cannot be rasterised without an external engine and is rejected.
- **AVIF encoding** is offered only when `canvas.toBlob('image/avif')` actually produces AVIF.
- **PDF limits.** Password-protected/corrupted files are rejected by pdf-lib; embedded JavaScript and
  form calculations are not executed; splitting more than 60 pages at once is blocked to keep the tab
  responsive.
- **Secure context required** for SHA-256 (`file://` included) and for the async clipboard API — a
  `document.execCommand` fallback is used for copying.
- **Offline use.** The shell and all text/data tools work offline; QR, PDF and zip features need their
  lazily loaded libraries and will report a clear error if they cannot be fetched.
- **Pomodoro chime** requires one prior user interaction (browser autoplay policy).

---

## Contributing

Read [`CONTRIBUTING.md`](CONTRIBUTING.md) and [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) first.
The short version: fork, branch, run `npm test`, open a pull request with a clear description and a
test for anything inside the CORE LOGIC block.

---

## Licence

[MIT](LICENSE) © 2026 OpenDev Toolkit contributors. Free for commercial use with attribution.
