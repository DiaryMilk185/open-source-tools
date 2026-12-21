# Contributing to Dhivi Toolkit

Thanks for helping make a genuinely private utility suite better. This document explains how to get
from a clone to a merged pull request.

## Code of conduct

By participating you agree to uphold our [Code of Conduct](CODE_OF_CONDUCT.md).

## Ground rules

1. **Privacy is a feature.** No tool may send user content to a network endpoint. PRs that add an
   external API call for user data will be rejected.
2. **No fake data.** No invented statistics, testimonials, download counters or placeholder handlers.
   If something does not work, document it in *Known limitations* instead.
3. **Client-side only.** No backend, no paid API, no API keys, no accounts.
4. **Accessibility matters.** Every interactive control needs a visible focus state, an accessible
   name and keyboard operability.

## Getting started

```bash
git clone https://github.com/DiaryMilk185/open-source-tools.git
cd open-source-tools
npx serve .          # open http://localhost:4173
npm test             # must pass before you start
```

There is nothing to install: `package.json` has no dependencies.

## Project layout

Everything lives in `index.html`, in four sections:

| Section | Marker / marker comment | Contains |
|---------|------------------------|----------|
| UTIL | `/* ------ UTIL ------ */` | DOM helpers, icons, storage, toasts, downloads |
| CORE LOGIC | `// @begin-core-logic` … `// @end-core-logic` | pure, DOM-free, unit-tested functions |
| TOOLS | `/* ------ TOOLS ------ */` | one `defineTool({...})` per tool |
| SHELL | `/* ------ SHELL ------ */` | router, sidebar, palette, theme, boot |

### Adding a tool

1. Add pure logic to the **CORE LOGIC** block (so it is testable).
2. Register the tool in the **TOOLS** block:

```js
defineTool({
  id: 'mytool',                 // unique, lowercase, used in the URL #/t/mytool
  group: 'Text & Data',         // must exist in GROUP_ORDER, or add it there
  icon: 'count',                // key from the IC icon map
  name: 'My tool',
  desc: 'One sentence describing what it actually does.',
  keywords: 'space separated search terms',
  render(body) {
    // build UI with el()/UI helpers and append to `body`
    // return nothing; push clean-up with onDestroy(() => ...)
  }
});
```

Numbering, sidebar grouping, search and the home index are derived automatically.

## Branching and commits

- Branch from `main`: `feat/regex-presets`, `fix/pdf-range-parser`, `docs/readme-typo`.
- Conventional-ish commits: `feat:`, `fix:`, `docs:`, `test:`, `chore:`, `refactor:`.
- Keep pull requests focused — one concern per PR.

## Tests

Anything inside the CORE LOGIC block needs a test in `tests/core.test.mjs`:

```bash
npm test
npm run test:watch       # re-run on change
```

The suite extracts the CORE LOGIC block from `index.html` and evaluates it, so tests always run
against the exact code that ships.

## Style

- Vanilla ES2020, `"use strict"`, no transpiler.
- Design tokens live in `:root` / `html.dark` — use `var(--…)`, never hard-coded colours.
- Prefer the shared `UI` helpers (`UI.panel`, `UI.row`, `UI.btn`, `UI.seg`, …) so every tool looks
  and behaves the same.
- Keep functions small and side-effect free where possible.
- Comments explain *why*, not *what*.

## Pull request checklist

- [ ] `npm test` passes locally
- [ ] New behaviour is covered by a test (or explicitly justified)
- [ ] Works at 375 px, 768 px and 1440 px widths
- [ ] Keyboard-only operation works (Tab / Enter / Esc / ⌘K)
- [ ] Light **and** dark themes checked
- [ ] No new network requests carrying user content
- [ ] `CHANGELOG.md` updated under *Unreleased*
- [ ] Limitations documented if anything is incomplete

## Reporting bugs

Open an issue with:

- Browser and version, OS
- Steps to reproduce
- Expected vs actual behaviour
- Console output, if any

For security issues, follow [SECURITY.md](SECURITY.md) instead — please do not open a public issue.

## Release process

Maintainers bump `package.json` version, move *Unleased* entries in `CHANGELOG.md` into a dated
version section, tag `vX.Y.Z`, and the Pages workflow deploys the result automatically.
