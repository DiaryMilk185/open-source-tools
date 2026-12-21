# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Pinned local QR, PDF and ZIP browser libraries with upstream license notices and SHA-256 hashes.

### Fixed

- Scientific calculator, text statistics, case conversion, JSON error handling and Markdown rendering.
- Secure random password generation, regex worker timeout, mobile layout and stale image processing.
- Source archive generation and deployment workflow.

### Roadmap

Tracked work that is **not** implemented yet, so expectations stay honest:

- **React + TypeScript migration.** The shipped build is framework-free ES2020 in a single file;
  a component-based `src/` tree with a Vite build is the intended next major step. Each
  `defineTool` registration already maps 1:1 to a component.
- **Service worker for true offline use** (currently only the already-cached assets are available
  offline).
- **WebP/AVIF image batch processing** and drag-and-drop multi-file queues for images.
- **PDF page thumbnails** (requires pdf.js, which is a significantly larger dependency).
- **i18n** for the interface chrome.
- **Import/export of expense data as JSON**, with optional encryption.

## [1.0.0] — 2026-02-14

### Added

- Twenty fully client-side tools: scientific calculator, unit converter, JSON formatter/validator,
  Base64 codec, URL codec, word/character counter, case converter, Markdown editor with live
  preview, regex tester, secure password generator, SHA-256 (and SHA-1/384/512) hash generator,
  UUID generator (v4/v7), QR code generator with PNG/SVG export, image compressor/resizer, image
  format converter, PDF merger & splitter, colour picker with WCAG contrast audit, Unix timestamp
  converter, Pomodoro timer and expense tracker.
- Premium dashboard shell: collapsible numbered sidebar, favourites, recently-used list, global
  ⌘K/Ctrl+K command palette with fuzzy search and keyboard navigation, dark/light themes persisted
  in `localStorage`, hash-based routing safe for GitHub Pages sub-paths, toast notifications.
- Design system built on CSS custom properties (warm paper / anodized graphite themes, Archivo +
  JetBrains Mono + Instrument Serif typography, hairline grid layout).
- Unit test suite (`tests/core.test.mjs`) using the Node built-in test runner, extracting and
  exercising the shipped CORE LOGIC block — zero npm dependencies.
- GitHub Actions workflows: `ci.yml` (tests on push/PR) and `pages.yml` (GitHub Pages deployment).
- Documentation: README, CONTRIBUTING, CODE_OF_CONDUCT, SECURITY, CHANGELOG, MIT LICENSE.
- "Download source" panel that packages the repository into a `.zip` entirely client-side.

### Security

- All user content is processed in-browser; no telemetry, cookies or analytics.
- Passwords are generated with `crypto.getRandomValues` and rejection sampling.
- Dynamic content is HTML-escaped before insertion; links use `rel="noopener noreferrer"`.
- Regex evaluation is iteration-capped to prevent pathological lock-ups.

### Known limitations

- Raster images only (SVG rejected), AVIF only where the browser supports canvas encoding.
- Password-protected or corrupted PDFs are rejected; PDF splitting capped at 60 pages per run.
- Web Crypto requires a secure context (https/localhost).
