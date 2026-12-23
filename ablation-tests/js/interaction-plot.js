// Interaction plots of the ablation: the mean of the metric for each level of a factor, with one line per level of
// another. There is one per ordered pair of factors, and lines that are not parallel mean that the factors interact.

(function () {
  'use strict';

  var charts = [];
  var chartWindow = window.SharedChartInteractions.createWindow('chart-modal-overlay');

  function getCopy() {
    return window.AblationTestsI18n.getCopy();
  }

  function factorName(field) {
    return window.StatMlvaComparisonI18nCore.factorLabel(getCopy(), field);
  }

  function plotTitle(plot) {
    return factorName(plot.lineFactor) + ' vs. ' + factorName(plot.xFactor);
  }

  // Build interaction data: for factors [A, B], compute mean(metric) for each (A_level, B_level)
  function buildInteractionData(snapshot) {
    if (!snapshot.conditionMeta) return [];   // the data have not arrived yet
    var factors = snapshot.conditionMeta.factor_order;
    var modelFactors = snapshot.conditionMeta.model_factors;
    var dataByModel = snapshot.dataByModel;
    var selected = snapshot.selected;

    // Collect all unique values per factor
    var factorLevels = {};
    factors.forEach(function (f) { factorLevels[f] = []; });

    selected.forEach(function (model) {
      var mf = modelFactors[model];
      if (!mf) return;
      factors.forEach(function (f) {
        var val = String(mf[f] || '');
        if (val && factorLevels[f].indexOf(val) === -1) factorLevels[f].push(val);
      });
    });

    // Sort factor levels (numeric-aware)
    factors.forEach(function (f) {
      factorLevels[f].sort(function (a, b) {
        var na = parseFloat(a), nb = parseFloat(b);
        if (!isNaN(na) && !isNaN(nb)) return na - nb;
        return a.localeCompare(b);
      });
    });

    // Compute mean per (factor_i_level, factor_j_level) combination
    // For each pair of factors, create a plot
    var plots = [];
    for (var i = 0; i < factors.length; i++) {
      for (var j = 0; j < factors.length; j++) {
        if (i === j) continue;
        var xFactor = factors[i]; // X axis
        var lineFactor = factors[j]; // One line per level of this factor
        var xLevels = factorLevels[xFactor];
        var lineLevels = factorLevels[lineFactor];

        // Group data: meanGrid[lineLevel][xLevel] = mean
        var meanGrid = {};
        var countGrid = {};
        lineLevels.forEach(function (ll) {
          meanGrid[ll] = {};
          countGrid[ll] = {};
          xLevels.forEach(function (xl) {
            meanGrid[ll][xl] = 0;
            countGrid[ll][xl] = 0;
          });
        });

        selected.forEach(function (model) {
          var mf = modelFactors[model];
          if (!mf) return;
          var xVal = String(mf[xFactor] || '');
          var lineVal = String(mf[lineFactor] || '');
          if (!xVal || !lineVal) return;
          var data = dataByModel[model];
          if (!Array.isArray(data) || !data.length) return;
          var mean = data.reduce(function (a, b) { return a + b; }, 0) / data.length;
          if (meanGrid[lineVal] && meanGrid[lineVal].hasOwnProperty(xVal)) {
            meanGrid[lineVal][xVal] += mean;
            countGrid[lineVal][xVal] += 1;
          }
        });

        // Finalize means
        lineLevels.forEach(function (ll) {
          xLevels.forEach(function (xl) {
            var c = countGrid[ll][xl];
            meanGrid[ll][xl] = c > 0 ? meanGrid[ll][xl] / c : null;
          });
        });

        plots.push({
          xFactor: xFactor,
          lineFactor: lineFactor,
          xLevels: xLevels,
          lineLevels: lineLevels,
          meanGrid: meanGrid,
        });
      }
    }
    return plots;
  }

  function createChart(canvas, plot) {
    var legend = window.SharedChartLegend;
    var palette = legend.getDataPalette();
    var datasets = plot.lineLevels.map(function (level, index) {
      var color = palette[index % palette.length];
      return {
        label: factorName(plot.lineFactor) + ' = ' + level,
        data: plot.xLevels.map(function (xLevel) {
          var value = plot.meanGrid[level][xLevel];
          return value === null ? null : +value.toFixed(6);
        }),
        borderColor: color,
        backgroundColor: legend.withAlpha(color, 0.4),
        pointRadius: 4,
        pointHoverRadius: 6,
        borderWidth: 2,
      };
    });

    var values = datasets.flatMap(function (dataset) { return dataset.data; }).filter(Number.isFinite);
    var yMin = values.length ? Math.floor(Math.min.apply(null, values) * 1000) / 1000 : 0;
    var yMax = values.length ? Math.ceil(Math.max.apply(null, values) * 1000) / 1000 : 1;
    var margin = (yMax - yMin) * 0.1 || 0.01;

    return new Chart(canvas, {
      type: 'line',
      data: { labels: plot.xLevels, datasets: datasets },
      options: legend.buildChartOptions({
        scales: {
          x: legend.buildCategoryScale(factorName(plot.xFactor)),
          y: legend.buildLinearScale(getCopy().interactionMeanAxis, +(yMin - margin).toFixed(6), +(yMax + margin).toFixed(6)),
        },
        plugins: { legend: legend.createLegendOptions() },
      }),
    });
  }

  function render(snapshot) {
    var plots = buildInteractionData(snapshot);
    var container = document.getElementById('interaction-plot-container');
    document.getElementById('interaction-plot-block').classList.toggle('hidden', !plots.length);

    charts.forEach(function (chart) { chart.destroy(); });
    container.replaceChildren();
    charts = plots.map(function (plot) {
      var card = window.StatMlvaUiCore.createPlotCard({
        title: plotTitle(plot),
        expandLabel: getCopy().expand,
        onExpand: function () {
          chartWindow.open({
            title: function () { return plotTitle(plot); },
            draw: function (canvas) { return createChart(canvas, plot); },
            zoom: 'y',
          });
        },
      });
      container.append(card.root);
      var chart = createChart(card.canvas, plot);
      window.SharedChartLegend.renderLegend(card.legend, chart);
      return chart;
    });
  }

  document.addEventListener('ablation-tests:data-update', function (event) { render(event.detail); });
})();
