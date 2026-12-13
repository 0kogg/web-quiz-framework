# web-quiz-framework

Write quizzes in JSON or Markdown and build a static site with browser-based grading.

[Live demo](https://0kogg.github.io/web-quiz-framework/) · [French](https://0kogg.github.io/web-quiz-framework/fr/) · [Arabic](https://0kogg.github.io/web-quiz-framework/ar/) · [npm](https://www.npmjs.com/package/web-quiz-framework)

## Quick start

Requires Node.js 20 or later.

```bash
npx web-quiz-framework init my-quiz-site
cd my-quiz-site
npx web-quiz-framework dev
```

Edit the files in `quizzes/`. Run `npx web-quiz-framework validate quizzes/` to check them, then `npx web-quiz-framework build` to generate `dist/` for static hosting.

Install globally with `npm install -g web-quiz-framework` to use the shorter `wqf` command. From a repository checkout with dependencies installed, `npm run preview:examples` serves the demo on [port 3000](http://localhost:3000/).

## Features

- Nine question types with immediate or deferred feedback, question pools, and optional timers.
- Markdown, code highlighting, math, and media compiled at build time.
- Searchable quiz catalog, saved progress, answer review, and spaced-repetition flashcards.
- Light and dark themes, localized and right-to-left layouts, and optional offline support.
- CSV and Anki import, CSV/QTI/SCORM export, and printable handouts.

The code and docs were AI-generated and tested by the maintainer. Static quizzes are for practice and self-study. Learners can inspect answer keys in the browser, and shared results are unverified.

## CLI

| Command | Purpose |
| --- | --- |
| `wqf init [dir]` | Scaffold a quiz project. |
| `wqf dev` | Preview with live reload on port 4173. |
| `wqf validate <path...>` | Check quiz files and report errors. |
| `wqf build` | Generate the static site in `dist/`. |
| `wqf convert <input> --to json\|md` | Convert between quiz formats. |
| `wqf import <file>` | Import CSV or Anki text. |
| `wqf export <quiz> --format csv\|qti\|scorm` | Export a quiz. |

## Documentation

- [Authoring and configuration](./docs/GUIDE.md) · [Tutorial](./docs/TUTORIAL.md) · [Quiz schema](./docs/SCHEMA.md) · [LLM authoring guide](./docs/LLM.md)
- [Architecture](./docs/ARCHITECTURE.md) · [Design](./docs/DESIGN.md) · [Roadmap](./docs/PLAN.md) · [Changelog](./CHANGELOG.md)
- [Contributing](./CONTRIBUTING.md) · [Contributor guardrails](./AGENTS.md) · [FAQ](./docs/FAQ.md)

## API Stability

From 1.0, semantic versioning covers the quiz formats, site config, CLI and diagnostic output, package exports, generated URLs and data formats, attempt events, CSS tokens, and cascade layers. Custom graders remain experimental until protected mode ships. Internal APIs, CSS classes, markup, and UI wording may change. See the [changelog](./CHANGELOG.md) for upgrades.

## License

[MIT](./LICENSE)
