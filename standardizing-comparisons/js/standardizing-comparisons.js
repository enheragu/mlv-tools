// Page of Standardizing Comparisons: the survival function of the selected models and, after each computation, the
// exceedance curves and the standard error. The numbers come from sampling-curves.js.
//
// The comparison core sends what is selected (`standardizing-comparisons:data-update`, also when the language or the
// theme change) and each start of a computation (`standardizing-comparisons:sim-start`).

document.addEventListener('DOMContentLoaded', function () {
  'use strict';

  const Curves = window.StandardizingCurves;
  const Legend = window.SharedChartLegend;
  const SIZES = Curves.SAMPLE_SIZES;
  const METHODS = ['analytical', 'bootstrap', 'montecarlo'];

  let snapshot = null;   // models, data, names, and colours on the page
  let sampled = null;    // the last computation: { selected, dataByModel, models, percentiles, exceedance, errors }
  let job = 0;

  const byId = id => document.getElementById(id);
  const t = key => window.StandardizingComparisonsI18n.getCopy()[key];
  const nameOf = model => snapshot.displayByModel[model] || model;
  const colorOf = model => snapshot.colorByModel[model];
  const methodName = method => ({ analytical: t('methodAnalytical'), bootstrap: 'Bootstrap', montecarlo: 'Monte Carlo' })[method];

  // What the curves need of the metric (see sampling-curves.js).
  function metricInfo() {
    const metric = window.StandardizingComparisonsToolConfig.presets[snapshot.preset].metrics[snapshot.metric];
    return { negated: !!metric.lowerIsBetter, family: metric.mcFamily || 'normal' };
  }

  // ── Lines and axes ────────────────────────────────────────────────────────

  function line(label, data, color, options) {
    return Object.assign({
      label,
      data,
      borderColor: color,
      backgroundColor: Legend.withAlpha(color, 0.4),
      borderWidth: 1.5,
      pointRadius: 0,
      tension: 0.2,
      order: 1,
    }, options);
  }

  // The average goes over the lines of the models, in the colour of the text.
  function averageLine(data) {
    return line(t('average'), data, Legend.getChartTheme().text, { borderWidth: 2.5, order: 0 });
  }

  // The legend of every chart is out of it (SharedChartLegend.renderLegend).
  function lineChart(canvas, labels, datasets, options, plugins) {
    return new Chart(canvas, {
      type: 'line',
      plugins: plugins || [],
      data: { labels, datasets },
      options: Legend.buildChartOptions(Object.assign({
        plugins: { legend: Legend.createLegendOptions({ display: false }) },
      }, options)),
    });
  }

  // Axis of the number of runs. The upper chart of a pair hides its numbers, which are under the lower one.
  function sizeScale(title, isUpper) {
    const scale = Legend.buildLinearScale(title, 1, SIZES.length);
    Object.assign(scale.ticks, {
      stepSize: context => (context.chart.width < 420 ? 2 : 1),
      maxRotation: 0,
      autoSkip: false,
      display: !isUpper,
    });
    if (isUpper) scale.border = { display: false };
    return scale;
  }

  const percent = curve => curve.map(v => (v === null ? null : +(v * 100).toFixed(2)));
  const rounded = curve => curve.map(v => (Number.isFinite(v) ? +v.toFixed(6) : null));
  const steps = curve => curve.map((v, i) => (i === 0 || v === null || curve[i - 1] === null ? null : +(v - curve[i - 1]).toFixed(6)));

  // ── Survival function ─────────────────────────────────────────────────────

  function survivalChart(canvas) {
    const [low, high] = shownPercentiles.get();
    const info = metricInfo();
    const percentiles = Array.from({ length: high - low + 1 }, (_, i) => low + i);
    const models = snapshot.selected.map(model => {
      const values = Curves.orientedValues(snapshot.dataByModel[model], info).sort((a, b) => a - b);
      return line(nameOf(model), Curves.computeSurvivalFittedNormal(values, info).slice(low, high + 1), colorOf(model), { borderWidth: 2, tension: 0.1 });
    });
    const hasCurves = models.some(({ data }) => data.some(Number.isFinite));
    Legend.setEmptyNote(canvas, hasCurves ? '' : t(models.length ? 'noValidData' : 'noModelsToPlot'));
    if (!hasCurves) return null;
    const reference = line(t('fittedReferenceLine'), percentiles.map(p => 100 - p), Legend.getChartTheme().text, {
      borderDash: [6, 4],
      tension: 0,
      order: 0,
    });
    return lineChart(canvas, percentiles, [reference, ...models], {
      scales: { x: Legend.buildLinearScale(t('percentile'), low, high), y: Legend.buildLinearScale(t('survival'), 0) },
    });
  }

  // ── Exceedance: of each model for one percentile, and of their average for all of them ────────────────────────────

  function exceedanceChart(canvas, method) {
    const p = Number(byId('sampling-percentile-slider').value);
    const curvesOf = m => sampled.models.map(model => sampled.exceedance[m][p][model]);
    // Both methods share the scale (up to the next multiple of 5), so that they can be compared by eye.
    const highest = Math.max(0, ...['bootstrap', 'montecarlo'].flatMap(m => curvesOf(m).flat()).filter(Number.isFinite));
    const yMax = highest ? Math.min(100, Math.ceil(highest * 20) * 5 + 5) : 100;
    const curves = curvesOf(method);
    const datasets = sampled.models.map((model, i) => line(nameOf(model), percent(curves[i]), colorOf(model)));
    return lineChart(canvas, SIZES, [...datasets, averageLine(percent(Curves.averageCurve(curves)))], {
      scales: { x: sizeScale(t('axisSampleSize')), y: Legend.buildLinearScale(t('axisExceedance'), 0, yMax) },
    });
  }

  function averageChart(canvas, method) {
    const palette = Legend.getDataPalette();
    const datasets = sampled.percentiles.map((p, i) => {
      const curves = sampled.models.map(model => sampled.exceedance[method][p][model]);
      return line('p' + p, percent(Curves.averageCurve(curves)), palette[i % palette.length]);
    });
    return lineChart(canvas, SIZES, datasets, {
      scales: { x: sizeScale(t('axisSampleSize')), y: Legend.buildLinearScale(t('axisAvgExceedance'), 0, 100) },
    });
  }

  // ── Standard error, and under it how much it falls with each new run ──────

  // The three methods share the scales, so that they can be compared by eye.
  function errorScales(param) {
    const curves = METHODS.flatMap(method => sampled.models.map(model => sampled.errors[method][model][param]));
    const falls = curves.flatMap(curve => curve.map((v, i) => v - curve[i - 1])).filter(Number.isFinite);
    return {
      highest: Math.ceil(Math.max(...curves.flat().filter(Number.isFinite)) * 1.1 * 1000) / 1000,
      steepest: Math.floor(Math.min(...falls) * 1.1 * 1000) / 1000,
    };
  }

  function errorCharts(upper, lower, param, method) {
    const { highest, steepest } = errorScales(param);
    const curves = sampled.models.map(model => sampled.errors[method][model][param]);
    const average = rounded(Curves.averageCurve(curves));
    const formula = param === 'mean' ? 'σ/√N' : 'σ/√(2(N−1))';
    const linesOf = change => [
      ...sampled.models.map((model, i) => line(nameOf(model), change(rounded(curves[i])), colorOf(model))),
      averageLine(change(average)),
    ];
    return joinedCharts([
      join => lineChart(upper, SIZES, linesOf(curve => curve), join({
        layoutPadding: { bottom: 0 },
        scales: { x: sizeScale('', true), y: Legend.buildLinearScale('SE (' + formula + ')', 0, highest) },
      }), [join.plugin]),
      join => lineChart(lower, SIZES, linesOf(steps), join({
        layoutPadding: { top: 0 },
        scales: { x: sizeScale('N'), y: Legend.buildLinearScale('ΔSE / ΔN', steepest, 0) },
      }), [join.plugin]),
    ]);
  }

  // Two charts one over the other that share the horizontal axis: a zoom in one moves the other, and their vertical axes
  // take the same width, so that the lines of one grid go on in the other.
  function joinedCharts([drawUpper, drawLower]) {
    const pair = [];
    let busy = false;
    const peerOf = chart => pair.find(other => other !== chart);

    function join(options) {
      options.scales.y.afterFit = axis => {
        axis.ownWidth = axis.width;
        const peer = peerOf(axis.chart);
        if (peer) axis.width = Math.max(axis.ownWidth, peer.scales.y.ownWidth);
      };
      return options;
    }
    join.plugin = {
      id: 'joinedCharts',
      afterUpdate(chart) {
        const peer = peerOf(chart);
        if (busy || !peer) return;
        const { x, y } = chart.scales;
        if (peer.scales.x.min === x.min && peer.scales.x.max === x.max && peer.scales.y.width === y.width) return;
        busy = true;
        Object.assign(peer.options.scales.x, { min: x.min, max: x.max });
        peer.update('none');
        busy = false;
      },
    };

    pair.push(drawUpper(join));
    pair.push(drawLower(join));
    pair[1].update('none');
    return pair;
  }

  // ── Charts of the page, and the windows that show them bigger ─────────────

  const chartWindow = window.SharedChartInteractions.createWindow('chart-modal-overlay');
  const pairWindow = window.SharedChartInteractions.createWindow('pair-modal-overlay');
  const drawn = {};   // group → its charts on the page

  function clearGroup(group) {
    (drawn[group] || []).forEach(chart => {
      window.SharedChartInteractions.detach(chart.canvas);
      chart.destroy();
    });
    drawn[group] = [];
  }

  // Draws the charts of a group with one legend for all of them. Each view has the `id` of its card, its `title`, and
  // `draw`, which the window uses too.
  function drawGroup(group, views) {
    clearGroup(group);
    drawn[group] = views.flatMap(view => {
      const charts = [].concat(view.draw(byId(view.id + '-canvas'), byId(view.id + '-second-canvas')) || []);
      charts.forEach(chart => window.SharedChartInteractions.attach({
        canvas: chart.canvas,
        getChart: () => chart,
        onActivate: () => openView(view),
        readonly: true,
      }));
      return charts;
    });
    Legend.renderLegend(byId(group + '-legend'), drawn[group]);
  }

  function openView(view) {
    byId('window-percentiles').classList.toggle('hidden', view.id !== 'survival');
    (view.isPair ? pairWindow : chartWindow).open(view);
  }

  const SURVIVAL = [{ id: 'survival', title: () => t('chartTitle'), draw: survivalChart, zoom: 'y' }];
  const EXCEEDANCE = ['bootstrap', 'montecarlo'].map(method => ({
    id: 'exceedance-' + method,
    title: () => methodName(method) + ' — ' + t('modalExceedance'),
    draw: canvas => exceedanceChart(canvas, method),
  }));
  const AVERAGE = ['bootstrap', 'montecarlo'].map(method => ({
    id: 'average-' + method,
    title: () => methodName(method) + ' — ' + t('modalAvgExceedance'),
    draw: canvas => averageChart(canvas, method),
  }));
  const ERRORS = {};
  ['mean', 'std'].forEach(param => {
    ERRORS[param] = METHODS.map(method => ({
      id: 'error-' + param + '-' + method,
      isPair: true,
      title: () => methodName(method) + ' — ' + t('modalStandardError') + ' (' + t(param === 'mean' ? 'samplingErrorTabMean' : 'samplingErrorTabStd') + ')',
      draw: (upper, lower) => errorCharts(upper, lower, param, method),
    }));
  });
  [SURVIVAL, EXCEEDANCE, AVERAGE, ERRORS.mean, ERRORS.std].flat().forEach(view => {
    byId('btn-expand-' + view.id).addEventListener('click', () => openView(view));
  });

  function drawSurvival() {
    drawGroup('survival', SURVIVAL);
  }

  function drawErrors() {
    if (!sampled || !sampled.errors) return;
    const param = byId('error-mean').classList.contains('hidden') ? 'std' : 'mean';
    drawGroup('error-' + param, ERRORS[param]);
  }

  function drawSampling() {
    if (!sampled) return;
    drawGroup('exceedance', EXCEEDANCE);
    drawGroup('average', AVERAGE);
    drawErrors();
  }

  // ── Settings that change what is drawn ────────────────────────────────────

  // The survival function shows a range of percentiles, set under the chart or in its window.
  function showPercentiles(low, high) {
    shownPercentiles.set(low, high);
    shownPercentilesInWindow.set(low, high);
    drawSurvival();
    chartWindow.redraw();
  }
  const shownPercentiles = window.SharedUiCore.bindRangeDouble('page-percentiles', showPercentiles);
  const shownPercentilesInWindow = window.SharedUiCore.bindRangeDouble('window-percentiles', showPercentiles);

  byId('sampling-percentile-slider').addEventListener('input', function () {
    byId('val-sampling-percentile-slider').textContent = this.value;
    drawGroup('exceedance', EXCEEDANCE);
  });

  window.SharedTabs.bind(byId('error-tabs'), { onSelect: drawErrors });

  // The two ends of the computed percentiles push each other. In the capture phase, to go before the core reads them.
  const lowest = byId('sampling-pmin-input');
  const highest = byId('sampling-pmax-input');
  lowest.addEventListener('change', () => {
    if (Number(lowest.value) >= Number(highest.value)) highest.value = Number(lowest.value) + 1;
  }, true);
  highest.addEventListener('change', () => {
    if (Number(highest.value) <= Number(lowest.value)) lowest.value = Number(highest.value) - 1;
  }, true);

  // ── Computation ───────────────────────────────────────────────────────────

  const nextTask = () => new Promise(resolve => { setTimeout(resolve, 0); });

  // Number of Monte Carlo simulations and Bootstrap resamples set in the simulation setup (the articles use 4e4).
  function readTrials(id) {
    const count = parseInt(byId(id).value, 10);
    return Number.isFinite(count) ? Math.max(200, Math.min(300000, count)) : 40000;
  }

  function showBlock(id, visible) {
    byId(id).classList.toggle('hidden', !visible);
  }

  // One model at a time, so that the page does not freeze. What is ready shows without waiting for the rest.
  async function compute() {
    const mine = ++job;
    const { selected, dataByModel } = snapshot;
    const info = metricInfo();
    const models = selected.filter(model => dataByModel[model].length > 1);
    const trials = { bootstrap: readTrials('bs-trials-input'), montecarlo: readTrials('mc-trials-input') };
    const [low, high] = [Number(lowest.value), Number(highest.value)];
    const percentiles = Array.from({ length: high - low + 1 }, (_, i) => low + i);

    sampled = null;
    ['exceedance', 'average', 'error-mean', 'error-std'].forEach(clearGroup);
    ['sampling-exceedance-block', 'sampling-avg-block', 'sampling-error-block'].forEach(id => showBlock(id, false));
    if (!models.length) return;

    const exceedance = { bootstrap: {}, montecarlo: {} };   // method → percentile → model → curve
    percentiles.forEach(p => { exceedance.bootstrap[p] = {}; exceedance.montecarlo[p] = {}; });
    for (const model of models) {
      const values = Curves.orientedValues(dataByModel[model], info);
      ['bootstrap', 'montecarlo'].forEach(method => {
        const curves = Curves.computeExceedanceCurves(values, percentiles, method, trials[method], info);
        percentiles.forEach(p => { exceedance[method][p][model] = curves[p]; });
      });
      await nextTask();
      if (mine !== job) return;   // another computation started meanwhile
    }

    const slider = byId('sampling-percentile-slider');
    Object.assign(slider, { min: low, max: high });   // the browser moves the value into the new limits
    byId('val-sampling-percentile-slider').textContent = slider.value;
    showBlock('sampling-exceedance-block', true);
    showBlock('sampling-avg-block', true);
    const result = sampled = { selected, dataByModel, models, percentiles, exceedance, errors: null };
    drawSampling();

    const errors = {};   // method → model → { mean, std }
    for (const method of METHODS) {
      errors[method] = {};
      for (const model of models) {
        const values = Curves.orientedValues(dataByModel[model], info);
        errors[method][model] = Curves.computeSamplingErrorCurves(values, method, trials[method], info);
        await nextTask();
        if (mine !== job) return;
      }
    }
    result.errors = errors;
    showBlock('sampling-error-block', true);
    drawErrors();
  }

  // ── What the comparison core sends ────────────────────────────────────────

  document.addEventListener('standardizing-comparisons:data-update', event => {
    snapshot = event.detail;
    drawSurvival();
    // The same models in another language or with the colours of the other theme. The others are computed again.
    if (sampled && sampled.dataByModel === snapshot.dataByModel && String(sampled.selected) === String(snapshot.selected)) drawSampling();
    chartWindow.redraw();
    pairWindow.redraw();
  });
  document.addEventListener('standardizing-comparisons:sim-start', event => {
    snapshot = event.detail;
    compute();
  });
});
