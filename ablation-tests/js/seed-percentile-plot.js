// Seed explorer of the ablation: the histogram of each condition, and on all of them the result of the same seed with
// its percentile. Only the cases whose table says the seed of each run have it.

(function () {
  'use strict';

  var cards = [];   // { chart, valueBySeed, sorted, badge }
  var seeds = [];

  function byId(id) {
    return document.getElementById(id);
  }

  function computeHistogram(values) {
    var nBins = 12;
    var min = Math.min.apply(null, values);
    var max = Math.max.apply(null, values);
    if (min === max) { min -= 0.5; max += 0.5; }
    var step = (max - min) / nBins;
    var bins = new Array(nBins).fill(0);
    var edges = [];
    for (var i = 0; i <= nBins; i++) edges.push(+(min + i * step).toFixed(6));
    values.forEach(function (v) {
      var idx = Math.floor((v - min) / step);
      if (idx >= nBins) idx = nBins - 1;
      if (idx < 0) idx = 0;
      bins[idx]++;
    });
    return { bins: bins, edges: edges };
  }

  // Percentile of a value among sorted ones. The ties count half.
  function percentileOf(sorted, value) {
    var count = 0;
    for (var i = 0; i < sorted.length; i++) {
      if (sorted[i] < value) count++;
      else if (sorted[i] === value) count += 0.5;
    }
    return (count / sorted.length) * 100;
  }

  // Vertical line on the result of the chosen seed, in the colour of the text of the page: the bars already have the
  // colours of the conditions.
  var seedLine = {
    id: 'seedLine',
    afterDraw: function (chart, _args, options) {
      if (!Number.isFinite(options.value)) return;
      var ctx = chart.ctx;
      var x = chart.scales.x.getPixelForValue(options.value);
      var area = chart.chartArea;
      ctx.save();
      ctx.strokeStyle = ctx.fillStyle = window.SharedChartLegend.getChartTheme().text;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(x, area.top);
      ctx.lineTo(x, area.bottom);
      ctx.stroke();
      ctx.restore();
    },
  };

  function createChart(canvas, values, color) {
    var legend = window.SharedChartLegend;
    var hist = computeHistogram(values);
    var min = hist.edges[0];
    var max = hist.edges[hist.edges.length - 1];
    return new Chart(canvas, {
      type: 'bar',
      plugins: [seedLine],
      data: {
        datasets: [{
          // Each bar is at the centre of its bin, on an axis of numbers.
          data: hist.bins.map(function (count, i) { return { x: (hist.edges[i] + hist.edges[i + 1]) / 2, y: count }; }),
          backgroundColor: legend.withAlpha(color, 0.4),
          borderColor: color,
          borderWidth: 1,
          grouped: false,
          barPercentage: 1,
          categoryPercentage: 1,
        }],
      },
      options: legend.buildChartOptions({
        scales: {
          // So small a chart only has room for the ends of its axis.
          x: legend.buildLinearScale('', min, max, {
            offset: false,
            afterBuildTicks: function (axis) { axis.ticks = [{ value: min }, { value: max }]; },
            ticks: { align: 'inner', callback: function (value) { return value.toFixed(2); } },
          }),
          y: { display: false },
        },
        plugins: { legend: { display: false } },
      }),
    });
  }

  function showSeed(position) {
    var seed = seeds[position];
    byId('seed-index-slider').value = String(position + 1);
    byId('seed-index-label-value').textContent = String(position + 1);
    byId('seed-id-value').textContent = seed;
    cards.forEach(function (card) {
      var value = card.valueBySeed[seed];
      card.badge.textContent = Number.isFinite(value) ? 'P' + Math.round(percentileOf(card.sorted, value)) : '';
      card.chart.options.plugins.seedLine = { value: value };
      card.chart.update('none');
    });
  }

  function render(snapshot) {
    var bySeed = snapshot.seedDataByModel || {};
    var models = snapshot.selected.filter(function (model) { return (bySeed[model] || []).length; });
    var hasSeeds = Object.keys(bySeed).length > 0;
    var container = byId('seed-percentile-container');

    cards.forEach(function (card) { card.chart.destroy(); });
    cards = [];
    container.replaceChildren();
    byId('seed-percentile-block').classList.toggle('hidden', !snapshot.selected.length);
    byId('seed-percentile-tool').classList.toggle('hidden', !hasSeeds);
    byId('seed-percentile-none').classList.toggle('hidden', hasSeeds);
    if (!models.length) return;

    seeds = bySeed[models[0]].map(function (run) { return run.seed; });   // the same for all of them
    cards = models.map(function (model) {
      var values = bySeed[model].map(function (run) { return run.value; });
      var valueBySeed = {};
      bySeed[model].forEach(function (run) { valueBySeed[run.seed] = run.value; });
      var card = window.StatMlvaUiCore.createPlotCard({
        title: snapshot.displayByModel[model],
        isName: true,
        className: 'seed-percentile-mini',
      });
      var badge = document.createElement('span');
      badge.className = 'seed-pct-badge';
      card.headline.append(badge);
      container.append(card.root);
      return {
        chart: createChart(card.canvas, values, snapshot.colorByModel[model]),
        valueBySeed: valueBySeed,
        sorted: values.slice().sort(function (a, b) { return a - b; }),
        badge: badge,
      };
    });

    var slider = byId('seed-index-slider');
    slider.max = String(seeds.length);
    showSeed(Math.min(Number(slider.value), seeds.length) - 1);
  }

  byId('seed-index-slider').addEventListener('input', function (event) { showSeed(Number(event.target.value) - 1); });
  document.addEventListener('ablation-tests:data-update', function (event) { render(event.detail); });
})();
