# Replication and Comparison Python API

Optional local API for the Replication and Comparison and Ablation Tests tools. It runs the same Python as the
browser: `app.py` extracts the source embedded in `assets/tool-core/mlva/pyodide-analysis.js` and executes it as is, so
the API, the browser and the article scripts that run that source give the same results for the same data and seed.

## Features

- Shapiro-Wilk normality test (`scipy.stats.shapiro`) and Fisher kurtosis (population moments, the `scipy.stats.kurtosis` default)
- Switched-order probabilities for N = 1..5 runs per model, with each model summarized by the best of its N runs and by
  their mean, on the same draws:
  - Monte Carlo from the normal fitted to each model
  - Bootstrap from the observed values
- Decision paths of the sequential ablation (`analysis_mode: "ablation"` with `condition_meta`)

## Run locally

```bash
cd mlv-tools/replication-and-comparison/python
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python app.py
```

API starts on `http://localhost:8010`.

## Endpoints

- `GET /health`
- `POST /api/analysis`

### Request body

```json
{
  "metric_data": {
    "ModelA": [0.91, 0.92, 0.90],
    "ModelB": [0.88, 0.89, 0.90]
  },
  "selected_models": ["ModelA", "ModelB"],
  "montecarlo_trials": 40000,
  "bootstrap_trials": 40000,
  "n_samples_min": 1,
  "n_samples_max": 5,
  "seed": 0
}
```

`mc_family` (`"normal"` by default, `"lognormal"` for the CPC18 errors) sets the Monte Carlo family, and
`lower_is_better: true` tells the API that the values arrive negated, as the tools send a lower-is-better metric.
`seed` is optional. Without it, results change slightly from one call to the next, as in the browser; with it, Monte
Carlo and Bootstrap each start from that seed of the NumPy legacy generator, the convention of the article scripts
(`ablation_trees.py` of mnist-learning-playground gives the published decision trees with seed 0 and 40000 trials).

The tools use this API only when the page is opened with `?apiBase=<url>`, for example
`?apiBase=http://localhost:8010`; otherwise they run the analysis in the browser with Pyodide.
