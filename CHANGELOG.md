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
- UI: all the pages use the same pieces of the shared theme (chart cards and their windows, tables, tabs, run button, notices), so they look and behave alike, also on phones, with the keyboard, and in the dark theme.
- UI: the architecture diagrams of the Model & Data Inspector are part of the page, instead of drawings of an external library. They follow the language of the page, fit on phones, and need much less to download.
- UI: Standardizing Comparisons tells apart the percentiles that it computes from the ones that it shows, and the charts side by side share their vertical scale, so that they can be compared by eye.
- Bugfix: on phones, the tabs made several pages wider than the screen, which left the menu and the chart windows partly out of it, and the cards of the decision trees overlapped.
- Bugfix: when a computation failed, for example without connection, the tools asked to start a local API, and trying again could fail until the page was reloaded. They now say what happened and can compute again.
- Bugfix: Standardizing Comparisons said that it had finished while the normality table was still empty, and kept the curves of the previous selection when going back to one already computed.
- Bugfix: the histograms piled up the runs beyond their axis in the last bar, which looked like a second peak. They now leave them out and say how many they are.
- Bugfix: after a change of language, the summary of a computation stayed in the previous one.
- Bugfix: the link to report a problem asked for a form that the repository did not have. It now opens a short one, with the address of the page already filled in.
- Bugfix: the links to the Model & Data Inspector and to the About page were shared without their preview image.
- Docs: Ablation Tests and Standardizing Comparisons describe the data of their MNIST and detection cases, which had a placeholder text.
- Refactor: the landing page, the menu, and the sitemap come from one list of tools, so a new tool appears in all of them at once.
- Feature: the About page shows the projects that fund the research behind the tool, with their periods and the funder logos, and every other page names them in one line at the bottom, with a link to the About page.
- Docs: a *Studies and data* section in the README, with the two studies whose results the tools show, the code that exports their data, their data deposits and the tetera library, which implements the same methods.
- Docs: acknowledgments in the README, with the projects that fund the work (PID2023-149575OB-I00 and CIPROM/2024/8), the research group where it is developed, and a strip with the project periods and logos, as the funders ask for in the dissemination of results.
- Docs: `.zenodo.json` with the metadata of the Zenodo record and its related records (the release on GitHub, the code of both studies, which generates the data of the tools, their data deposits and the tetera library), so that every release keeps them without editing the record by hand. `CITATION.cff` cannot hold them; Zenodo reads `.zenodo.json` instead, and GitHub still shows the citation of `CITATION.cff`.
- Docs: the affiliations in the citation metadata are in Spanish, as both universities ask for in publications.
- Feature: Replication Across Machines, a new tool with the cross-machine studies of both articles (MNIST on seven GPU cells, CPC18 in the stable and the fragile configurations), so that their tables and figures can be checked on the per-trial data.
- Feature: hardware card in the Model & Data Inspector, with the machines of the main runs and of the replication across machines.
- Feature: LLVIP dataset card in the Model & Data Inspector, with two night pairs of the dataset (images 010062 and 210263), shown under its terms of use, which allow non-commercial use with a reference to the LLVIP article.
- Bugfix: the Model & Data Inspector gives the layers as convolutional/linear and the memory in MiB, as in Table 1 of the MNIST article, leaves blank the values that the articles do not give, and shows only the daytime KAIST images, the ones the study uses.
- Feature: the misranking table of Replication and Comparison also summarizes each model by the mean of its N runs, next to the best of N and on the same draws, as the tables of both articles do. The summary line states the reference order of each statistic.
- Data: the CPC18 cases hold the stable configuration on which the CPC18 article rests. The original protocol, which the article calls the fragile configuration, has its own sub-tab in every CPC18 case of Replication and Comparison, Ablation Tests and Standardizing Comparisons, with a note on the problems that the article finds in it. The variance-sources case stores the error as a positive value, as the other cases do, because the negated values made the viewer take the worst run as the best one.
- Data: the CPC18 variance sources give the variance components of the article (expected mean squares of the random-effects model) instead of the shares of the sum of squares, so the percentages equal its table, and the interaction of BourginMLP in the fragile configuration is the 70% the article reports.
- Feature: CPC18 follows its article. Monte Carlo draws from a lognormal fitted to the runs, the histogram and the model summary show that lognormal and its P10, and Standardizing Comparisons targets the lower tail of the error, since lower is better.
- Feature: the normality table adds the Shapiro–Wilk p-value without ties of the MNIST article, for metrics with discrete values such as the accuracy, and its indicator reads that p-value. The number of draws can be set in the simulation setup (200 by default to keep the browser fast, 20000 in the article).
- Bugfix: skewness and kurtosis use the moment estimators of the articles, and the fitted P90 and the standard deviation of the model summary use the sample standard deviation, so these values equal the tables of both articles (for example, the P90 of VTHS on LLVIP without equalization goes from 96.92 to 96.94).
- Bugfix: the global best of the ablation trees is the condition with the best mean, as in both articles. Only the CPC18 BourginMLP ablation changes, because its best single run is in another cell.
- Feature: the simulations use 4×10⁴ draws by default, as the articles do, and the exceedance curves follow the counts of the simulation setup. These curves and the standard error curves reuse each simulation for every number of runs, which makes them faster and smoother.
- Bugfix: the optional local API runs the same code as the browser, so its decision trees are those of the articles; it also accepts a seed to reproduce a result.
- Bugfix: *Select all* and *Clear* update the model summary, the summary line of the misranking table shows the reference order instead of a placeholder, the Shapiro–Wilk test also appears on the first computation, which now waits for the statistics package, and its header no longer marks the p-value as a percentage.
- Bugfix: the Spanish version of Replication and Comparison, Ablation Tests and Standardizing Comparisons no longer shows English texts: the normality summary, the model selection buttons, the decision tree, the interaction plots and their factor names, the seed index, the variance sources, the expand and close buttons, and the author line of the footer, which now comes from the shared theme.
- Docs: the texts follow both articles: the normality note depends on the fitted family (normal for MNIST and detection, lognormal for CPC18), and the interaction plot, decision tree, exceedance and standard error texts, and the CPC18 variance sources match the final versions. The Spanish is kept in sync, and the result sections of Standardizing Comparisons, which were only in English, are translated.
- Docs: clearer texts in the four tools and the About page (shorter sentences, consistent terms, American spelling, abbreviations defined at first use), with the Spanish kept in sync.
- Docs: the figures quoted in the texts follow the final version of the MNIST article (misranking of up to 31%, more than 50% of missed optima only from some starting points, about 43% of reaching the 95th percentile with 13 runs), and the Model & Data Inspector names the static early fusion methods and both datasets of the detection runs, KAIST and LLVIP.
- Docs: Standardizing Comparisons recommends only the P90, as the MNIST article does, and the MNIST context says that the random seed sets both the weight initialization and the order of the training data.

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
