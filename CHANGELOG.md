# Changelog

All notable changes to this project are documented in this file. The format follows the spirit of
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/): an `[Unreleased]` section plus
versioned, dated entries in reverse-chronological order (SemVer), with changes listed as
flat bullets prefixed by type (`Bugfix:`, `Feature:`, …) rather than grouped into
Added/Changed/Fixed sections. Each release links to its git tag. The versions before this file
existed were reconstructed from the git history.

Versioning note: minor releases mark visible feature jumps; patch releases cover bugfixes and
maintenance updates, including text and style polish that does not change behavior.

## [Unreleased]
- UI: the icons, the cards of the landing page, and the preview images have the same colors as the pages.
- Docs: the two studies are cited by their arXiv preprints (arXiv:2612.38964 and arXiv:2612.38976) in the README, the citation metadata, and `.zenodo.json`, so that they can be read from here.
- Docs: the box of references asks to cite the two articles first, and then the tools, because the tools show the results of both. It also lists tetera, the Python library with the same methods, as related work.
- Docs: the DOI of version 1.3.0 in the README and the citation metadata.

## [1.3.0](https://github.com/enheragu/mlv-tools/releases/tag/v1.3.0) - 2026-12-23
- Feature: Replication Across Machines, a new tool with the cross-machine studies of both articles (MNIST and CPC18), to check on the per-trial data which results carry over to other hardware and software.
- Feature: the Model & Data Inspector adds a card with the machines of the studies and another for the LLVIP dataset, with two sample night pairs shown under its terms of use.
- Feature: CPC18 follows its article: the simulations draw from a lognormal fitted to the runs, and Standardizing Comparisons targets the lower tail of the error, since lower is better.
- Feature: the misranking table of Replication and Comparison also summarizes each model by the mean of its runs, next to the best run, as the tables of both articles do.
- Feature: the normality table adds the Shapiro–Wilk p-value without ties of the MNIST article, for metrics with discrete values such as the accuracy.
- Feature: the simulations use 4×10⁴ draws by default, as the articles do, and reuse them for every number of runs, which makes the curves faster and smoother.
- Data: the CPC18 cases hold the stable configuration on which the article rests. The original protocol, the fragile configuration of the article, has its own sub-tab, with a note on its problems.
- Data: the CPC18 variance sources give the variance components of the article instead of shares of the sum of squares, and store the error as a positive value, because the negated one made the viewer take the worst run as the best.
- UI: all the pages share the same pieces (chart cards, tables, tabs, notices), so they look and behave alike, also on phones, with the keyboard, and in the dark theme.
- UI: the architecture diagrams are part of the page instead of drawings of an external library, so they follow its language, fit on phones, and download faster.
- UI: Standardizing Comparisons tells apart the percentiles that it computes from the ones that it only shows, and charts side by side share their vertical scale, so they can be compared by eye.
- Bugfix: some statistics differed slightly from the tables of the articles (skewness, kurtosis, standard deviation, and fitted P90). They now use the same estimators.
- Bugfix: the global best of the ablation trees is the condition with the best mean, as in both articles, instead of the one with the best single run. Only one CPC18 ablation changes.
- Bugfix: the histograms piled up the runs beyond their axis in the last bar, which looked like a second peak. They now leave them out and say how many they are.
- Bugfix: a failed computation, for example without connection, asked to start a local API and could keep failing until the page was reloaded. The tools now say what happened and can compute again.
- Bugfix: some results were missing or outdated on screen (the normality table on the first computation, the curves of an earlier selection, the summaries after changing the selection or the language).
- Bugfix: on phones, the tabs made several pages wider than the screen, and the cards of the decision trees overlapped.
- Bugfix: the Spanish version still showed some texts in English, in tables, plots, and buttons.
- Bugfix: the link to report a problem now opens a short form with the address of the page filled in, and two pages are shared with their preview image, which was missing.
- Bugfix: the optional local API gives the same decision trees as the browser, and accepts a seed to reproduce a result.
- Docs: the texts and figures quoted in the tools follow the final versions of both articles, with shorter sentences, consistent terms, and the Spanish in sync.
- Docs: the README and the citation metadata link the two studies, their code and data deposits, and the tetera library, which implements the same methods.
- Docs: the README and the About page acknowledge the projects that fund the work, as the funders ask for.

## [1.2.2](https://github.com/enheragu/mlv-tools/releases/tag/v1.2.2) - 2026-11-06
- License: the code is released under the MIT License, except the sample images of the Model & Data Inspector, which keep the licenses of MNIST and KAIST, shown next to them (v1.0.0 was deposited in Zenodo under CC BY 4.0).
- Docs: citation metadata, Zenodo DOI badge, *How to cite* section and this changelog.
- Bugfix: in the replication simulations, a tie between two models no longer counts as a switched order. Only a strict inversion does, as in the analysis code of the MNIST article. Ties are frequent in MNIST accuracies, so some Bootstrap probabilities are lower (from 0.71 to 0.66 in one MNIST pair). The optional local API applies the same rule.
- Data: the CPC18 variance decomposition reports the paired diagonal (each initialization seed with its own data-order seed, as in a single training stream), as the article does, so its values change.
- Data: the object detection cases hold only the valid YOLOv8 runs of the data deposit of the MNIST article, so the viewer shows the same runs as the article. The four groups without valid runs were removed. The MNIST files were regenerated from the same deposit, with the same values.
- Cleanup: the detection cases of Standardizing Comparisons no longer load a second file with the LLVIP groups, which duplicated the first one and was ignored.
- Docs: the related work section and the data folder cite the archived training and analysis code of the articles by DOI. The data deposits will follow when their articles are published.

## [1.2.1](https://github.com/enheragu/mlv-tools/releases/tag/v1.2.1) - 2026-10-26
- Bugfix: the landing and About pages were blank in production after the July theme refactor, because their scripts were loaded from a path that does not exist on the published site; they now load through the shared theme.
- Refactor: more of the layout and styles come from the shared theme, removing duplicated code.
- Docs: corrected Spanish wording.

## [1.2.0](https://github.com/enheragu/mlv-tools/releases/tag/v1.2.0) - 2026-06-25
- Feature: CPC18 (Choice Prediction Competition 2018, prediction of risky choices scored by MSE, lower is better) as a new case in the four tools, with each model retrained with 800 random seeds.
- Feature: "CPC18 - variance sources" case in Replication and Comparison: models retrained over a grid of initialization × data-order seeds, with heatmaps that split the variance between both sources and their interaction.
- UI: CPC18 histograms focus on the relevant range instead of the outliers; introductions rewritten to be more descriptive and less repetitive.

## [1.1.0](https://github.com/enheragu/mlv-tools/releases/tag/v1.1.0) - 2026-05-29
- Feature: About page with the context of the study and the research group.
- UI: text sizes and title styles taken from the shared theme, without the local fallbacks that could drift from it.
- Bugfix: asset paths of the online version, and a stray title in the landing page.

## [1.0.0](https://github.com/enheragu/mlv-tools/releases/tag/v1.0.0) - 2026-05-18
- First release, archived in Zenodo by manual upload, [10.5281/zenodo.20268238](https://doi.org/10.5281/zenodo.20268238).
- Docs: texts and translations aligned with the final version of the paper "The Impact of Performance Variability on Neural Network Evaluation and its Implications for Model Design".

## [0.4.0](https://github.com/enheragu/mlv-tools/releases/tag/v0.4.0) - 2026-05-04
- Feature: new Model & Data Inspector, with the architecture diagrams, parameter counts, dataset reference and sample images of each model in the study; diagrams follow the light/dark theme.
- Bugfix: the ablation tree shows all its branches, and results render only when the whole computation has finished.
- UI: refreshed og-images.

## [0.3.0](https://github.com/enheragu/mlv-tools/releases/tag/v0.3.0) - 2026-04-27
- UI: plots are read-only in the compact view and support pan, zoom and reset when maximized.
- Bugfix: switching language re-renders the tools correctly.

## [0.2.0](https://github.com/enheragu/mlv-tools/releases/tag/v0.2.0) - 2026-04-24
- Feature: the analyses run in the browser with Pyodide, with faster ablation tree, Monte Carlo, and Bootstrap computations.
- UI: Standardizing Comparisons plots share a common legend and behavior; og-images, favicon, sitemap and metadata for search engines.
- Bugfix: script loading in the online deployment and the CI check of the Python backend.

## [0.1.0](https://github.com/enheragu/mlv-tools/releases/tag/v0.1.0) - 2026-04-06
- First version: landing page with Replication and Comparison, Ablation Tests and Standardizing Comparisons.
