# mlv-tools

<p align="center"><a href="https://doi.org/10.5281/zenodo.20268237"><img src="https://zenodo.org/badge/DOI/10.5281/zenodo.20268237.svg" alt="DOI 10.5281/zenodo.20268237" /></a></p>

Web tools to analyze the variance between the training runs of machine learning models, and its effect on their
comparison. They run in the browser, in English and Spanish:

- **Model & Data Inspector:** the models, datasets, and hardware of the studies.
- **Replication and Comparison:** probability of a wrong ranking from a few runs per model.
- **Ablation Tests:** probability that a sequential ablation reaches the best configuration.
- **Standardizing Comparisons:** number of runs needed for a stable comparison.
- **Replication Across Machines:** results that carry over to other hardware and software.

Web version:

- https://enheragu.github.io/mlv-tools/

Documentation:

- version history: [`CHANGELOG.md`](CHANGELOG.md)

## Studies and data

The tools let you explore the results of two studies on training variability:

> **The MNIST study.** Heredia-Aguado, E., Rujano, A., Ballesta, M., Valiente, D., & Gil, A. *The Impact of Performance
> Variability on Neural Network Evaluation and its Implications for Model Design*. Preprint,
> arXiv:2612.38964,
> [doi.org/10.48550/arXiv.2612.38964](https://doi.org/10.48550/arXiv.2612.38964).

> **The CPC18 study.** Heredia-Aguado, E., Rujano, A., Valiente, D., Gil, A., & Payá, L. *Training Variability as a
> Threat to Conclusion Validity: A Variance-Aware Evaluation Methodology Illustrated on the CPC18 Choice
> Prediction Benchmark*. Preprint, arXiv:2612.38976,
> [doi.org/10.48550/arXiv.2612.38976](https://doi.org/10.48550/arXiv.2612.38976).

- **Code of the studies:** [mnist-learning-playground](https://github.com/enheragu/mnist-learning-playground)
  ([doi.org/10.5281/zenodo.24003004](https://doi.org/10.5281/zenodo.24003004)) and
  [cpc18-learning-playground](https://github.com/enheragu/cpc18-learning-playground)
  ([doi.org/10.5281/zenodo.24013058](https://doi.org/10.5281/zenodo.24013058)). Their export scripts generate the
  data files of the tools (`raw_data/`).
- **Data deposits:** the results of every run of the two studies are archived in Zenodo at
  [doi.org/10.5281/zenodo.23977922](https://doi.org/10.5281/zenodo.23977922) and
  [doi.org/10.5281/zenodo.23978015](https://doi.org/10.5281/zenodo.23978015), under the CC BY 4.0 license.
- **Related software:** [tetera](https://github.com/enheragu/tetera-py)
  ([doi.org/10.5281/zenodo.24971686](https://doi.org/10.5281/zenodo.24971686)), a Python library with the
  variance-aware evaluation methods of both studies.

## How to cite

If you use these tools, please cite them. The metadata are in [`CITATION.cff`](CITATION.cff), and GitHub's
*Cite this repository* button exports them as APA or BibTeX. The DOI
[10.5281/zenodo.20268237](https://doi.org/10.5281/zenodo.20268237) always resolves to the latest release.
Each release also has its own DOI (v1.3.0: [10.5281/zenodo.25567084](https://doi.org/10.5281/zenodo.25567084)),
which is the one to cite when reporting results obtained with that version.

## Acknowledgments

This work is part of the project PID2023-149575OB-I00, funded by MICIU/AEI/10.13039/501100011033 and by FEDER,
UE. It is also part of the project CIPROM/2024/8, funded by Generalitat Valenciana, Conselleria de Educación,
Cultura, Universidades y Empleo (program PROMETEO 2025). It is developed at the Automation, Robotics and Computer
Vision research group (ARVC) of the Instituto de Investigación en Ingeniería de Elche (I3E), Universidad Miguel
Hernández.

<p align="center">
  <img src="assets/funding.png"
       alt="Funding: project PID2023-149575OB-I00 (MICIU/AEI and FEDER, UE, 2024-2027) and project CIPROM/2024/8 (Generalitat Valenciana, PROMETEO 2025, 2025-2029). Developed at the ARVC group of the I3E, Universidad Miguel Hernández."
       width="100%" />
</p>

## License

The code in this repository is released under the [MIT License](LICENSE). The exceptions are the sample
images in `model-inspector/assets/sample-images/`, which keep the license of their datasets, and the
institutional and funding logos of the About page and of `assets/funding.png`, which belong to their owners:

- `mnist/`: MNIST, by Y. LeCun and C. Cortes,
  [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
- `kaist/`: KAIST Multispectral Pedestrian Dataset, by S. Hwang et al.,
  [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), non-commercial use only.
- `llvip/`: LLVIP, by X. Jia et al., under its
  [terms of use](https://github.com/bupt-ai-cz/LLVIP/blob/main/Term%20of%20Use%20and%20License.md):
  non-commercial use, citing the LLVIP article.

---

Author: [Enrique Heredia-Aguado](https://enheragu.github.io/)
