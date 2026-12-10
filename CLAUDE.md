# Notes for Claude

- When a change is finished and tested, open a pull request into `main` and merge it straight away (squash merge), without asking first. GitHub Pages then deploys it automatically.
- Mean Life is versioned from 1.1 on: every new change bumps `VERSION` in `mean-life/js/main.js` by 0.1 (1.2, 1.3, ...) and adds a line to "Version history" in `mean-life/README.md`.
