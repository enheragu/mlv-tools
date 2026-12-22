/*
 * Replication Across Machines: the cross-machine studies of the articles, from the per-trial
 * data exported to raw_data (format: docs/projects/MLV_CROSS_MACHINE_FORMAT_2026-11.md).
 * Statistics live in stats.js; this file renders the views.
 */
(function () {
  if (window.CrossMachineApp) return;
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
    failed: {},
    condition: null,
    selected: new Set(),
    reference: null,
    matrixMode: 'spearman',
    scatterX: null,
    scatterY: null,
    transfer: {},
    cache: {}
  };
  var charts = { hist: null, scatter: null, shift: null, modal: null };
  var shell = null;

  // ============================================================
  // HELPERS
  // ============================================================

  function $(id) { return document.getElementById(id); }

  function copy() {
    return window.CrossMachineI18n ? window.CrossMachineI18n.getCopy(state.lang) : {};
  }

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
    var el = $(id);
    if (el && value != null) el.textContent = value;
  }

  function toggle(id, visible) {
    var el = $(id);
    if (el) el.classList.toggle('hidden', !visible);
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

  function valueDecimals() { return 3; }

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

  function unitTitle(meta) {
    var c = copy();
    var parts = [meta.cpu_model, meta.run_tier && (c.tierLabel + ' ' + meta.run_tier), meta.blas_dispatch && (c.dispatchLabel + ' ' + meta.blas_dispatch)];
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
          return { id: g.id, short: g.id, label: g.label, title: g.label };
        }),
        values: values,
        finals: finals,
        reference: d.reference
      };
    }
    return {
      units: condition.units.map(function (id) {
        var meta = unitMeta(id);
        var label = meta.label && meta.label.indexOf(id) === 0 ? meta.label : (meta.label && meta.label !== id ? id + ' · ' + meta.label : id);
        return { id: id, short: id, label: label, title: unitTitle(meta) || label };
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

  function chartTheme() {
    return window.SharedChartLegend ? window.SharedChartLegend.getChartTheme() : { text: '#666', grid: '#ddd' };
  }

  function dataColors() {
    return window.SharedChartLegend ? window.SharedChartLegend.getDataColors() : { blue: '#58a6ff', gray: '#6e7681', green: '#3fb950', yellow: '#d29922' };
  }

  function withAlpha(c, a) {
    return window.SharedChartLegend ? window.SharedChartLegend.withAlpha(c, a) : c;
  }

  function destroyChart(key) {
    var ch = charts[key];
    if (!ch) return;
    if (window.SharedChartInteractions) window.SharedChartInteractions.detach(ch.canvas);
    ch.destroy();
    charts[key] = null;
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
      delete state.failed[id];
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
    if (shell) shell.applyLanguage();
    if (state.data[id]) return;
    setStatus(copy().loading);
    toggle('xm-main', false);
    toggle('results-section', false);
    loadPreset(id).then(function () {
      if (state.preset !== id) return;
      setStatus('');
      if (shell) shell.applyLanguage();
    }).catch(function (err) {
      state.failed[id] = true;
      console.error('[CrossMachine] ' + presetConfig(id).file + ': ' + err.message);
      if (state.preset === id) setStatus(copy().loadError, 'error');
    });
  }

  function setStatus(text, type) {
    var el = $('xm-status');
    if (!el) return;
    el.textContent = text || '';
    el.dataset.type = type || '';
  }

  // ============================================================
  // CONTROLS
  // ============================================================

  function renderPresetTabs() {
    var c = copy();
    var root = $('preset-tabs');
    if (!root) return;
    root.setAttribute('aria-label', c.presetLabel || 'Study');
    StatMlvaUiCore.renderTabButtons({
      root: root,
      active: state.preset,
      attrName: 'data-preset',
      className: 'shared-tab',
      items: PRESETS.map(function (p) { return { id: p.id, label: c['preset' + cap(p.id)] || p.id }; }),
      onSelect: function (id) { if (id !== state.preset) selectPreset(id); }
    });
  }

  function renderContext() {
    var c = copy();
    var note = $('case-context-note');
    if (note) note.innerHTML = c['caseContext' + cap(state.preset)] || '';
    var fragile = $('fragile-note');
    if (fragile) {
      fragile.innerHTML = c.fragileNote || '';
      fragile.classList.toggle('hidden', state.preset !== 'cpc18fragile');
    }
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
    var d = data();
    var root = $('condition-tabs');
    if (!root) return;
    root.setAttribute('aria-label', copy().conditionLabel || 'Condition');
    StatMlvaUiCore.renderTabButtons({
      root: root,
      active: state.condition,
      attrName: 'data-condition',
      className: 'shared-tab',
      items: d.conditions.map(function (c) { return { id: c.id, label: c.label || c.id }; }),
      onSelect: function (id) {
        if (id === state.condition) return;
        state.condition = id;
        state.scatterX = state.scatterY = null;
        renderData();
      }
    });
  }

  function renderUnitList(condition, view) {
    var statsBy = {}, names = {};
    view.units.forEach(function (u) {
      var x = (view.values[u.id] || []).filter(function (v) { return v !== null; });
      statsBy[u.id] = { mean: S.mean(x), std: S.sd(x, 1), n: x.length };
      names[u.id] = u.label;
    });
    StatMlvaUiCore.renderModelChecklist({
      root: $('unit-list'),
      orderedModels: view.units.map(function (u) { return u.id; }),
      selectedSet: state.selected,
      statsByModel: statsBy,
      displayNameByModel: names,
      formatMetric: function (v) { return fmt(v, valueDecimals()); },
      onToggle: function (id, on) {
        if (on) state.selected.add(id); else state.selected.delete(id);
        renderSelection();
      }
    });
  }

  function renderReferenceSelect(view) {
    var sel = $('reference-select');
    if (!sel) return;
    sel.innerHTML = view.units.map(function (u) {
      return '<option value="' + esc(u.id) + '"' + (u.id === state.reference ? ' selected' : '') + '>' + esc(u.label) + '</option>';
    }).join('');
  }

  // ============================================================
  // VIEWS OF THE SELECTED CONDITION
  // ============================================================

  function renderHist(condition, view, ids) {
    destroyChart('hist');
    var canvas = $('hist-canvas');
    if (!canvas || !window.SharedHistogramNormalChart || !ids.length) return;
    charts.hist = buildHistChart(canvas, view, ids);
  }

  // Fitted curve of the family of each article: normal for MNIST (06), lognormal for CPC18 (08).
  function buildHistChart(canvas, view, ids) {
    var c = copy();
    var lognormal = tail().fit === 'lognormal';
    return SharedHistogramNormalChart.createContinuousHistogramChart({
      canvas: canvas,
      series: ids.map(function (id) {
        return { values: view.values[id].filter(function (v) { return v !== null; }), label: unitById(view, id).short };
      }),
      fit: lognormal ? 'lognormal' : 'normal',
      normalLabel: lognormal ? c.lognormalLegendLabel : c.normalLegendLabel,
      xTitle: metricAxis(),
      yTitle: c.countLabel || 'count',
      rangeMode: 'sigma',
      sigmaExtent: 2.5
    });
  }

  function renderSummary(condition, view, ids) {
    var c = copy();
    var lognormal = tail().fit === 'lognormal';
    setText('summary-note', isMnist() ? c.summaryNoteMnist : c.summaryNoteCpc18);
    var table = $('summary-table');
    if (!table) return;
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
      return '<tr><th scope="row" title="' + esc(u.title) + '">' + esc(u.label) + '</th><td>' + x.length + '</td><td>' +
        fmt(S.mean(x), 3) + '</td><td>' + fmt(S.median(x), 3) + '</td><td>' + fmt(S.sd(x, 1), 3) + '</td><td>' +
        fmt(S.tailStat(x, tail()), 3) + '</td>' + (ci ? '<td>[' + fmt(ci[0], 3) + '–' + fmt(ci[1], 3) + ']</td>' : '') +
        '<td>' + fmt(x[bi], 3) + '</td><td>' + esc(seedText(condition.seeds[pc.index[bi]])) + '</td></tr>';
    }).join('');
    table.innerHTML = head + '<tbody>' + rows + '</tbody>';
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
    var modesRoot = $('matrix-modes');
    if (modesRoot) {
      modesRoot.innerHTML = modes.map(function (m) {
        return '<button type="button" class="btn-ghost btn-sm' + (m === state.matrixMode ? ' active' : '') + '" data-mode="' + m + '">' + esc(labels[m]) + '</button>';
      }).join('');
      modesRoot.querySelectorAll('[data-mode]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.matrixMode = btn.getAttribute('data-mode');
          renderMatrix(condition, view, selectedIds(view));
        });
      });
    }
    var notes = {
      spearman: c.noteSpearman,
      inverted: isMnist() ? c.noteInvertedMnist : c.noteInvertedCpc18,
      identical: isMnist() ? c.noteIdenticalMnist : c.noteIdenticalFragile,
      maxdiff: c.noteMaxDiff
    };
    setText('matrix-note', notes[state.matrixMode]);
    var table = $('matrix-table');
    if (!table) return;
    if (ids.length < 2) { table.innerHTML = ''; return; }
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
    table.innerHTML = head + '<tbody>' + body + '</tbody>';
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
    var show = isMnist() && ids.length >= 2;
    toggle('shares-block', show);
    if (!show) return;
    var c = copy();
    var pc = paired(condition, view, ids);
    var sh = S.varianceShares06(pc.columns);
    setText('shares-title', c.sharesTitle);
    setText('shares-text', c.sharesText({ seed: fmt(sh.seed, 1), cell: fmt(sh.cell, 1), interaction: fmt(sh.interaction, 1) }));
    setText('shares-note', c.sharesNote);
  }

  function renderScatterSelects(view, ids) {
    if (ids.indexOf(state.scatterX) === -1) state.scatterX = ids.indexOf(state.reference) !== -1 ? state.reference : ids[0];
    if (ids.indexOf(state.scatterY) === -1 || state.scatterY === state.scatterX) {
      state.scatterY = ids.filter(function (id) { return id !== state.scatterX; })[0] || state.scatterX;
    }
    ['scatter-x', 'scatter-y'].forEach(function (selId) {
      var sel = $(selId);
      if (!sel) return;
      var current = selId === 'scatter-x' ? state.scatterX : state.scatterY;
      sel.innerHTML = ids.map(function (id) {
        return '<option value="' + esc(id) + '"' + (id === current ? ' selected' : '') + '>' + esc(unitById(view, id).short) + '</option>';
      }).join('');
    });
  }

  function scatterConfig(condition, view) {
    var c = copy();
    var colors = dataColors();
    var pc = paired(condition, view, [state.scatterX, state.scatterY]);
    var x = pc.columns[0], y = pc.columns[1];
    var points = x.map(function (v, i) { return { x: v, y: y[i] }; });
    var lo = Math.min(S.percentile(x, 0.5), S.percentile(y, 0.5));
    var hi = Math.max(S.percentile(x, 99.5), S.percentile(y, 99.5));
    var unitLabel = ' (' + metric().unit + ')';
    var cl = window.SharedChartLegend;
    return {
      type: 'scatter',
      data: {
        datasets: [
          { label: c.scatterNote ? '' : '', data: points, backgroundColor: withAlpha(colors.blue, 0.35), borderColor: withAlpha(colors.blue, 0.6), pointRadius: 2.5 },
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
        plugins: { legend: { display: false } }
      })
    };
  }

  function renderScatter(condition, view, ids) {
    destroyChart('scatter');
    renderScatterSelects(view, ids);
    setText('scatter-note', copy().scatterNote);
    var canvas = $('scatter-canvas');
    if (!canvas || ids.length < 2 || !window.SharedChartLegend) return;
    charts.scatter = new Chart(canvas.getContext('2d'), scatterConfig(condition, view));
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

  function shiftConfig(condition, view, ids) {
    var c = copy();
    var colors = dataColors();
    var sr = shiftRows(condition, view, ids);
    var labels = sr.rows.map(function (r) { return unitById(view, r.id).short; });
    var cl = window.SharedChartLegend;
    var band = function (sign) { return labels.map(function () { return sign * sr.half; }); };
    return {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          { label: c.shiftBand, data: band(1), borderColor: withAlpha(colors.gray, 0.4), backgroundColor: withAlpha(colors.gray, 0.15), pointRadius: 0, fill: '+1', borderWidth: 1 },
          { label: c.shiftBand, data: band(-1), borderColor: withAlpha(colors.gray, 0.4), pointRadius: 0, fill: false, borderWidth: 1 },
          { label: c.shiftTail, data: sr.rows.map(function (r) { return r.tail; }), showLine: false, pointRadius: 6, pointHoverRadius: 7, borderColor: colors.blue, backgroundColor: colors.blue },
          { label: c.shiftBest, data: sr.rows.map(function (r) { return r.best; }), showLine: false, pointRadius: 6, pointHoverRadius: 7, pointStyle: 'rectRot', borderColor: colors.yellow || colors.green, backgroundColor: colors.yellow || colors.green }
        ]
      },
      options: cl.buildChartOptions({
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        scales: {
          x: cl.buildCategoryScale(''),
          y: cl.buildLinearScale(c.shiftAxis)
        },
        plugins: {
          legend: cl.createLegendOptions({
            position: 'bottom',
            labels: { filter: function (item) { return item.datasetIndex !== 1; } }
          }),
          tooltip: cl.createTooltipLabelOptions({ decimals: 2, valueSuffix: '%' })
        }
      })
    };
  }

  function renderShift(condition, view, ids) {
    destroyChart('shift');
    var show = !isMnist();
    toggle('shift-card', show);
    var grid = document.querySelector('.xm-plot-grid');
    if (grid) grid.classList.toggle('xm-plot-grid--single', !show);
    if (!show) return;
    setText('shift-note', copy().shiftNote);
    var canvas = $('shift-canvas');
    var others = ids.filter(function (id) { return id !== state.reference; });
    if (!canvas || !others.length || !window.SharedChartLegend) return;
    charts.shift = new Chart(canvas.getContext('2d'), shiftConfig(condition, view, ids));
  }

  // 08 Appendix D, per-seed results: each unit against the reference on their common seeds.
  function renderPerSeed(condition, view, ids) {
    var show = !isMnist();
    toggle('perseed-block', show);
    if (!show) return;
    var c = copy();
    setText('perseed-note', c.perSeedNote);
    var table = $('perseed-table');
    if (!table) return;
    var others = ids.filter(function (id) { return id !== state.reference; });
    var cols = [c.colUnit, c.colN, c.colMaxDiff, c.colSdDiff, c.modeSpearman, c.colInteraction, c.colClose10, c.colShift,
      c.colShiftPct, c.colWilcoxon, c.colPairedT, c.colCi90, c.colTost];
    var head = '<thead><tr>' + cols.map(function (h) { return '<th scope="col">' + esc(h) + '</th>'; }).join('') + '</tr></thead>';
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
        fmtSigned(r.ci[0], 3) + ', ' + fmtSigned(r.ci[1], 3) + ']</td><td>' + (r.tost[0] ? c.yes : c.no) + ' / ' +
        (r.tost[1] ? c.yes : c.no) + '</td></tr>';
    }).join('');
    table.innerHTML = head + '<tbody>' + rows + '</tbody>';
  }

  // ============================================================
  // TABLES OVER ALL CONDITIONS
  // ============================================================

  function headRow(cols) {
    return '<thead><tr>' + cols.map(function (h) { return '<th scope="col">' + esc(h) + '</th>'; }).join('') + '</tr></thead>';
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
        rows.push('<tr><th scope="row">' + esc(cond.label) + '</th><td>' + esc(u.short) + ' / ' + esc(ref) + '</td><td>' + r.n + '</td><td>' +
          fmtDiff(r.md) + '</td><td>' + fmt(r.rho, 4) + '</td><td>' + fmt(r.t0, 3) + '</td><td>' +
          fmt(r.t1, 3) + '</td><td>' + fmt(r.m0, 3) + '</td><td>' + fmt(r.m1, 3) + '</td></tr>');
      });
    });
    return headRow([c.colCondition, c.colUnit, c.colN, c.colMaxDiff, c.modeSpearman, c.colTailRef, c.colTailUnit, c.colMeanRef,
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
    var table = $('study-table');
    var extra = '';
    if (isMnist()) {
      setText('study-table-title', c.rangeTitle);
      setText('study-note', c.rangeNote);
      if (table) table.innerHTML = rangeTable();
    } else if (isFragile()) {
      setText('study-table-title', c.floorTitle);
      setText('study-note', c.floorNote);
      if (table) table.innerHTML = floorTable();
      extra = withinPathsText();
    } else {
      setText('study-table-title', c.stableTitle);
      setText('study-note', c.stableNote);
      if (table) table.innerHTML = stableTable();
    }
    setText('study-extra', extra);
    renderTransfer();
  }

  // 06 Table A.8, computed on demand (the bootstrap takes some seconds).
  function renderTransfer() {
    var show = isMnist();
    toggle('transfer-block', show);
    if (!show) return;
    var c = copy();
    setText('transfer-note', c.transferNote);
    var n = Number(($('transfer-replicates') || {}).value) || 10000;
    var res = state.transfer[n];
    var table = $('transfer-table');
    if (!table) return;
    var labels = ['colMean', 'colMedian', null, null, null, 'colBest'];
    var head = headRow([c.colModel].concat(S.TRANSFER_STATS.map(function (st, k) { return labels[k] ? c[labels[k]] : st.toUpperCase(); })));
    if (!res) { table.innerHTML = head; return; }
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
    var c = copy();
    var input = $('transfer-replicates');
    var n = Math.max(1000, Math.min(40000, Math.round(Number(input && input.value) || 10000)));
    if (input) input.value = n;
    if (state.transfer[n]) { renderTransfer(); return; }
    var status = $('transfer-status');
    var btn = $('transfer-run');
    var conds = data().conditions;
    var out = {};
    if (btn) btn.disabled = true;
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
            if (status) {
              status.classList.add('is-busy');
              status.textContent = c.computing(Math.round(100 * (doneWeight + f * weight) / total));
            }
          }
        }).then(function (r) {
          out[cond.id] = r;
          doneWeight += weight;
        });
      });
    });
    chain.then(function () {
      state.transfer[n] = out;
      if (status) { status.classList.remove('is-busy'); status.textContent = copy().done; }
      if (btn) btn.disabled = false;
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
    renderReferenceSelect(view);
    renderHist(condition, view, ids);
    renderSummary(condition, view, ids);
    renderMatrix(condition, view, ids);
    renderShares(condition, view, ids);
    renderScatter(condition, view, ids);
    renderShift(condition, view, ids);
    renderPerSeed(condition, view, ids);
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

  // With its own onApplyLanguage, the shell leaves the title, subtitle, and intro to the page.
  function applyStaticTexts() {
    var c = copy();
    if (c.pageTitle) document.title = c.pageTitle;
    setText('site-subtitle', c.subtitle);
    setText('intro-title', c.introTitle);
    setText('intro-text', c.introText);
    var preset = presetConfig(state.preset);
    setText('units-label', c[preset.unitsKey]);
    setText('btn-all', c.selectAll);
    setText('btn-clear', c.clearSelection);
    setText('reference-label', c.referenceLabel);
    setText('hist-title', c.histTitle);
    ['btn-expand-hist', 'btn-expand-scatter', 'btn-expand-shift'].forEach(function (id) { setText(id, c.expand); });
    setText('btn-close-chart-modal', c.close);
    setText('selected-title', c.selectedTitle);
    setText('summary-title', c.summaryTitle);
    setText('matrix-title', c.matrixTitle);
    setText('scatter-title', c.scatterTitle);
    setText('scatter-x-label', c.scatterX);
    setText('scatter-y-label', c.scatterY);
    setText('shift-title', c.shiftTitle);
    setText('perseed-title', c.perSeedTitle);
    setText('study-title', c.studyTitle);
    setText('transfer-title', c.transferTitle);
    setText('transfer-replicates-label', c.transferReplicates);
    setText('transfer-run', c.transferRun);
  }

  function applyLanguage() {
    applyStaticTexts();
    renderPresetTabs();
    renderContext();
    if (state.failed[state.preset]) setStatus(copy().loadError, 'error');
    renderData();
  }

  // ============================================================
  // MODAL
  // ============================================================

  function openChartModal(kind) {
    var overlay = $('chart-modal-overlay');
    var canvas = $('chart-modal-canvas');
    if (!overlay || !canvas || !data()) return;
    closeChartModal();
    var condition = currentCondition();
    var view = viewOf(condition);
    var ids = selectedIds(view);
    var c = copy();
    var titles = { hist: c.histTitle, scatter: c.scatterTitle, shift: c.shiftTitle };
    setText('chart-modal-title', titles[kind] + ' · ' + condition.label);
    overlay.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    if (kind === 'hist') charts.modal = buildHistChart(canvas, view, ids);
    else if (kind === 'scatter' && ids.length >= 2) charts.modal = new Chart(canvas.getContext('2d'), scatterConfig(condition, view));
    else if (kind === 'shift') charts.modal = new Chart(canvas.getContext('2d'), shiftConfig(condition, view, ids));
    if (charts.modal && window.SharedChartInteractions) {
      window.SharedChartInteractions.attach({ canvas: canvas, getChart: function () { return charts.modal; } });
    }
  }

  function closeChartModal() {
    destroyChart('modal');
    var overlay = $('chart-modal-overlay');
    if (overlay) overlay.classList.add('hidden');
    document.body.style.overflow = '';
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
    $('transfer-run').addEventListener('click', runTransfer);
    $('transfer-replicates').addEventListener('change', renderTransfer);
    document.querySelectorAll('[data-step-target]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var input = $(btn.getAttribute('data-step-target'));
        if (!input) return;
        var next = (Number(input.value) || 0) + Number(btn.getAttribute('data-step') || 0);
        if (input.min !== '') next = Math.max(Number(input.min), next);
        if (input.max !== '') next = Math.min(Number(input.max), next);
        input.value = next;
        input.dispatchEvent(new Event('change'));
      });
    });
    [['btn-expand-hist', 'hist'], ['btn-expand-scatter', 'scatter'], ['btn-expand-shift', 'shift']].forEach(function (pair) {
      var btn = $(pair[0]);
      if (btn) btn.addEventListener('click', function () { openChartModal(pair[1]); });
    });
    $('btn-close-chart-modal').addEventListener('click', closeChartModal);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeChartModal(); });
  }

  function init() {
    if (!S || !window.StatMlvaUiCore || !window.CrossMachineI18n) {
      console.error('[CrossMachine] Missing dependencies.');
      return;
    }
    bindEvents();
    shell = window.StatMlvaPageShell ? window.StatMlvaPageShell.initToolPage({
      toolTitle: 'Replication Across Machines',
      toolId: 'CrossMachine',
      fallbackLang: 'en',
      i18nApi: window.CrossMachineI18n,
      relatedWorkSourceUrl: '/mlv-tools/assets/related-work.json',
      publicationsSourceUrl: window.PUBLICATIONS_SOURCE_URL || 'https://enheragu.github.io/publications-data.json',
      onApplyLanguage: function (_copy, lang) {
        state.lang = lang;
        applyLanguage();
      },
      onApplyTheme: function (theme) {
        if (window.SharedUiCore && typeof window.SharedUiCore.setThemeForDocument === 'function') {
          window.SharedUiCore.setThemeForDocument(theme, { themeButtonId: 'btn-theme', syncDataTheme: true });
        } else {
          document.body.classList.toggle('dark', theme === 'dark');
        }
        if (data()) renderSelection();
      }
    }) : null;
    if (shell) {
      state.lang = shell.lang;
      shell.applyTheme();
    }
    selectPreset(state.preset);
  }

  window.CrossMachineApp = { closeChartModal: closeChartModal };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
