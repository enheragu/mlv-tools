# Data files of the viewer

Every file in this folder is generated from the per-trial data deposits of the articles. Do not edit them by hand;
regenerate them with the exporter of the repository that owns the data and copy the output here.

| Files | Source | Exporter |
|---|---|---|
| `accuracy_data_raw.yaml`, `ablation_accuracy_data_raw.yaml`, `mnist_ablation_table.csv`, `mAP50_data_raw.yaml`, `mAP50-95_data_raw.yaml`, `P_data_raw.yaml`, `R_data_raw.yaml`, `detection_ablation_table.csv`, `mnist_gpu_cells.json` | MNIST and YOLOv8 per-trial results (DOI 10.5281/zenodo.23977922) | `scripts/export_web_data.py` of [mnist-learning-playground](https://github.com/enheragu/mnist-learning-playground) (code archived at [10.5281/zenodo.24003004](https://doi.org/10.5281/zenodo.24003004)): `python3 scripts/export_web_data.py zenodo_export <this folder>` |
| `cpc18_mse_data_raw.yaml`, `cpc18_ablation_b1_table.csv`, `cpc18_ablation_b3_table.csv`, `cpc18_decomp_mse_data_raw.yaml`, `cpc18_variance_decomposition.json`, `cpc18_machines.json` | CPC18 per-trial results, version 1.1 or later (DOI 10.5281/zenodo.23978015), stable configuration | `scripts/export_web_data.py` of [cpc18-learning-playground](https://github.com/enheragu/cpc18-learning-playground) (code archived at [10.5281/zenodo.24013058](https://doi.org/10.5281/zenodo.24013058)): `python scripts/export_web_data.py --deposit <deposit folder> --out-dir <this folder>` |
| The same six files with the suffix `_fragile`, for example `cpc18_mse_data_raw_fragile.yaml` | Same deposit, fragile configuration | The same command with `--configuration fragile` |

The YAML files hold one line per model or group, `name: [value, value, ...]`, in the order the tools display them; the
CSV tables hold one row per run with its factors. The YOLOv8 files hold only the valid runs of the deposit, and the
MNIST ablation table only the iterations complete for the nine conditions, as in the articles.

The CPC18 values are the test MSE × 100, positive, where lower is better. The files without a suffix hold the stable
configuration, on which the results of the CPC18 article rest: the main run (6 models × 800 seeds), the two ablations
(9 cells × 800 seeds, learning rates 10⁻⁴, 10⁻³ and 10⁻²) and the factorial design (4 models × 35 × 35 runs). The files
with the suffix `_fragile` hold the original protocol, which the article calls the fragile configuration and shows as a
contrast: on the reference machine, and on every machine in `cpc18_machines_fragile.json`.

`mnist_gpu_cells.json`, `cpc18_machines.json` and `cpc18_machines_fragile.json` hold the replication across machines,
in one shared JSON schema (`mlv-cross-machine/1`): the machines or GPU cells with their hardware and software, and per
condition the result of every seed on every machine, paired by position (`null` where a machine did not run that seed),
with integer groups of bit-identical results where the deposit allows it. They hold data and metadata only; the tools
compute every statistic.

The data deposits are published with their articles; until then their DOIs do not resolve, so they are given here as
plain text. The code DOIs are concept DOIs and resolve to the latest release of each repository.
