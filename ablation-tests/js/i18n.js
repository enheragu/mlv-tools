(function () {
  if (window.AblationTestsI18n) return;
  window.AblationTestsI18n = window.StatMlvaComparisonI18nCore.create({
    overrides: {
      en: {
        globalBestConditionLabel: 'Global best condition',
        fixFactorLabel: 'Init factor fixed',
        decisionLegendNote: 'BS=batch size, LR=learning rate, MC=Monte Carlo, Boot=Bootstrap. Green cards mark the global-best path.',
        decisionLegendNoteDetection: 'EQ: \u2713 CLAHE equalization, EQ: \u2717 no equalization before fusion. MC=Monte Carlo, Boot=Bootstrap. Green cards mark the global-best path.',
        interactionMeanAxis: 'Mean metric',
        presetCpc18: 'CPC18 - Risky choice',
        metricB1: 'BourginMLP',
        metricB3: 'SparseMLP',
        metricB1Fragile: 'BourginMLP \u00b7 fragile',
        metricB3Fragile: 'SparseMLP \u00b7 fragile',
        caseContextMnist: 'CNN_14L trained on MNIST with every combination of three batch sizes (10, 40, and 70) and three learning rates (0.001, 0.005, and 0.01). In the nine conditions, the same seed gives the same initial weights and the same order of the training data.',
        caseContextDetection: 'YOLOv8 pedestrian detectors trained on the visible and thermal image pairs of LLVIP. The conditions combine two early fusion methods (VT and VTHS) with CLAHE equalization of the visible image, the thermal image, both, or neither. Each of the eight has between 19 and 30 runs, all with different seeds.',
        caseContextCpc18: 'CPC18 is a behavioral-science benchmark for predicting human choices between risky options. The score is the mean prediction error (MSE\u00d7100), so lower is better. The BourginMLP ablation sweeps batch size \u00d7 learning rate, and the SparseMLP one, epsilon \u00d7 learning rate. Each condition was retrained with 800 random seeds, so the spread is real seed variance, not added noise.',
      },
      es: {
        subtitle: 'Compara variantes de componentes bajo ejecuciones repetidas',
        introTitle: 'Las ablaciones secuenciales pueden no encontrar el \u00f3ptimo real',
        introText: 'Los tests de ablaci\u00f3n secuenciales asumen que cada hiperpar\u00e1metro se puede optimizar de forma independiente. Esto pasa por alto dos problemas. Cuando los hiperpar\u00e1metros interact\u00faan, el efecto de cada uno depende de los valores de los dem\u00e1s. Cuando la consistencia entre seeds es baja, la mejor seed con una combinaci\u00f3n puede no serlo con otra. Juntos, pueden hacer que no se encuentre el \u00f3ptimo real en m\u00e1s del 50% de los casos desde algunos puntos de partida. Esta herramienta muestra las interacciones y el solapamiento entre configuraciones, y estima la probabilidad de alcanzar la mejor desde cada punto de partida (Secci\u00f3n 3.3 de \\cite{heredia2026variance_analysis_ml}).',
        resultsMethodNote: 'Para cada condici\u00f3n de partida, la tabla muestra la probabilidad de que una estrategia de ablaci\u00f3n secuencial (fijar un hiperpar\u00e1metro, barrer el otro, repetir) alcance la configuraci\u00f3n globalmente \u00f3ptima. Esta probabilidad puede variar considerablemente seg\u00fan el punto de partida. En el ejemplo de MNIST del art\u00edculo, el riesgo viene de la varianza de semilla, y unas interacciones mayores entre hiperpar\u00e1metros podr\u00edan sumarse a ella.',
        decisionTreeTitle: '\u00c1rbol de rutas de decisi\u00f3n',
        decisionTreeIntro: 'Este \u00e1rbol muestra una ablaci\u00f3n secuencial: fijar un factor, barrer el otro para encontrar el mejor local e iterar. Cada ruta da la probabilidad de que este procedimiento voraz alcance la configuraci\u00f3n globalmente \u00f3ptima. Cada ablaci\u00f3n simulada usa una ejecuci\u00f3n muestreada por configuraci\u00f3n, as\u00ed que la varianza de semilla por s\u00ed sola puede llevarla a una sub\u00f3ptima. En el ejemplo de MNIST del art\u00edculo, el mismo procedimiento aplicado a la media de cada configuraci\u00f3n llega a la mejor desde todos los puntos de partida. Las interacciones fuertes entre factores tambi\u00e9n pueden alejarla del \u00f3ptimo.',
        globalBestConditionLabel: 'Mejor condici\u00f3n global',
        fixFactorLabel: 'Factor inicial fijo',
        decisionLegendNote: 'BS=tama\u00f1o de batch, LR=learning rate, MC=Monte Carlo, Boot=Bootstrap. Las tarjetas verdes marcan la ruta a la mejor condición global.',
        decisionLegendNoteDetection: 'EQ: \u2713 ecualizaci\u00f3n CLAHE, EQ: \u2717 no se ecualiza antes de la fusi\u00f3n. MC=Monte Carlo, Boot=Bootstrap. Las tarjetas verdes marcan la ruta a la mejor condición global.',
        interactionPlotTitle: 'Gr\u00e1fico de interacci\u00f3n ANOVA',
        interactionPlotNote: 'Un gr\u00e1fico de interacci\u00f3n de un an\u00e1lisis de varianza (ANOVA) de dos v\u00edas muestra si el efecto de un factor depende del nivel del otro. Cada gr\u00e1fico traza la m\u00e9trica media a lo largo de los niveles de un factor, con una l\u00ednea por nivel del otro. L\u00edneas aproximadamente paralelas indican que los factores act\u00faan de forma independiente y se pueden optimizar uno a uno. Las l\u00edneas no paralelas se\u00f1alan una interacci\u00f3n. Si adem\u00e1s se cruzan, el mejor ajuste de un factor cambia seg\u00fan el otro, y una ablaci\u00f3n secuencial puede no encontrar el \u00f3ptimo real incluso sin varianza de semilla.',
        seedPercentileTitle: 'Explorador de percentiles por seed',
        seedPercentileNote: 'Cada mini-histograma muestra la m\u00e9trica de una condici\u00f3n con todas las seeds. Mueve el slider para elegir una seed. La l\u00ednea vertical marca su resultado y la insignia muestra su percentil. La misma seed puede clasificarse de forma muy diferente entre condiciones, as\u00ed que fijarla no garantiza resultados consistentes ni transferibles, y las conclusiones sacadas de una sola seed no son fiables (Secci\u00f3n 3.3).',
        seedNoSeedNote: 'En los experimentos de detecci\u00f3n no se pudo mantener una seed consistente entre ejecuciones de entrenamiento debido a limitaciones del framework. Por ello, el an\u00e1lisis de percentiles por seed no est\u00e1 disponible para este preset.',
        seedSliderLabel: 'Seed',
        seedIndexLabel: '\u00edndice:',
        interactionMeanAxis: 'M\u00e9trica media',
        presetCpc18: 'CPC18 - Elecci\u00f3n bajo riesgo',
        metricB1: 'BourginMLP',
        metricB3: 'SparseMLP',
        metricB1Fragile: 'BourginMLP \u00b7 fr\u00e1gil',
        metricB3Fragile: 'SparseMLP \u00b7 fr\u00e1gil',
        caseContextMnist: 'CNN_14L entrenada en MNIST con todas las combinaciones de tres tama\u00f1os de batch (10, 40 y 70) y tres learning rates (0.001, 0.005 y 0.01). En las nueve condiciones, una misma semilla da los mismos pesos iniciales y el mismo orden de los datos de entrenamiento.',
        caseContextDetection: 'Detectores de peatones YOLOv8 entrenados con los pares de im\u00e1genes visibles y t\u00e9rmicas de LLVIP. Las condiciones combinan dos m\u00e9todos de fusi\u00f3n temprana (VT y VTHS) con la ecualizaci\u00f3n CLAHE de la imagen visible, de la t\u00e9rmica, de ambas o de ninguna. Cada una de las ocho tiene entre 19 y 30 ejecuciones, todas con semillas distintas.',
        caseContextCpc18: 'CPC18 es un benchmark de ciencias del comportamiento para predecir c\u00f3mo elige la gente entre opciones con riesgo. La m\u00e9trica es el error medio de predicci\u00f3n (MSE\u00d7100), as\u00ed que menor es mejor. La ablaci\u00f3n de BourginMLP barre tama\u00f1o de batch \u00d7 learning rate, y la de SparseMLP, epsilon \u00d7 learning rate. Cada condici\u00f3n se reentren\u00f3 con 800 semillas, as\u00ed que la dispersi\u00f3n es varianza real de semilla, no ruido a\u00f1adido.',
      }
    }
  });
})();
