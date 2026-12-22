#!/usr/bin/env python3
# encoding: utf-8

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Dict, List, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

# The API runs the same Python as the browser (Pyodide): the source embedded in pyodide-analysis.js is extracted and
# executed as is, so both give the same results for the same data, and the same as the article scripts that also run it.
VIEWER_JS = Path(__file__).resolve().parents[2] / "assets" / "tool-core" / "mlva" / "pyodide-analysis.js"
viewer: dict = {}
exec(re.search(r"var ANALYSIS_PY = `\n(.*?)\n`;", VIEWER_JS.read_text(encoding="utf-8"), re.S).group(1), viewer)


class AnalysisRequest(BaseModel):
    metric_data: Dict[str, List[float]] = Field(default_factory=dict)
    selected_models: List[str] = Field(default_factory=list)
    montecarlo_trials: int = 40000
    bootstrap_trials: int = 40000
    n_samples_min: int = 1
    n_samples_max: int = 5
    pairing_mode: str = "unpaired"
    grouping_field: str = ""
    analysis_mode: str = "auto"
    condition_meta: Optional[dict] = None
    shapiro_tie_draws: int = 200  # draws of the Shapiro-Wilk p-value without ties (the MNIST article uses 20000)
    mc_family: str = "normal"  # Monte Carlo family: "normal" or "lognormal" (the CPC18 errors)
    lower_is_better: bool = False  # the values arrive negated, as the viewer sends a lower-is-better metric
    seed: Optional[int] = None  # unset by default, like the viewer; set it to reproduce a result


class NormalityRow(BaseModel):
    model: str
    n: int
    median: float
    mean: float
    kurtosis_fisher: float
    shapiro_w: float | None
    shapiro_p: float | None
    shapiro_p_without_ties: float | None = None


class SwitchedRow(BaseModel):
    n_samples: int
    montecarlo_p_switched: float
    bootstrap_p_switched: float
    montecarlo_p_switched_mean: float
    bootstrap_p_switched_mean: float


class AnalysisResponse(BaseModel):
    expected_order: List[str]
    normality: List[NormalityRow]
    switched: List[SwitchedRow]
    decision_paths: List[dict] = Field(default_factory=list)


app = FastAPI(title="Replication and Comparison API", version="0.2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _validate_payload(payload: AnalysisRequest) -> None:
    if len(payload.selected_models) < 2:
        raise HTTPException(status_code=400, detail="Select at least two models.")

    if payload.n_samples_min < 1 or payload.n_samples_max < payload.n_samples_min:
        raise HTTPException(status_code=400, detail="Invalid sample range.")

    if payload.montecarlo_trials < 50 or payload.bootstrap_trials < 50:
        raise HTTPException(status_code=400, detail="Trials are too low.")

    for model in payload.selected_models:
        values = payload.metric_data.get(model, [])
        if len(values) == 0:
            raise HTTPException(status_code=400, detail=f"Model '{model}' has no values.")


def _merge_decision_paths(mc_rows: List[dict], bs_rows: List[dict]) -> List[dict]:
    """ Same merge as _mergeDecisionPaths in pyodide-analysis.js: one row per start, with the Monte Carlo and the
    Bootstrap probabilities side by side. """
    by_start: Dict[str, dict] = {}
    for prefix, rows in (("montecarlo", mc_rows), ("bootstrap", bs_rows)):
        for row in rows:
            entry = by_start.setdefault(row["start"], {
                **{k: row[k] for k in ("start", "start_label", "start_factor", "start_value", "step1_factors",
                                       "global_best_model", "is_global_best_start")},
                **{f"{p}_{k}": 0.0 for p in ("montecarlo", "bootstrap") for k in ("p_step1_ok", "p_step2_ok", "p_reach_best")},
                "branches": [],
            })
            for k in ("p_step1_ok", "p_step2_ok", "p_reach_best"):
                entry[f"{prefix}_{k}"] = row[k]
            branches = {b["step1_key"]: b for b in entry["branches"]}
            for branch in row["branches"]:
                bdst = branches.get(branch["step1_key"])
                if bdst is None:
                    bdst = {"step1_key": branch["step1_key"], "step1_label": branch["step1_label"],
                            "is_global_best_step1": branch["is_global_best_step1"],
                            "montecarlo_p_step1": 0.0, "bootstrap_p_step1": 0.0, "step2_options": []}
                    branches[branch["step1_key"]] = bdst
                    entry["branches"].append(bdst)
                bdst[f"{prefix}_p_step1"] = branch["p_step1"]
                options = {o["step2_value"]: o for o in bdst["step2_options"]}
                for opt in branch["step2_options"]:
                    odst = options.get(opt["step2_value"])
                    if odst is None:
                        odst = {"step2_value": opt["step2_value"], "step2_label": opt["step2_label"],
                                "is_global_best_step2": opt["is_global_best_step2"],
                                **{f"{p}_{k}": 0.0 for p in ("montecarlo", "bootstrap")
                                   for k in ("p_step2", "p_reach_given_step2", "p_reach_joint")}}
                        options[opt["step2_value"]] = odst
                        bdst["step2_options"].append(odst)
                    for k in ("p_step2", "p_reach_given_step2", "p_reach_joint"):
                        odst[f"{prefix}_{k}"] = opt[k]
    for entry in by_start.values():
        entry["branches"].sort(key=lambda b: str(b["step1_key"]))
        for branch in entry["branches"]:
            branch["step2_options"].sort(key=lambda o: str(o["step2_value"]))
    return sorted(by_start.values(), key=lambda r: str(r["start"]))


@app.get("/health")
def health() -> dict:
    return {"ok": True}


@app.post("/api/analysis", response_model=AnalysisResponse)
def analyze(payload: AnalysisRequest) -> AnalysisResponse:
    _validate_payload(payload)
    request = payload.model_dump()
    # As in the browser, Monte Carlo and Bootstrap run as two separate calls; with a seed, each starts from it.
    mc, bs = (json.loads(viewer["analyze"](json.dumps({**request, "sim_method": method}))) for method in ("mc", "bs"))

    if (payload.analysis_mode or "auto").lower().strip() == "ablation":
        return AnalysisResponse(expected_order=mc["expected_order"], normality=mc["normality"], switched=[],
                                decision_paths=_merge_decision_paths(mc["decision_paths"], bs["decision_paths"]))

    switched = [SwitchedRow(**{**m, **b}) for m, b in zip(mc["switched"], bs["switched"])]
    return AnalysisResponse(expected_order=mc["expected_order"], normality=mc["normality"], switched=switched,
                            decision_paths=[])


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app:app", host="0.0.0.0", port=8010, reload=True)
