# Tool core

Code that the tools share. Replication and Comparison, Ablation Tests, and Standardizing Comparisons use all of it. The
Model & Data Inspector and Replication Across Machines have their own `js/app.js`, and use only the texts, the tabs, and
the layout.

- `tool-core.js`: reads the data files, and applies the order and the initial selection of the models.
- `mlva/comparison-app-core.js`: the program of the page (selection, charts, tables, and simulations).
- `mlva/comparison-i18n-core.js`: common texts, in both languages. Each tool adds its own or replaces them.
- `mlva/simulation-core.js`, `mlva/pyodide-analysis.js`: the simulations, computed in the browser with Python.
- `mlva/ui-core.js`: tabs, list of models, and chart cards.
- `mlva/comparison-shell.css`: layout of the pages.

Each of the first three has `js/tool-config.js` (cases, metrics, and order), `js/i18n.js` (its texts), and `js/bootstrap.js` (starts
the shared program with both). A function goes here only when at least two tools need it.

See `docs/projects/MLV_TOOLS_GUIDE.md` in the workspace for the full reference.
