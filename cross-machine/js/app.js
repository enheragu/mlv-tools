/*
 * Replication Across Machines: the cross-machine studies of the articles, from the per-trial
 * data exported to raw_data (format: docs/projects/MLV_CROSS_MACHINE_FORMAT_2026-11.md).
 * Statistics live in stats.js; this file renders the views.
 */
(function () {
  var S = window.CrossMachineStats;

  var PRESETS = [
    { id: 'mnist', file: '../raw_data/mnist_gpu_cells.json', unitsKey: 'unitsCells' },
    { id: 'cpc18stable', file: '../raw_data/cpc18_machines.json', unitsKey: 'unitsMachines' },
    { id: 'cpc18fragile', file: '../raw_data/cpc18_machines_fragile.json', unitsKey: 'unitsPaths' }
  ];
  // Condition shown first: the main CNN of 06, and the condition of 08 Table D.4 and Figure D.1.
  var DEFAULT_CONDITION = { mnist: 'CNN_14L', cpc18stable: 'BourginMLP', cpc18fragile: 'BourginMLP_B32_L0_001' };
  // Bootstrap CI of P10 as in 08 (17_article_tables.py:49): 5000 resamples.
  var CI_RESAMPLES = 5000;
  var CI_SEED = 20260522;

  var state = {
    preset: 'mnist',
    lang: 'en',
    data: {},
    condition: null,
    selected: new Set(),
    reference: null,
    matrixMode: 'spearman',
    scatterX: null,
    scatterY: null,
    transfer: {},
    cache: {}
  };
  var charts = {};         // charts of the page: runs, scatter, and shift
  var chartWindow = null;
  var shell = null;

  // ============================================================
  // HELPERS
  // ============================================================

  function $(id) { return document.getElementById(id); }

  function copy() {
    return window.CrossMachineI18n.getCopy(state.lang);
  }

  // Loading of the study and progress of the bootstrap. Both follow the language of the page.
  function sayStatus(key, value) {
    var text = copy()[key];
    return typeof text === 'function' ? text(value) : text;
  }
  var status = window.SharedSimStatus.create('xm-status', sayStatus);
  var transferStatus = window.SharedSimStatus.create('transfer-status', sayStatus);

  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  function esc(text) {
    return String(text == null ? '' : text).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function fmt(v, d) {
    return Number.isFinite(v) ? v.toFixed(d) : '—';
  }

  function fmtSigned(v, d) {
    return Number.isFinite(v) ? (v > 0 ? '+' : '') + v.toFixed(d) : '—';
  }

  // Largest absolute differences: rounding-level values in scientific notation.
  function fmtDiff(v) {
    if (!Number.isFinite(v)) return '—';
    if (v === 0) return '0';
    return v < 1e-3 ? v.toExponential(1) : v.toFixed(3);
  }

  function fmtP(p) {
    if (!Number.isFinite(p)) return '—';
    return p < 0.001 ? '< 0.001' : p.toFixed(3);
  }

  function setText(id, value) {
    $(id).textContent = value;
  }

  function toggle(id, visible) {
    $(id).classList.toggle('hidden', !visible);
  }

  function data() { return state.data[state.preset] || null; }

  function isMnist() { var d = data(); return !!d && d.study === 'mnist_gpu'; }

  function isFragile() { var d = data(); return !!d && d.configuration === 'fragile'; }

  function metric() { return data().metric; }

  function tail() { return metric().tail; }

  function tailLabel() { return 'P' + tail().percentile; }

  // Axis title of the metric, translated when the i18n file has it (axisAccuracy, axisMse).
  function metricAxis() {
    var m = metric();
    return copy()['axis' + cap(m.key)] || (m.label + ' (' + m.unit + ')');
  }

  function seedText(seed) {
    return Array.isArray(seed) ? seed.join(' / ') : String(seed);
  }

  function currentCondition() {
    var d = data();
    if (!d) return null;
    var wanted = state.condition || DEFAULT_CONDITION[state.preset];
    for (var i = 0; i < d.conditions.length; i += 1) {
      if (d.conditions[i].id === wanted) return d.conditions[i];
    }
    return d.conditions[0];
  }

  function unitMeta(id) {
    var d = data();
    for (var i = 0; i < (d.units || []).length; i += 1) {
      if (d.units[i].id === id) return d.units[i];
    }
    return { id: id, label: id };
  }

  // "11th Gen Intel(R) Core(TM) i7-11700 @ 2.50GHz" -> "Intel Core i7-11700"
  function shortCpu(name) {
    return String(name || '').replace(/\((R|TM)\)/g, '').replace(/^\d+th Gen /, '').replace(/ CPU\b/, '').replace(/ @.*$/, '').trim();
  }

  function unitTitle(meta) {
    var c = copy();
    var parts = [shortCpu(meta.cpu_model), meta.run_tier && (c.tierLabel + ' ' + meta.run_tier), meta.blas_dispatch && (c.dispatchLabel + ' ' + meta.blas_dispatch)];
    return parts.filter(Boolean).join(' · ');
  }

  // Units of the analysis: cells or machines, or arithmetic paths when the study groups its
  // machines (08: machines of a path agree bit for bit, so the comparisons are between paths).
  function viewOf(condition) {
    var d = data();
    if (d.groups && d.groups.length) {
      var values = S.collapseGroups(condition, d.groups, 'values');
      var finals = condition.final_group ? S.collapseGroups(condition, d.groups, 'final_group') : null;
      return {
        units: d.groups.filter(function (g) { return values[g.id]; }).map(function (g) {
          var label = (copy().groupLabels || {})[g.id] || g.label;
          return { id: g.id, short: g.id, label: label, title: label };
        }),
        values: values,
        finals: finals,
        reference: d.reference
      };
    }
    return {
      units: condition.units.map(function (id) {
        var meta = unitMeta(id);
        // The GPU cells bring their description in the label; for the CPUs it is the processor.
        var label = meta.label && meta.label !== id ? meta.label : [id, shortCpu(meta.cpu_model)].filter(Boolean).join(' · ');
        return { id: id, short: id, label: label, title: [id, unitTitle(meta)].filter(Boolean).join(' · ') };
      }),
      values: condition.values,
      finals: condition.final_group,
      reference: condition.reference || d.reference || condition.units[0]
    };
  }

  function unitById(view, id) {
    for (var i = 0; i < view.units.length; i += 1) if (view.units[i].id === id) return view.units[i];
    return { id: id, short: id, label: id, title: id };
  }

  function selectedIds(view) {
    return view.units.map(function (u) { return u.id; }).filter(function (id) { return state.selected.has(id); });
  }

  function paired(condition, view, ids) {
    return S.commonColumns(condition, ids, view.values);
  }

  function cached(key, fn) {
    if (!(key in state.cache)) state.cache[key] = fn();
    return state.cache[key];
  }

  function tailCi(key, x) {
    return cached('ci|' + key, function () { return S.lognormalTailCi(x, tail(), CI_RESAMPLES, CI_SEED); });
  }

  // Colour of a unit: by its position in the study, so it is the same in every view and with any selection.
  function unitColor(view, id) {
    var palette = window.SharedChartLegend.getDataPalette();
    var index = view.units.findIndex(function (u) { return u.id === id; });
    return palette[Math.max(0, index) % palette.length];
  }

  function withSwatch(view, id, text) {
    return '<span class="mlva-model-with-swatch"><span class="mlva-model-swatch" style="--swatch-color:' + unitColor(view, id) +
      ';"></span><span>' + esc(text) + '</span></span>';
  }

  function withAlpha(c, a) {
    return window.SharedChartLegend.withAlpha(c, a);
  }

  // ============================================================
  // DATA LOADING
  // ============================================================

  function presetConfig(id) {
    for (var i = 0; i < PRESETS.length; i += 1) if (PRESETS[i].id === id) return PRESETS[i];
    return PRESETS[0];
  }

  function loadPreset(id) {
    if (state.data[id]) return Promise.resolve(state.data[id]);
    return fetch(presetConfig(id).file, { cache: 'no-cache' }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (json) {
      state.data[id] = json;
      return json;
    });
  }

  function selectPreset(id) {
    state.preset = id;
    state.condition = null;
    state.selected = new Set();
    state.reference = null;
    state.scatterX = state.scatterY = null;
    state.matrixMode = 'spearman';
    shell.applyLanguage();
    status.clear();
    if (state.data[id]) return;
    status.show('loading', null, { busy: true });
    toggle('xm-main', false);
    toggle('results-section', false);
    loadPreset(id).then(function () {
      if (state.preset !== id) return;
      status.clear();
      shell.applyLanguage();
    }).catch(function (err) {
      console.error('[CrossMachine] ' + presetConfig(id).file + ': ' + err.message);
      if (state.preset === id) status.show('loadError', null, { type: 'error' });
    });
  }

  // ============================================================
  // CONTROLS
  // ============================================================

  function renderPresetTabs() {
    var c = copy();
    StatMlvaUiCore.renderTabButtons({
      root: $('preset-tabs'),
      active: state.preset,
      attrName: 'data-preset',
      className: 'shared-tab',
      items: PRESETS.map(function (p) { return { id: p.id, label: c['preset' + cap(p.id)] }; }),
      onSelect: function (id) { if (id !== state.preset) selectPreset(id); }
    });
  }

  function renderContext() {
    var c = copy();
    $('case-context-note').innerHTML = c['caseContext' + cap(state.preset)];
    toggle('fragile-note', state.preset === 'cpc18fragile');
    setText('units-label', c[presetConfig(state.preset).unitsKey]);
  }

  function ensureSelection(view) {
    var ids = view.units.map(function (u) { return u.id; });
    var keep = new Set(ids.filter(function (id) { return state.selected.has(id); }));
    state.selected = keep.size ? keep : new Set(ids);
    if (ids.indexOf(state.reference) === -1) {
      state.reference = ids.indexOf(view.reference) !== -1 ? view.reference : ids[0];
      // A new reference starts selected, as when it is chosen in the list.
      state.selected.add(state.reference);
    }
  }

  function renderConditionTabs() {
    StatMlvaUiCore.renderTabButtons({
      root: $('condition-tabs'),
      active: state.condition,
      attrName: 'data-condition',
      className: 'shared-tab',
      items: data().conditions.map(function (c) { return { id: c.id, label: c.label || c.id }; }),
      onSelect: function (id) {
        if (id === state.condition) return;
        state.condition = id;
        state.scatterX = state.scatterY = null;
        renderData();
      }
    });
  }

  function renderUnitList(condition, view) {
    var statsBy = {}, names = {}, titles = {};
    view.units.forEach(function (u) {
      var x = (view.values[u.id] || []).filter(function (v) { return v !== null; });
      statsBy[u.id] = { mean: S.mean(x), std: S.sd(x, 1), n: x.length };
      names[u.id] = u.label;
      titles[u.id] = u.title;
    });
    StatMlvaUiCore.renderModelChecklist({
      root: $('unit-list'),
      orderedModels: view.units.map(function (u) { return u.id; }),
      selectedSet: state.selected,
      statsByModel: statsBy,
      displayNameByModel: names,
      titleByModel: titles,
      formatMetric: function (v) { return fmt(v, 3); },
      onToggle: function (id, on) {
        if (on) state.selected.add(id); else state.selected.delete(id);
        renderSelection();
      }
    });
  }

  function renderReferenceSelect(view) {
    $('reference-select').innerHTML = view.units.map(function (u) {
      return '<option value="' + esc(u.id) + '"' + (u.id === state.reference ? ' selected' : '') + '>' + esc(u.label) + '</option>';
    }).join('');
  }

  // ============================================================
  // VIEWS OF THE SELECTED CONDITION
  // ============================================================

  // Each chart is drawn here with what is selected, both in its card and in the window.
  var DRAW = { runs: drawRuns, scatter: drawScatter, shift: drawShift };

  function renderChart(key) {
    if (charts[key]) charts[key].destroy();
    charts[key] = DRAW[key]($(key + '-canvas'));
    window.SharedChartLegend.renderLegend($(key + '-legend'), charts[key]);
  }

  // Fitted curve of the family of each article: normal for MNIST (06), lognormal for CPC18 (08).
  function drawRuns(canvas) {
    var c = copy();
    var view = viewOf(currentCondition());
    var ids = selectedIds(view);
    var lognormal = tail().fit === 'lognormal';
    return SharedHistogramNormalChart.createContinuousHistogramChart({
      canvas: canvas,
      series: ids.map(function (id) {
        return { values: view.values[id].filter(function (v) { return v !== null; }), label: unitById(view, id).short, color: unitColor(view, id) };
      }),
      fit: lognormal ? 'lognormal' : 'normal',
      normalLabel: lognormal ? c.lognormalLegendLabel : c.normalLegendLabel,
      xTitle: metricAxis(),
      yTitle: c.countLabel,
      outOfViewNote: c.outOfViewNote,
      rangeMode: 'sigma',
      sigmaExtent: 2.5
    });
  }

  function renderSummary(condition, view, ids) {
    var c = copy();
    var lognormal = tail().fit === 'lognormal';
    setText('summary-note', isMnist() ? c.summaryNoteMnist : c.summaryNoteCpc18);
    var pc = paired(condition, view, ids);
    var head = '<thead><tr><th scope="col">' + esc(c.colUnit) + '</th><th scope="col">' + esc(c.colN) + '</th><th scope="col">' +
      esc(c.colMean) + '</th><th scope="col">' + esc(c.colMedian) + '</th><th scope="col">' + esc(c.colSd) + '</th><th scope="col">' +
      esc(tailLabel()) + '</th>' + (lognormal ? '<th scope="col">' + esc(c.colTailCi) + '</th>' : '') + '<th scope="col">' +
      esc(c.colBest) + '</th><th scope="col">' + esc(c.colBestSeed) + '</th></tr></thead>';
    var selKey = state.preset + '|' + condition.id + '|' + ids.join(',');
    var rows = ids.map(function (id, k) {
      var x = pc.columns[k];
      if (!x.length) return '';
      var bi = S.argBest(x, metric().lowerIsBetter);
      var ci = lognormal ? tailCi(selKey + '|' + id, x) : null;
      var u = unitById(view, id);
      return '<tr><th scope="row" title="' + esc(u.title) + '">' + withSwatch(view, id, u.label) + '</th><td>' + x.length + '</td><td>' +
        fmt(S.mean(x), 3) + '</td><td>' + fmt(S.median(x), 3) + '</td><td>' + fmt(S.sd(x, 1), 3) + '</td><td>' +
        fmt(S.tailStat(x, tail()), 3) + '</td>' + (ci ? '<td>[' + fmt(ci[0], 3) + '–' + fmt(ci[1], 3) + ']</td>' : '') +
        '<td>' + fmt(x[bi], 3) + '</td><td>' + esc(seedText(condition.seeds[pc.index[bi]])) + '</td></tr>';
    }).join('');
    $('summary-table').innerHTML = head + '<tbody>' + rows + '</tbody>';
  }

  function matrixModes() {
    if (state.preset === 'cpc18stable') return ['spearman', 'inverted', 'maxdiff'];
    return ['spearman', 'inverted', 'identical'];
  }

  function renderMatrix(condition, view, ids) {
    var c = copy();
    var modes = matrixModes();
    if (modes.indexOf(state.matrixMode) === -1) state.matrixMode = modes[0];
    var labels = { spearman: c.modeSpearman, inverted: c.modeInverted, identical: c.modeIdentical, maxdiff: c.modeMaxDiff };
    $('matrix-modes').innerHTML = modes.map(function (m) {
      return '<button type="button" class="btn-ghost" data-value="' + m + '" aria-pressed="' + (m === state.matrixMode) + '">' + esc(labels[m]) + '</button>';
    }).join('');
    var notes = {
      spearman: c.noteSpearman,
      inverted: isMnist() ? c.noteInvertedMnist : c.noteInvertedCpc18,
      identical: isMnist() ? c.noteIdenticalMnist : c.noteIdenticalFragile,
      maxdiff: c.noteMaxDiff
    };
    setText('matrix-note', notes[state.matrixMode]);
    var head = '<thead><tr><th scope="col"></th>' + ids.map(function (id) {
      var u = unitById(view, id);
      return '<th scope="col" title="' + esc(u.label) + '">' + esc(u.short) + '</th>';
    }).join('') + '</tr></thead>';
    var body = ids.map(function (a) {
      var ua = unitById(view, a);
      return '<tr><th scope="row" title="' + esc(ua.label) + '">' + esc(ua.short) + '</th>' + ids.map(function (b) {
        if (a === b) return '<td class="xm-diag">—</td>';
        var cell = matrixCell(condition, view, a, b);
        return '<td style="--xm-shade:' + cell.shade.toFixed(3) + '" title="N = ' + cell.n + '">' + cell.text + '</td>';
      }).join('') + '</tr>';
    }).join('');
    $('matrix-table').innerHTML = head + '<tbody>' + body + '</tbody>';
  }

  function matrixCell(condition, view, a, b) {
    var mode = state.matrixMode;
    var symmetric = mode !== 'inverted' || isMnist();
    var key = 'mx|' + state.preset + '|' + condition.id + '|' + mode + '|' + (symmetric && a > b ? b + '|' + a : a + '|' + b);
    return cached(key, function () {
      var pc = paired(condition, view, [a, b]);
      var x = pc.columns[0], y = pc.columns[1];
      if (mode === 'spearman') {
        var r = S.spearman(x, y);
        return { text: fmt(r, 2), shade: Math.max(0, r), n: x.length };
      }
      if (mode === 'inverted') {
        var v = isMnist() ? S.inversionsExcludingTies(x, y) : S.inversionsAllPairs(x, y).close10;
        return { text: fmt(v, 1), shade: Math.min(1, v / 50), n: x.length };
      }
      if (mode === 'maxdiff') {
        var md = 0;
        for (var i = 0; i < x.length; i += 1) md = Math.max(md, Math.abs(x[i] - y[i]));
        return { text: fmtDiff(md), shade: 0, n: x.length };
      }
      var fa = view.finals && view.finals[a], fb = view.finals && view.finals[b];
      if (!fa || !fb) return { text: '—', shade: 0, n: 0 };
      var same = 0, tot = 0;
      for (var j = 0; j < condition.seeds.length; j += 1) {
        if (fa[j] === null || fb[j] === null || fa[j] === undefined || fb[j] === undefined) continue;
        tot += 1;
        if (fa[j] === fb[j]) same += 1;
      }
      var text = isMnist() ? same + '/' + tot : fmt(tot ? 100 * same / tot : NaN, 2) + '%';
      return { text: text, shade: tot ? same / tot : 0, n: tot };
    });
  }

  function renderShares(condition, view, ids) {
    toggle('shares-block', isMnist());
    if (!isMnist()) return;
    var sh = S.varianceShares06(paired(condition, view, ids).columns);
    setText('shares-text', copy().sharesText({ seed: fmt(sh.seed, 1), cell: fmt(sh.cell, 1), interaction: fmt(sh.interaction, 1) }));
  }

  function renderScatterSelects(view, ids) {
    if (ids.indexOf(state.scatterX) === -1) state.scatterX = ids.indexOf(state.reference) !== -1 ? state.reference : ids[0];
    if (ids.indexOf(state.scatterY) === -1 || state.scatterY === state.scatterX) {
      state.scatterY = ids.filter(function (id) { return id !== state.scatterX; })[0] || state.scatterX;
    }
    ['scatter-x', 'scatter-y'].forEach(function (selId) {
      var current = selId === 'scatter-x' ? state.scatterX : state.scatterY;
      $(selId).innerHTML = ids.map(function (id) {
        return '<option value="' + esc(id) + '"' + (id === current ? ' selected' : '') + '>' + esc(unitById(view, id).short) + '</option>';
      }).join('');
    });
  }

  function drawScatter(canvas) {
    var condition = currentCondition();
    var view = viewOf(condition);
    var cl = window.SharedChartLegend;
    var colors = cl.getDataColors();
    var pc = paired(condition, view, [state.scatterX, state.scatterY]);
    var x = pc.columns[0], y = pc.columns[1];
    var points = x.map(function (v, i) { return { x: v, y: y[i] }; });
    var lo = Math.min(S.percentile(x, 0.5), S.percentile(y, 0.5));
    var hi = Math.max(S.percentile(x, 99.5), S.percentile(y, 99.5));
    var unitLabel = ' (' + metric().unit + ')';
    return new Chart(canvas, {
      type: 'scatter',
      data: {
        datasets: [
          { label: copy().colSeeds, data: points, backgroundColor: withAlpha(colors.blue, 0.35), borderColor: withAlpha(colors.blue, 0.6), pointRadius: 2.5 },
          { type: 'line', label: 'y = x', data: [{ x: lo, y: lo }, { x: hi, y: hi }], borderColor: colors.gray, borderDash: [6, 4], borderWidth: 1.5, pointRadius: 0 }
        ]
      },
      options: cl.buildChartOptions({
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        scales: {
          x: cl.buildLinearScale(unitById(view, state.scatterX).short + unitLabel, lo, hi),
          y: cl.buildLinearScale(unitById(view, state.scatterY).short + unitLabel, lo, hi)
        },
        plugins: { legend: cl.createLegendOptions({ display: false }) }
      })
    });
  }

  // 08 Figure D.1 (right): change of P10 and of the best run against the reference, with the
  // half-width of the reference P10 CI as a band.
  function shiftRows(condition, view, ids) {
    var others = ids.filter(function (id) { return id !== state.reference; });
    var all = [state.reference].concat(others);
    var pc = paired(condition, view, all);
    var r = pc.columns[0];
    var t0 = S.tailStat(r, tail());
    var b0 = r[S.argBest(r, metric().lowerIsBetter)];
    var ci = tailCi(state.preset + '|' + condition.id + '|' + all.join(',') + '|ref', r);
    return {
      half: 100 * (ci[1] - ci[0]) / 2 / t0,
      rows: others.map(function (id, k) {
        var x = pc.columns[k + 1];
        return {
          id: id,
          tail: 100 * (S.tailStat(x, tail()) / t0 - 1),
          best: 100 * (x[S.argBest(x, metric().lowerIsBetter)] / b0 - 1)
        };
      })
    };
  }

  function drawShift(canvas) {
    var condition = currentCondition();
    var view = viewOf(condition);
    var c = copy();
    var cl = window.SharedChartLegend;
    var colors = cl.getDataColors();
    var sr = shiftRows(condition, view, selectedIds(view));
    var labels = sr.rows.map(function (r) { return unitById(view, r.id).short; });
    // One edge of the band. Both go from side to side of the chart, on an axis of their own that is not shown.
    var edge = function (sign, fill) {
      return {
        label: c.shiftBand, data: [{ x: 0, y: sign * sr.half }, { x: 1, y: sign * sr.half }], xAxisID: 'band', fill: fill,
        borderColor: withAlpha(colors.gray, 0.4), backgroundColor: withAlpha(colors.gray, 0.15), borderWidth: 1, pointRadius: 0, pointHitRadius: 0
      };
    };
    return new Chart(canvas, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          edge(1, '+1'),
          edge(-1, false),
          { label: c.shiftTail, data: sr.rows.map(function (r) { return r.tail; }), showLine: false, pointRadius: 5, pointHoverRadius: 6, borderColor: colors.blue, backgroundColor: colors.blue },
          // Hollow and larger, to be seen when both changes are the same.
          { label: c.shiftBest, data: sr.rows.map(function (r) { return r.best; }), showLine: false, pointRadius: 9, pointHoverRadius: 10, pointStyle: 'rectRot', borderWidth: 2, borderColor: colors.yellow, backgroundColor: 'transparent' }
        ]
      },
      options: cl.buildChartOptions({
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        scales: {
          // With offset, the first and the last unit keep away from the edges, where their markers were cut.
          x: cl.buildCategoryScale('', { offset: true, title: { display: false } }),
          y: cl.buildLinearScale(c.shiftAxis),
          band: { type: 'linear', display: false, min: 0, max: 1 }
        },
        plugins: {
          legend: cl.createLegendOptions({
            display: false,
            // The band has two lines, the upper one and the lower one, and only one entry.
            onClick: function (_event, item, legend) {
              var show = !legend.chart.isDatasetVisible(item.datasetIndex);
              (item.datasetIndex === 0 ? [0, 1] : [item.datasetIndex]).forEach(function (index) {
                legend.chart.setDatasetVisibility(index, show);
              });
              legend.chart.update();
            },
            labels: {
              filter: function (item) { return item.datasetIndex !== 1; },
              // The mark of each entry is the one of its series.
              generateLabels: function (chart) {
                return Chart.defaults.plugins.legend.labels.generateLabels(chart).map(function (item) {
                  item.pointStyle = ['rect', 'rect', 'circle', 'rectRot'][item.datasetIndex];
                  return item;
                });
              }
            }
          }),
          tooltip: cl.createTooltipLabelOptions({ decimals: 2, valueSuffix: '%' })
        }
      })
    });
  }

  // 08 Appendix D, per-seed results: each unit against the reference on their common seeds.
  function renderPerSeed(condition, view, ids) {
    var show = !isMnist();
    toggle('perseed-block', show);
    if (!show) return;
    var c = copy();
    var others = ids.filter(function (id) { return id !== state.reference; });
    var groups = [
      { cols: [c.colUnit, c.colN] },
      { title: c.groupDiff, cols: [c.colMaxDiff, c.colSdDiff] },
      { title: c.groupOrder, cols: [c.modeSpearman, c.colInteraction, c.colClose10] },
      { title: c.groupShift, cols: [c.colShift, c.colShiftPct, c.colWilcoxon, c.colPairedT, c.colCi90] },
      { title: c.groupEquivalent, cols: ['δ\u00a0=\u00a00.05', 'δ\u00a0=\u00a00.10'] }
    ];
    var head = '<thead><tr>' + groups.map(function (g) {
      return g.title
        ? '<th class="shared-th-cap shared-th-cap--edge-right" colspan="' + g.cols.length + '" scope="colgroup">' + esc(g.title) + '</th>'
        : '<th class="shared-th-ghost" colspan="' + g.cols.length + '" aria-hidden="true"></th>';
    }).join('') + '</tr>' + headCells([].concat.apply([], groups.map(function (g) { return g.cols; }))) + '</thead>';
    var rows = others.map(function (id) {
      var r = cached('ps|' + state.preset + '|' + condition.id + '|' + state.reference + '|' + id, function () {
        var pc = paired(condition, view, [state.reference, id]);
        var ref = pc.columns[0], x = pc.columns[1];
        var d = x.map(function (v, i) { return v - ref[i]; });
        var md = 0;
        d.forEach(function (v) { md = Math.max(md, Math.abs(v)); });
        var ci = S.pairedCi(d, 0.90);
        var bound = Math.max(Math.abs(ci[0]), Math.abs(ci[1]));
        return {
          n: d.length, maxDiff: md, sdDiff: S.sd(d, 1), rho: S.spearman(ref, x), inter: S.interactionShare08(ref, x),
          close: S.inversionsAllPairs(ref, x).close10, shift: S.mean(d), shiftPct: 100 * S.mean(d) / S.mean(ref),
          wilcoxon: S.wilcoxonP(d), t: S.pairedT(d), ci: ci, tost: [bound < 0.05, bound < 0.10]
        };
      });
      var u = unitById(view, id);
      return '<tr><th scope="row" title="' + esc(u.label) + '">' + esc(u.short) + '</th><td>' + r.n + '</td><td>' +
        fmtDiff(r.maxDiff) + '</td><td>' + fmt(r.sdDiff, 3) + '</td><td>' + fmt(r.rho, 3) +
        '</td><td>' + fmt(r.inter, 1) + '</td><td>' + fmt(r.close, 1) + '</td><td>' + fmtSigned(r.shift, 3) + '</td><td>' +
        fmtSigned(r.shiftPct, 1) + '</td><td>' + fmtP(r.wilcoxon) + '</td><td>' + fmtP(r.t) + '</td><td>[' +
        fmtSigned(r.ci[0], 3) + ', ' + fmtSigned(r.ci[1], 3) + ']</td><td>' + (r.tost[0] ? c.yes : c.no) + '</td><td>' +
        (r.tost[1] ? c.yes : c.no) + '</td></tr>';
    }).join('');
    $('perseed-table').innerHTML = head + '<tbody>' + rows + '</tbody>';
  }

  // ============================================================
  // TABLES OVER ALL CONDITIONS
  // ============================================================

  // One row of column names. A name of a column of texts, other than the first, comes as { text: name }.
  function headCells(cols) {
    return '<tr>' + cols.map(function (h) {
      var name = esc(h.text || h).replace(/\|[^|]+\|/g, '<span class="xm-abs">$&</span>');
      return '<th scope="col"' + (h.text ? ' class="shared-cell-text"' : '') + '>' + name + '</th>';
    }).join('') + '</tr>';
  }

  function headRow(cols) {
    return '<thead>' + headCells(cols) + '</thead>';
  }

  // 06 Table 12: over the seeds trained in every cell of each model.
  function rangeTable() {
    var c = copy();
    var d = data();
    var rows = d.conditions.map(function (cond) {
      var r = cached('range|' + cond.id, function () {
        var view = viewOf(cond);
        var ids = view.units.map(function (u) { return u.id; });
        var M = paired(cond, view, ids).columns;
        var range = function (f) { var v = M.map(f); return Math.max.apply(null, v) - Math.min.apply(null, v); };
        var rhos = [], invs = [];
        for (var a = 0; a < M.length; a += 1) {
          for (var b = a + 1; b < M.length; b += 1) {
            rhos.push(S.spearman(M[a], M[b]));
            invs.push(S.inversionsExcludingTies(M[a], M[b]));
          }
        }
        return {
          cells: M.length, seeds: M[0].length, sd: S.mean(M.map(function (x) { return S.sd(x, 1); })),
          mean: range(S.mean), tail: range(function (x) { return S.tailStat(x, tail()); }),
          best: range(function (x) { return x[S.argBest(x, metric().lowerIsBetter)]; }),
          rho: S.median(rhos), inv: S.median(invs)
        };
      });
      return '<tr><th scope="row">' + esc(cond.label) + '</th><td>' + r.cells + '</td><td>' + r.seeds + '</td><td>' + fmt(r.sd, 2) +
        '</td><td>' + fmt(r.mean, 2) + '</td><td>' + fmt(r.tail, 2) + '</td><td>' + fmt(r.best, 2) + '</td><td>' + fmt(r.rho, 2) +
        '</td><td>' + fmt(r.inv, 0) + '</td></tr>';
    }).join('');
    return headRow([c.colModel, c.colCells, c.colSeeds, c.colSeedSd, c.colRangeMean, c.colRangeTail, c.colRangeBest,
      c.colMedianSpearman, c.colInvertedPairs]) + '<tbody>' + rows + '</tbody>';
  }

  function stableTable() {
    var c = copy();
    var d = data();
    var rows = [];
    d.conditions.forEach(function (cond) {
      var view = viewOf(cond);
      var ref = view.reference;
      view.units.filter(function (u) { return u.id !== ref; }).forEach(function (u) {
        var r = cached('stable|' + cond.id + '|' + u.id, function () {
          var pc = paired(cond, view, [ref, u.id]);
          var a = pc.columns[0], x = pc.columns[1];
          var md = 0;
          for (var i = 0; i < a.length; i += 1) md = Math.max(md, Math.abs(x[i] - a[i]));
          return { n: a.length, md: md, rho: S.spearman(a, x), t0: S.tailStat(a, tail()), t1: S.tailStat(x, tail()), m0: S.mean(a), m1: S.mean(x) };
        });
        rows.push('<tr><th scope="row">' + esc(cond.label) + '</th><td class="shared-cell-text">' + esc(u.short) + ' / ' + esc(ref) + '</td><td>' + r.n + '</td><td>' +
          fmtDiff(r.md) + '</td><td>' + fmt(r.rho, 4) + '</td><td>' + fmt(r.t0, 3) + '</td><td>' +
          fmt(r.t1, 3) + '</td><td>' + fmt(r.m0, 3) + '</td><td>' + fmt(r.m1, 3) + '</td></tr>');
      });
    });
    return headRow([c.colCondition, { text: c.colUnit }, c.colN, c.colMaxDiff, c.modeSpearman, c.colTailRef, c.colTailUnit, c.colMeanRef,
      c.colMeanUnit]) + '<tbody>' + rows.join('') + '</tbody>';
  }

  // 08 Table D.5: over the seeds that every path has.
  function floorTable() {
    var c = copy();
    var d = data();
    var rows = d.conditions.map(function (cond) {
      var r = cached('floor|' + cond.id, function () {
        var view = viewOf(cond);
        var ids = [view.reference].concat(view.units.map(function (u) { return u.id; }).filter(function (id) { return id !== view.reference; }));
        var cols = paired(cond, view, ids).columns;
        var p0 = S.tailStat(cols[0], tail());
        var ci = S.lognormalTailCi(cols[0], tail(), CI_RESAMPLES, CI_SEED);
        var shift = 0;
        for (var k = 1; k < cols.length; k += 1) shift = Math.max(shift, Math.abs(100 * (S.tailStat(cols[k], tail()) / p0 - 1)));
        return { shift: shift, half: 100 * (ci[1] - ci[0]) / 2 / p0 };
      });
      return '<tr><th scope="row">' + esc(cond.label) + '</th><td>' + fmt(r.shift, 1) + '</td><td>' + fmt(r.half, 1) + '</td></tr>';
    }).join('');
    return headRow([c.colCondition, c.colFloorShift, c.colFloorHalf]) + '<tbody>' + rows + '</tbody>';
  }

  // 08 Appendix D: machines of a path agree bit for bit (18_text_numbers.py:656-662).
  function withinPathsText() {
    var d = data();
    var r = cached('within', function () {
      var differ = 0, total = 0;
      d.conditions.forEach(function (cond) {
        if (!cond.final_group) return;
        d.groups.forEach(function (g) {
          var ms = g.units.filter(function (u) { return cond.final_group[u]; });
          for (var a = 0; a < ms.length; a += 1) {
            for (var b = a + 1; b < ms.length; b += 1) {
              var fa = cond.final_group[ms[a]], fb = cond.final_group[ms[b]];
              for (var i = 0; i < cond.seeds.length; i += 1) {
                if (fa[i] === null || fb[i] === null) continue;
                total += 1;
                if (fa[i] !== fb[i]) differ += 1;
              }
            }
          }
        });
      });
      return { differ: differ, total: total };
    });
    return copy().withinPaths(r.differ, r.total);
  }

  function renderStudy() {
    var c = copy();
    var kind = isMnist() ? 'range' : (isFragile() ? 'floor' : 'stable');
    setText('study-table-title', c[kind + 'Title']);
    setText('study-note', c[kind + 'Note']);
    $('study-table').innerHTML = { range: rangeTable, floor: floorTable, stable: stableTable }[kind]();
    toggle('study-extra', isFragile());
    if (isFragile()) setText('study-extra', withinPathsText());
    renderTransfer();
  }

  // 06 Table A.8, computed on demand (the bootstrap takes some seconds).
  function renderTransfer() {
    var show = isMnist();
    toggle('transfer-block', show);
    if (!show) return;
    var c = copy();
    var res = state.transfer[$('transfer-replicates').value];
    var table = $('transfer-table');
    var labels = ['colMean', 'colMedian', null, null, null, 'colBest'];
    var head = headRow([c.colModel].concat(S.TRANSFER_STATS.map(function (st, k) { return labels[k] ? c[labels[k]] : st.toUpperCase(); })));
    toggle('transfer-table-wrap', !!res);
    if (!res) { table.innerHTML = ''; return; }
    var rows = data().conditions.map(function (cond) {
      var p = res[cond.id];
      return '<tr><th scope="row">' + esc(cond.label) + '</th>' + S.TRANSFER_STATS.map(function (st) {
        return '<td>' + (p ? fmtP(p.p[st]) : '—') + '</td>';
      }).join('') + '</tr>';
    });
    var med = S.TRANSFER_STATS.map(function (st) {
      return S.median(data().conditions.map(function (cond) { return res[cond.id].p[st]; }));
    });
    rows.push('<tr class="xm-median-row"><th scope="row">' + esc(c.medianRow) + '</th>' + med.map(function (v) { return '<td>' + fmt(v, 2) + '</td>'; }).join('') + '</tr>');
    table.innerHTML = head + '<tbody>' + rows.join('') + '</tbody>';
  }

  function runTransfer() {
    var input = $('transfer-replicates');
    var n = Math.max(1000, Math.min(40000, Math.round(Number(input.value) || 10000)));
    input.value = n;
    if (state.transfer[n]) { renderTransfer(); return; }
    var btn = $('transfer-run');
    var conds = data().conditions;
    var out = {};
    btn.disabled = true;
    var total = conds.reduce(function (s, cond) { return s + cond.units.length * cond.seeds.length; }, 0);
    var doneWeight = 0;
    var chain = Promise.resolve();
    conds.forEach(function (cond) {
      chain = chain.then(function () {
        var view = viewOf(cond);
        var ids = view.units.map(function (u) { return u.id; });
        var M = paired(cond, view, ids).columns;
        var weight = cond.units.length * cond.seeds.length;
        return S.transferProbability(M, {
          nBoot: n,
          lowerIsBetter: metric().lowerIsBetter,
          onProgress: function (f) {
            transferStatus.show('computing', Math.round(100 * (doneWeight + f * weight) / total), { busy: true });
          }
        }).then(function (r) {
          out[cond.id] = r;
          doneWeight += weight;
        });
      });
    });
    chain.then(function () {
      state.transfer[n] = out;
      transferStatus.show('done', null, { type: 'ok' });
      btn.disabled = false;
      renderTransfer();
    });
  }

  // ============================================================
  // RENDER ORCHESTRATION
  // ============================================================

  function renderSelection() {
    var condition = currentCondition();
    var view = viewOf(condition);
    var ids = selectedIds(view);
    setText('selected-title', copy().selectedTitle + ': ' + condition.label);
    renderReferenceSelect(view);
    renderChart('runs');
    renderSummary(condition, view, ids);
    var isPair = ids.length > 1;
    toggle('pair-results', isPair);
    toggle('pair-note', !isPair);
    if (isPair) {
      renderMatrix(condition, view, ids);
      renderShares(condition, view, ids);
      renderScatterSelects(view, ids);
      renderChart('scatter');
      toggle('shift-card', !isMnist());
      if (!isMnist()) renderChart('shift');
      renderPerSeed(condition, view, ids);
    }
    chartWindow.redraw();
  }

  function renderData() {
    var d = data();
    var ready = !!d;
    toggle('xm-main', ready);
    toggle('results-section', ready);
    if (!ready) return;
    var condition = currentCondition();
    state.condition = condition.id;
    var view = viewOf(condition);
    ensureSelection(view);
    renderConditionTabs();
    renderUnitList(condition, view);
    renderSelection();
    renderStudy();
  }

  // The page has the fixed texts. These depend on the study, the condition, or the units.
  function applyLanguage() {
    renderPresetTabs();
    renderContext();
    renderData();
  }

  // ============================================================
  // INIT
  // ============================================================

  function bindEvents() {
    $('btn-all').addEventListener('click', function () {
      viewOf(currentCondition()).units.forEach(function (u) { state.selected.add(u.id); });
      renderData();
    });
    $('btn-clear').addEventListener('click', function () {
      state.selected = new Set([state.reference]);
      renderData();
    });
    $('reference-select').addEventListener('change', function (e) {
      state.reference = e.target.value;
      state.selected.add(state.reference);
      renderData();
    });
    $('scatter-x').addEventListener('change', function (e) { state.scatterX = e.target.value; renderSelection(); });
    $('scatter-y').addEventListener('change', function (e) { state.scatterY = e.target.value; renderSelection(); });
    window.SharedUiCore.bindSegmented('matrix-modes', function (mode) {
      state.matrixMode = mode;
      var condition = currentCondition();
      var view = viewOf(condition);
      renderMatrix(condition, view, selectedIds(view));
    });
    $('transfer-run').addEventListener('click', runTransfer);
    $('transfer-replicates').addEventListener('change', renderTransfer);
    // The button of each card and its chart open the window, whose title is the one of the card.
    Object.keys(DRAW).forEach(function (key) {
      function open() {
        chartWindow.open({
          title: function () { return $(key + '-title').textContent + ' · ' + currentCondition().label; },
          draw: DRAW[key]
        });
      }
      $('btn-expand-' + key).addEventListener('click', open);
      window.SharedChartInteractions.attach({
        canvas: $(key + '-canvas'),
        getChart: function () { return charts[key]; },
        onActivate: open,
        readonly: true
      });
    });
  }

  function init() {
    chartWindow = window.SharedChartInteractions.createWindow('chart-modal-overlay');
    bindEvents();
    shell = window.SharedToolPageShell.initToolPage({
      toolId: 'CrossMachine',
      i18nApi: window.CrossMachineI18n,
      onApplyLanguage: function (_copy, lang) {
        state.lang = lang;
        applyLanguage();
      },
      onApplyTheme: function () {
        if (data()) renderSelection();
      }
    });
    selectPreset(state.preset);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
