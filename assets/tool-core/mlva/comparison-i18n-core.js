(function () {
  if (window.StatMlvaComparisonI18nCore) return;

  var base = {
    en: {
      caseContextCpc18Fragile: 'Fragile configuration: the original training protocol, which the CPC18 article keeps only as a contrast (Section 3.6). It differs from the stable one in the initialization of the networks and in the epoch that is read. Its problems concentrate in BourginMLP, whose standard deviation reaches 0.480 while its median barely changes. Three checks of the article detect them. The fitted P10 is reached by 0.25% of the runs instead of 10%. Monte Carlo and Bootstrap separate: with one run, their misranking against PsychForest is 0.79 and 0.92. The decomposition assigns most of the variance to the interaction. In the ablations, the cells with the largest learning rate diverge in BourginMLP, and one of them in SparseMLP.',
      metricMseFragile: 'MSE\u00d7100 \u00b7 fragile',
      chartTitle: 'Histogram + fitted normal',
      expand: 'Expand',
      countLabel: 'count',
      outOfViewNote: function (out) { return (out.below + out.above) + ' of ' + out.total + ' runs fall outside the axis'; },
      normalLegendLabel: 'Fitted normal (dashed line)',
      chartTitleLognormal: 'Histogram + fitted lognormal',
      lognormalLegendLabel: 'Fitted lognormal (dashed line)',
      thStartValue: 'Start',
      thPReachBestGroup: 'p(reach global best)',
      factorFusion: 'fusion method',
      factorRgbEq: 'RGB equalization',
      factorThEq: 'thermal equalization',
      factorRgbEqualization: 'RGB equalization',
      factorThEqualization: 'thermal equalization',
      factorLearningRate: 'learning rate',
      factorBatchSize: 'batch size',
      factorEpsilon: 'epsilon',
      tableLoaded: 'Data: {rows} runs of {models} conditions.',
      tablePaired: 'Data: {rows} runs of {models} conditions, all with the same {groups} seeds.',
      thFittedPct: '{family} P{pct}',
      familyNormal: 'Normal',
      familyLognormal: 'Lognormal',
      resultsSummary: 'Selected conditions: {count}. Monte Carlo simulations: {mcTrials}. Bootstrap resamples: {bsTrials}.',
      simVariesNote: 'These estimates change slightly each time you run them, because the simulation seed is left unfixed on purpose. This variation is itself an example of the run-to-run variance studied here.',
      simComputing: 'Computing...',
      simFailed: 'The results could not be computed. Check your internet connection and try again.',
      simDone: 'Results updated.',
      noData: 'No data available for this selection.',
      notEnoughModels: 'Select at least two models to compare.',
      noModelsToPlot: 'Select at least one model to draw the chart.',
      presetMnist: 'Image Classification - MNIST',
      presetDetection: 'Object Detection - Multispectral Images',
      metricAccuracy: 'Accuracy',
      metricMap50: 'mAP50',
      metricMap5095: 'mAP50-95',
      metricPrecision: 'Precision (P)',
      metricRecall: 'Recall (R)'
    },
    es: {
      caseContextCpc18Fragile: 'Configuraci\u00f3n fr\u00e1gil: el protocolo de entrenamiento original, que el art\u00edculo de CPC18 mantiene solo como contraste (Secci\u00f3n 3.6). Se diferencia de la estable en la inicializaci\u00f3n de las redes y en la \u00e9poca que se lee. Sus problemas se concentran en BourginMLP, cuya desviaci\u00f3n t\u00edpica llega a 0.480 mientras su mediana apenas cambia. Tres comprobaciones del art\u00edculo los detectan. El P10 ajustado lo alcanza el 0.25% de las ejecuciones en vez del 10%. Monte Carlo y Bootstrap se separan: con una ejecuci\u00f3n, su misranking frente a PsychForest es de 0.79 y 0.92. La descomposici\u00f3n asigna la mayor parte de la varianza a la interacci\u00f3n. En las ablaciones, divergen las celdas con el learning rate m\u00e1s alto en BourginMLP, y una de ellas en SparseMLP.',
      metricMseFragile: 'MSE\u00d7100 \u00b7 fr\u00e1gil',
      configTitle: 'Configuraci\u00f3n',
      presetLabel: 'Preset de caso de uso',
      metricLabel: 'M\u00e9trica',
      modelsLabel: 'Modelos',
      clearAll: 'Limpiar',
      selectAll: 'Seleccionar todo',
      chartTitle: 'Histograma + normal ajustada',
      expand: 'Ampliar',
      countLabel: 'recuento',
      outOfViewNote: function (out) { return (out.below + out.above) + ' de ' + out.total + ' ejecuciones quedan fuera del eje'; },
      normalLegendLabel: 'Normal ajustada (l\u00ednea discontinua)',
      chartTitleLognormal: 'Histograma + lognormal ajustada',
      lognormalLegendLabel: 'Lognormal ajustada (l\u00ednea discontinua)',
      resultsTitle: 'Resultados',
      prechecksTitle: 'Test de normalidad',
      resultsIntro: 'Este test ayuda a juzgar la fiabilidad de los resultados de Monte Carlo, que dependen de la distribuci\u00f3n ajustada. Si el ajuste es d\u00e9bil, la referencia es Bootstrap.',
      simConfigTitle: 'Configuraci\u00f3n de simulaci\u00f3n',
      simConfigText: 'Monte Carlo genera r\u00e9plicas sint\u00e9ticas a partir de una distribuci\u00f3n ajustada a los datos (una normal, o una lognormal para los errores de CPC18). Es eficiente y f\u00e1cil de interpretar mientras el ajuste se cumpla. Bootstrap remuestrea con reemplazo las observaciones reales, as\u00ed que no asume ninguna distribuci\u00f3n. Comparar ambos muestra la sensibilidad de los resultados a los supuestos param\u00e9tricos.',
      mcTrialsLabel: 'Simulaciones Monte Carlo',
      bsTrialsLabel: 'Remuestreos Bootstrap',
      runSim: 'Calcular resultados',
      thSamples: 'N muestras/modelo',
      thStartValue: 'Inicio',
      thPWrongGroup: 'p(!orden correcto)',
      thBestOfN: 'Mejor de N ejecuciones',
      thMeanOfN: 'Media de N ejecuciones',
      thPReachBestGroup: 'p(llegar al mejor global)',
      thModel: 'Modelo',
      thMedian: 'Mediana',
      thMean2: 'Media',
      thSkewness: 'Asimetr\u00eda',
      thKurtosis: 'Curtosis (Fisher)',
      thShapiroP: 'p-valor',
      thShapiroPNoTies: 'p-valor sin empates',
      factorFusion: 'm\u00e9todo de fusi\u00f3n',
      factorRgbEq: 'ecualizaci\u00f3n RGB',
      factorThEq: 'ecualizaci\u00f3n t\u00e9rmica',
      factorRgbEqualization: 'ecualizaci\u00f3n RGB',
      factorThEqualization: 'ecualizaci\u00f3n t\u00e9rmica',
      factorLearningRate: 'learning rate',
      factorBatchSize: 'tama\u00f1o de batch',
      factorEpsilon: '\u00e9psilon',
      thNormalitySummaryGroup: 'Resumen de normalidad',
      thSummaryLoc: 'Media\u2248Med.',
      thSummaryShape: 'Asim.+Curt.',
      thSummaryLocTitle: 'Media \u2248 mediana',
      thSummaryShapeTitle: 'Asimetr\u00eda + curtosis',
      thSummarySwTitle: 'Test de Shapiro\u2013Wilk',
      modelSelectionAria: 'Acciones de selecci\u00f3n de modelos',
      tableLoaded: 'Datos: {rows} ejecuciones de {models} condiciones.',
      tablePaired: 'Datos: {rows} ejecuciones de {models} condiciones, todas con las mismas {groups} semillas.',
      shapiroTiesLabel: 'Sorteos de Shapiro\u2013Wilk sin empates',
      thModelN: 'N',
      modelSummaryTitle: 'Resumen de modelos',
      thBestValue: 'Mejor valor',
      thStdDev: 'Desv. est.',
      thFittedPct: 'P{pct} {family}',
      familyNormal: 'normal',
      familyLognormal: 'lognormal',
      normalityNote: 'La normalidad se eval\u00faa por la forma de los datos (asimetr\u00eda, curtosis y diferencia media\u2013mediana) y con el test de Shapiro\u2013Wilk. Un p-valor bajo (&lt;5%) rechaza una normal estricta. Con cientos de ejecuciones, sin embargo, el test rechaza casi cualquier desviaci\u00f3n sin medir su tama\u00f1o. Si la asimetr\u00eda y la curtosis son moderadas y media \u2248 mediana, la normal sigue siendo razonable para las simulaciones. Cuando la m\u00e9trica toma valores discretos, como la accuracy de MNIST, los empates por s\u00ed solos pueden hacer que el test rechace. El p-valor sin empates suma a las ejecuciones un ruido uniforme de media resoluci\u00f3n y da la mediana sobre el n\u00famero de sorteos fijado en la configuraci\u00f3n de simulaci\u00f3n. El art\u00edculo de MNIST usa 20000 sorteos. Con los 200 por defecto, la segunda cifra puede variar en una unidad.',
      normalityNoteNormal: 'En el art\u00edculo de los casos MNIST y de detecci\u00f3n, el test rechaza la normalidad en los ocho modelos de MNIST, tres de ellos solo por los empates. Aun as\u00ed, la normal ajustada sigue a las ejecuciones de MNIST hasta cerca del percentil 90. Por encima, la normal se extiende m\u00e1s all\u00e1 de los datos, porque la cola inferior de las ejecuciones la ensancha, y Monte Carlo puede sobrestimar el riesgo para la mejor de varias ejecuciones. Con las cuatro CNN y una ejecuci\u00f3n por modelo, da un 40.1% frente al 30.6% de Bootstrap, la estimaci\u00f3n m\u00e1s fiable en esa comparaci\u00f3n. Para la media de varias ejecuciones, ambos m\u00e9todos dan valores cercanos. El art\u00edculo trata un desacuerdo entre ellos como un aviso sobre la normal ajustada \\cite{heredia2026variance_analysis_ml}.',
      normalityNoteLognormal: 'En el art\u00edculo de CPC18, Monte Carlo muestrea de una lognormal ajustada a las ejecuciones, porque el error est\u00e1 acotado inferiormente en cero y tiene asimetr\u00eda a la derecha. La lognormal se ajusta mejor que una normal o una distribuci\u00f3n Gamma, y de ella sale el P10 ajustado del resumen. Se reportan ambos m\u00e9todos y, cuando no coinciden, el art\u00edculo conserva el resultado de Bootstrap \\cite{heredia2026cpc18}.',
      resultsSummary: 'Condiciones seleccionadas: {count}. Simulaciones Monte Carlo: {mcTrials}. Remuestreos Bootstrap: {bsTrials}.',
      simVariesNote: 'Estas estimaciones cambian un poco cada vez que las ejecutas, porque la semilla de la simulación se deja sin fijar a propósito. Esa variación es en sí misma un ejemplo de la varianza entre ejecuciones que aquí se estudia.',
      simComputing: 'Calculando...',
      simFailed: 'No se pudieron calcular los resultados. Comprueba la conexi\u00f3n a internet y vuelve a intentarlo.',
      simDone: 'Resultados actualizados.',
      noData: 'No hay datos disponibles para esta selecci\u00f3n.',
      notEnoughModels: 'Selecciona al menos dos modelos para comparar.',
      noModelsToPlot: 'Selecciona al menos un modelo para dibujar el gr\u00e1fico.',
      presetMnist: 'Clasificaci\u00f3n de im\u00e1genes - MNIST',
      presetDetection: 'Detecci\u00f3n de objetos - Im\u00e1genes multiespectrales',
      metricAccuracy: 'Accuracy',
      metricMap50: 'mAP50',
      metricMap5095: 'mAP50-95',
      metricPrecision: 'Precision (P)',
      metricRecall: 'Recall (R)'
    }
  };

  // Translations of a tool: the common texts of the site, and over them its own ones, `overrides`.
  function create(options) {
    return window.SharedI18nCore.createI18n({
      en: Object.assign({}, base.en, options.overrides.en),
      es: Object.assign({}, base.es, options.overrides.es)
    });
  }

  // Readable name of an ablation factor from its data field (learning_rate -> copy.factorLearningRate), shared by
  // the decision tree and the interaction plot; an unknown field shows with spaces instead of underscores.
  function factorLabel(copy, field) {
    var raw = String(field == null ? '' : field);
    var key = 'factor' + raw.split('_').map(function (p) { return p.charAt(0).toUpperCase() + p.slice(1); }).join('');
    return (copy && copy[key]) || raw.replace(/_/g, ' ');
  }

  window.StatMlvaComparisonI18nCore = {
    create: create,
    factorLabel: factorLabel,
  };
})();
