(function () {
  if (window.StatMlvaComparisonCore) return;

  function init(options) {
    var toolConfig = options.toolConfig || {};
    var i18nApi = options.i18nApi;
    var chartMode = options.chartMode || 'histogram';
    var resultsMode = options.resultsMode || 'auto';

    var PRESETS = toolConfig.presets || {};
    var MODEL_ORDER_POLICY = toolConfig.modelOrderPolicy || {};
    var MODEL_AUTOSELECT_POLICY = toolConfig.modelAutoselectPolicy || {};
    var DEFAULT_AUTOSELECT_COUNT = Number.isFinite(Number(toolConfig.defaultAutoselectCount))
      ? Number(toolConfig.defaultAutoselectCount)
      : 4;
    var SELECT_ALL_BY_DEFAULT = toolConfig.selectAllByDefault === true;

    var state = {
      lang: 'en',
      preset: Object.keys(PRESETS)[0] || 'mnist',
      metric: null,
      dataByModel: {},
      dataModelOrder: [],
      statsByModel: {},
      selected: new Set(),
      chart: null,
      loadId: 0,
      simJobId: 0,
      simRunning: false,
      lastNormalityRows: null,
      dataProfile: null,
      conditionMeta: null,
      simResultsCache: {},
      lastSimulation: null,
      modelDisplayByKey: {},
      modelColorByKey: {},
    };

    var NORMAL_Z_P90 = 1.2815515655446004;

    function getCopy() {
      return i18nApi.getCopy(state.lang);
    }

    function getApiBaseUrl() {
      var params = new URLSearchParams(window.location.search || '');
      var fromQuery = (params.get('apiBase') || '').trim();
      return fromQuery ? fromQuery.replace(/\/$/, '') : null;
    }

    function getPresetMetrics() {
      var preset = PRESETS[state.preset] || { metrics: {} };
      return preset.metrics || {};
    }

    function setText(id, value) {
      var el = document.getElementById(id);
      if (el && value != null) el.textContent = value;
    }

    function setHtml(id, value) {
      var el = document.getElementById(id);
      if (el && value != null) el.innerHTML = value;
    }

    function parseCsvLine(line) {
      var values = [];
      var current = '';
      var inQuotes = false;
      for (var i = 0; i < line.length; i += 1) {
        var ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') {
            current += '"';
            i += 1;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (ch === ',' && !inQuotes) {
          values.push(current);
          current = '';
        } else {
          current += ch;
        }
      }
      values.push(current);
      return values;
    }

    function parseCsvRows(raw) {
      var text = String(raw || '').replace(/^\uFEFF/, '');
      var lines = text.split(/\r?\n/).filter(function (line) {
        return String(line || '').trim().length > 0;
      });
      if (!lines.length) return { rows: [], headers: [] };

      var headers = parseCsvLine(lines[0]).map(function (h) { return String(h || '').trim(); });
      var rows = [];
      for (var i = 1; i < lines.length; i += 1) {
        var cells = parseCsvLine(lines[i]);
        var row = {};
        for (var j = 0; j < headers.length; j += 1) {
          row[headers[j]] = String(cells[j] == null ? '' : cells[j]).trim();
        }
        rows.push(row);
      }
      return { rows: rows, headers: headers };
    }

    function toFiniteNumber(value) {
      var n = Number(value);
      return Number.isFinite(n) ? n : NaN;
    }

    function normalizeHeaderKey(value) {
      return String(value == null ? '' : value)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '');
    }

    function asArray(value) {
      if (Array.isArray(value)) return value.slice();
      if (value == null || value === '') return [];
      return [value];
    }

    function resolveHeaderName(headers, candidates) {
      var names = Array.isArray(headers) ? headers : [];
      var cand = asArray(candidates).map(function (c) { return String(c || '').trim(); }).filter(Boolean);
      if (!cand.length || !names.length) return '';

      for (var i = 0; i < cand.length; i += 1) {
        var c0 = cand[i];
        for (var j = 0; j < names.length; j += 1) {
          if (String(names[j] || '').trim() === c0) return names[j];
        }
      }

      var byNorm = {};
      names.forEach(function (h) {
        byNorm[normalizeHeaderKey(h)] = h;
      });
      for (var k = 0; k < cand.length; k += 1) {
        var key = normalizeHeaderKey(cand[k]);
        if (key && Object.prototype.hasOwnProperty.call(byNorm, key)) return byNorm[key];
      }
      return '';
    }

    function buildTableHeaderMap(headers, tableCfg) {
      var map = {};
      var aliases = tableCfg && tableCfg.fieldAliases ? tableCfg.fieldAliases : {};

      function resolveField(fieldName) {
        var field = String(fieldName || '').trim();
        if (!field) return;
        if (Object.prototype.hasOwnProperty.call(map, field)) return;
        var extra = Array.isArray(aliases[field]) ? aliases[field] : [];
        var resolved = resolveHeaderName(headers, [field].concat(extra));
        map[field] = resolved || field;
      }

      var metricCandidates = asArray(tableCfg && tableCfg.metricColumn);
      metricCandidates.forEach(resolveField);

      var factors = Array.isArray(tableCfg && tableCfg.factors) ? tableCfg.factors : [];
      factors.forEach(function (factor) {
        resolveField(factor && factor.field);
      });

      if (tableCfg && tableCfg.groupField) resolveField(tableCfg.groupField);

      var template = tableCfg && typeof tableCfg.modelTemplate === 'string' ? tableCfg.modelTemplate : '';
      template.replace(/\{([^}]+)\}/g, function (_m, field) {
        resolveField(field);
        return _m;
      });

      return map;
    }

    function getRowField(row, fieldName, headerMap) {
      var field = String(fieldName || '').trim();
      if (!field) return '';
      var resolved = headerMap && Object.prototype.hasOwnProperty.call(headerMap, field) ? headerMap[field] : field;
      if (row && Object.prototype.hasOwnProperty.call(row, resolved)) return row[resolved];
      if (row && Object.prototype.hasOwnProperty.call(row, field)) return row[field];
      return '';
    }

    function buildModelKeyFromRow(row, tableCfg, headerMap) {
      var template = tableCfg && typeof tableCfg.modelTemplate === 'string' ? tableCfg.modelTemplate : '';
      if (template) {
        return template.replace(/\{([^}]+)\}/g, function (_m, field) {
          var key = String(field || '').trim();
          var raw = getRowField(row, key, headerMap);
          return String(raw == null ? '' : raw).trim();
        });
      }

      var factors = Array.isArray(tableCfg && tableCfg.factors) ? tableCfg.factors : [];
      var parts = factors.map(function (factor) {
        var field = factor && factor.field ? String(factor.field) : '';
        var label = factor && factor.label ? String(factor.label) : field;
        var raw = getRowField(row, field, headerMap);
        return label + ':' + String(raw == null ? '' : raw).trim();
      }).filter(Boolean);

      return parts.join(' | ');
    }

    function profileTableRows(rows, modelOrder, tableCfg, headerMap) {
      var profile = {
        rowsTotal: Array.isArray(rows) ? rows.length : 0,
        modelsCount: Array.isArray(modelOrder) ? modelOrder.length : 0,
        groupingField: tableCfg && tableCfg.groupField ? String(tableCfg.groupField) : '',
        paired: false,
        completeGroups: 0,
        incompleteGroups: 0,
      };

      var groupField = profile.groupingField;
      var resolvedGroupField = groupField ? (headerMap && headerMap[groupField] ? headerMap[groupField] : groupField) : '';
      if (!groupField) return profile;

      var conditionsTotal = profile.modelsCount;
      var groups = {};

      rows.forEach(function (row) {
        var gid = row && Object.prototype.hasOwnProperty.call(row, resolvedGroupField) ? String(row[resolvedGroupField]) : '';
        var model = row && row.__modelKey ? String(row.__modelKey) : '';
        if (!gid || !model) return;
        if (!groups[gid]) groups[gid] = {};
        if (!groups[gid][model]) groups[gid][model] = 0;
        groups[gid][model] += 1;
      });

      Object.keys(groups).forEach(function (gid) {
        var modelCounts = groups[gid];
        var modelKeys = Object.keys(modelCounts);
        var complete = conditionsTotal > 0 && modelKeys.length === conditionsTotal;
        if (complete) {
          for (var i = 0; i < modelKeys.length; i += 1) {
            if (modelCounts[modelKeys[i]] !== 1) {
              complete = false;
              break;
            }
          }
        }
        if (complete) profile.completeGroups += 1;
        else profile.incompleteGroups += 1;
      });

      profile.paired = profile.completeGroups > 0 && profile.incompleteGroups === 0;
      return profile;
    }

    function buildDataFromCsvTable(raw, tableCfg) {
      var parsed = parseCsvRows(raw);
      var rows = parsed.rows || [];
      var headers = parsed.headers || [];
      var headerMap = buildTableHeaderMap(headers, tableCfg || {});
      var metricCandidates = asArray(tableCfg && tableCfg.metricColumn);
      var metricColumn = '';
      for (var mc = 0; mc < metricCandidates.length; mc += 1) {
        var c = String(metricCandidates[mc] || '').trim();
        if (!c) continue;
        var resolved = headerMap[c] || c;
        if (headers.indexOf(resolved) !== -1) {
          metricColumn = resolved;
          break;
        }
      }
      if (!metricColumn) {
        metricColumn = resolveHeaderName(headers, metricCandidates);
      }
      var factors = Array.isArray(tableCfg && tableCfg.factors) ? tableCfg.factors : [];
      var seedCol = tableCfg && typeof tableCfg.seedColumn === 'string' ? tableCfg.seedColumn.trim() : '';
      var dataByModel = {};
      var order = [];
      var validRows = [];
      var modelFactors = {};
      var displayByModel = {};
      var seedDataByModel = {}; // model → [{ seed, value }]

      rows.forEach(function (row) {
        var key = buildModelKeyFromRow(row, tableCfg, headerMap);
        if (!key) return;

        var metricValue = toFiniteNumber(row[metricColumn]);
        if (!Number.isFinite(metricValue)) return;

        row.__modelKey = key;
        validRows.push(row);

        if (!Object.prototype.hasOwnProperty.call(dataByModel, key)) {
          dataByModel[key] = [];
          order.push(key);
          var factorObj = {};
          factors.forEach(function (factor) {
            var field = factor && factor.field ? String(factor.field) : '';
            if (!field) return;
            var fv = getRowField(row, field, headerMap);
            factorObj[field] = String(fv == null ? '' : fv).trim();
          });
          modelFactors[key] = factorObj;
          displayByModel[key] = deriveModelDisplayName(key, factorObj);
          if (seedCol) seedDataByModel[key] = [];
        }
        dataByModel[key].push(metricValue);

        // Collect seed→metric mapping if seedColumn configured
        if (seedCol) {
          var seedVal = getRowField(row, seedCol, headerMap);
          if (seedVal != null && String(seedVal).trim()) {
            seedDataByModel[key].push({ seed: String(seedVal).trim(), value: metricValue });
          }
        }
      });

      var result = {
        map: dataByModel,
        order: order,
        profile: profileTableRows(validRows, order, tableCfg, headerMap),
        conditionMeta: {
          factor_order: factors.map(function (f) { return String(f.field || '').trim(); }).filter(Boolean),
          model_factors: modelFactors,
        },
        displayByModel: displayByModel,
      };
      if (seedCol && Object.keys(seedDataByModel).length) {
        result.seedDataByModel = seedDataByModel;
      }
      return result;
    }

    function getMetricFiles(metricInfo) {
      var files = [];
      if (metricInfo && typeof metricInfo.file === 'string' && metricInfo.file.trim()) {
        files.push(metricInfo.file.trim());
      }
      if (metricInfo && Array.isArray(metricInfo.files)) {
        metricInfo.files.forEach(function (f) {
          if (typeof f === 'string' && f.trim()) files.push(f.trim());
        });
      }
      return files;
    }

    function mergeParsedInto(targetMap, targetOrder, parsed) {
      var map = parsed && parsed.map ? parsed.map : {};
      var order = parsed && Array.isArray(parsed.order) ? parsed.order : Object.keys(map);
      order.forEach(function (model) {
        if (Object.prototype.hasOwnProperty.call(targetMap, model)) return;
        targetMap[model] = Array.isArray(map[model]) ? map[model].slice() : [];
        targetOrder.push(model);
      });
    }

    function mean(values) {
      if (!values.length) return NaN;
      var sum = 0;
      for (var i = 0; i < values.length; i += 1) sum += values[i];
      return sum / values.length;
    }

    function std(values, m) {
      if (values.length < 2) return 0;
      var acc = 0;
      for (var i = 0; i < values.length; i += 1) {
        var d = values[i] - m;
        acc += d * d;
      }
      return Math.sqrt(acc / values.length);
    }

    function median(values) {
      if (!values.length) return NaN;
      var sorted = values.slice().sort(function (a, b) { return a - b; });
      var mid = Math.floor(sorted.length / 2);
      return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
    }

    // std: population standard deviation (ddof = 0), the one of the fitted normal of the histogram and of the
    // simulations. sd: sample standard deviation (ddof = 1), the one the articles report and use for the fitted P90.
    function computeStats(dataByModel) {
      var out = {};
      Object.keys(dataByModel).forEach(function (model) {
        var vals = dataByModel[model] || [];
        var m = mean(vals);
        var s = std(vals, m);
        // Mean and ddof = 0 std of the logarithms, the maximum-likelihood lognormal fit (positive values only).
        var logs = vals.length && vals.every(function (v) { return v > 0; }) ? vals.map(Math.log) : null;
        var lm = logs ? mean(logs) : NaN;
        out[model] = {
          mean: m,
          std: s,
          logMean: lm,
          logStd: logs ? std(logs, lm) : NaN,
          sd: vals.length > 1 ? s * Math.sqrt(vals.length / (vals.length - 1)) : 0,
          n: vals.length,
          max: vals.length ? Math.max.apply(null, vals) : NaN,
          min: vals.length ? Math.min.apply(null, vals) : NaN,
        };
      });
      return out;
    }

    // A metric may declare lowerIsBetter (e.g. an error/MSE). The shared core
    // works in a canonical higher-is-better space: data is kept positive for
    // display, and the only place direction matters is (a) which run is "best"
    // in the summary table and (b) the simulation, where data is negated just
    // before being sent so the untouched higher-is-better stats stay correct.
    function metricLowerIsBetter() {
      var info = getPresetMetrics()[state.metric];
      return !!(info && info.lowerIsBetter);
    }

    function normalizeFlagToken(value) {
      var v = String(value == null ? '' : value).trim().toLowerCase();
      if (!v) return 'none';
      if (v === 'none' || v === 'false' || v === '0' || v === 'no') return 'none';
      if (v === 'clahe' || v === 'true' || v === '1' || v === 'yes') return 'clahe';
      return v;
    }

    function deriveModelDisplayName(modelKey, factorObj) {
      var key = String(modelKey || '');
      var factors = factorObj && typeof factorObj === 'object' ? factorObj : {};
      var fusion = String(factors.fusion || factors['fusion method'] || '').trim();
      var rgb = normalizeFlagToken(factors.rgb_eq || factors.rgb_equalization || factors['rgb equalization']);
      var th = normalizeFlagToken(factors.th_eq || factors.th_equalization || factors['th equalization']);

      // Normalize known legacy typo variants to the canonical YAML suffixes.
      key = key
        .replace(/_rgb_equalizat(?:oin|on)\b/gi, '_rgb_equalization')
        .replace(/_rgb_th_equalizat(?:oin|on)\b/gi, '_rgb_th_equalization')
        .replace(/_th_equalizat(?:oin|on)\b/gi, '_th_equalization');

      // Accept legacy condition-key styles (e.g. LLVIP_VT_rgb-clahe_th-none)
      // and rewrite them to the canonical selector suffixes.
      var legacyMatch = key.match(/^(LLVIP_[^_]+)_rgb[-_]?([^_]+)_th[-_]?([^_]+)$/i);
      if (legacyMatch) {
        var legacyRgb = normalizeFlagToken(legacyMatch[2]);
        var legacyTh = normalizeFlagToken(legacyMatch[3]);
        if (legacyRgb === 'none' && legacyTh === 'none') return legacyMatch[1] + '_no_equalization';
        if (legacyRgb === 'clahe' && legacyTh === 'none') return legacyMatch[1] + '_rgb_equalization';
        if (legacyRgb === 'none' && legacyTh === 'clahe') return legacyMatch[1] + '_th_equalization';
        if (legacyRgb === 'clahe' && legacyTh === 'clahe') return legacyMatch[1] + '_rgb_th_equalization';
        return legacyMatch[1] + '_rgb_' + legacyRgb + '_th_' + legacyTh;
      }

      if (key.indexOf('LLVIP_') === 0 && fusion) {
        if (rgb === 'none' && th === 'none') return 'LLVIP_' + fusion + '_no_equalization';
        if (rgb === 'clahe' && th === 'none') return 'LLVIP_' + fusion + '_rgb_equalization';
        if (rgb === 'none' && th === 'clahe') return 'LLVIP_' + fusion + '_th_equalization';
        if (rgb === 'clahe' && th === 'clahe') return 'LLVIP_' + fusion + '_rgb_th_equalization';
        return 'LLVIP_' + fusion + '_rgb_' + rgb + '_th_' + th;
      }
      return key;
    }

    function rebuildModelColorMap() {
      var palette = window.SharedChartLegend.getDataPalette();
      state.modelColorByKey = {};
      state.dataModelOrder.forEach(function (model, idx) {
        state.modelColorByKey[model] = palette[idx % palette.length];
      });
    }

    var modelSummarySort = null;
    var histogramWindow = null;   // only for the tools whose chart is the histogram

    function renderModelSummaryTable() {
      var tbody = document.getElementById('model-summary-table-body');
      if (!tbody) return;
      var ordered = getSelectedOrdered();
      if (!ordered.length) {
        tbody.innerHTML = '';
        return;
      }

      var lower = metricLowerIsBetter();
      var lognormal = metricMcFamily() === 'lognormal';
      var rows = ordered.map(function (model) {
        var st = state.statsByModel[model] || { max: NaN, min: NaN, n: 0, mean: NaN, sd: NaN };
        // Fitted percentile of the favorable tail (P90, or P10 when lower is better), as in the articles: from the
        // normal with the sample standard deviation (ddof = 1, MNIST article), or from the lognormal fitted by
        // maximum likelihood (CPC18 article, 20_stable_numbers.py p10).
        var z = (lower ? -1 : 1) * NORMAL_Z_P90;
        var p90 = lognormal
          ? (Number.isFinite(st.logMean) && Number.isFinite(st.logStd) ? Math.exp(st.logMean + z * st.logStd) : NaN)
          : (Number.isFinite(st.mean) && Number.isFinite(st.sd) ? st.mean + z * st.sd : NaN);
        return {
          model: model,
          label: state.modelDisplayByKey[model] || model,
          color: state.modelColorByKey[model] || '#0171ba',
          best: lower ? st.min : st.max,
          n: st.n || 0,
          mean: st.mean,
          std: st.sd,
          p90: p90,
        };
      });

      // "Best" cell per column = smallest when lowerIsBetter, largest otherwise.
      var pick = lower ? Math.min : Math.max;
      var maxBest = lower ? Infinity : -Infinity;
      var maxMean = lower ? Infinity : -Infinity;
      var maxP90 = lower ? Infinity : -Infinity;
      rows.forEach(function (row) {
        if (Number.isFinite(row.best)) maxBest = pick(maxBest, row.best);
        if (Number.isFinite(row.mean)) maxMean = pick(maxMean, row.mean);
        if (Number.isFinite(row.p90)) maxP90 = pick(maxP90, row.p90);
      });

      var shownRows = modelSummarySort ? modelSummarySort.apply(rows, function (row, key) { return row[key]; }) : rows;

      function metricCell(value, isMax) {
        var text = escapeHtml(formatMetric(value));
        if (!isMax) return '<td class="shared-cell-num">' + text + '</td>';
        return '<td class="shared-cell-num"><span class="mlva-max-badge">' + text + '</span></td>';
      }

      tbody.innerHTML = shownRows.map(function (row) {
        var bestIsMax = Number.isFinite(row.best) && row.best === maxBest;
        var meanIsMax = Number.isFinite(row.mean) && row.mean === maxMean;
        var p90IsMax = Number.isFinite(row.p90) && row.p90 === maxP90;

        return '<tr>' +
          '<td class="shared-cell-text" title="' + escapeHtml(row.label) + '">' +
            '<span class="mlva-model-with-swatch">' +
              '<span class="mlva-model-swatch" style="--swatch-color:' + escapeHtml(row.color) + ';"></span>' +
              '<span>' + escapeHtml(row.label) + '</span>' +
            '</span>' +
          '</td>' +
          metricCell(row.best, bestIsMax) +
          '<td class="shared-cell-num">' + escapeHtml(String(row.n)) + '</td>' +
          metricCell(row.mean, meanIsMax) +
          '<td class="shared-cell-num">' + escapeHtml(formatMetric(row.std)) + '</td>' +
          metricCell(row.p90, p90IsMax) +
        '</tr>';
      }).join('');

      setText('model-summary-th-p90', fittedPercentileLabel(getCopy()));
    }

    function fittedPercentileLabel(copy) {
      return copy.thFittedPct
        .replace('{family}', metricMcFamily() === 'lognormal' ? copy.familyLognormal : copy.familyNormal)
        .replace('{pct}', metricLowerIsBetter() ? '10' : '90');
    }

    function rankByStatsOrder(models) {
      var lower = metricLowerIsBetter();
      return models.slice().sort(function (a, b) {
        var sa = state.statsByModel[a] || {}, sb = state.statsByModel[b] || {};
        var ba = lower ? sa.min : sa.max, bb = lower ? sb.min : sb.max;
        var byBest = lower ? (ba - bb) : (bb - ba);
        if (byBest !== 0) return byBest;
        return lower ? (sa.mean - sb.mean) : (sb.mean - sa.mean);
      });
    }

    function getConfiguredOrderPolicy() {
      var presetCfg = MODEL_ORDER_POLICY[state.preset] || null;
      if (!presetCfg) return null;
      return presetCfg[state.metric];
    }

    // Models of the metric in the order of the list: the one that the tool sets, the one of the file, or from best to worst.
    function modelOrder() {
      return window.StatToolCore.applyOrderPolicy({
        availableModels: Object.keys(state.statsByModel),
        policy: getConfiguredOrderPolicy(),
        yamlOrder: state.dataModelOrder,
        ranker: rankByStatsOrder,
      });
    }

    function resolveAutoselection(orderedModels) {
      if (SELECT_ALL_BY_DEFAULT) return orderedModels;
      return window.StatToolCore.resolveAutoselection({
        orderedModels: orderedModels,
        policy: (MODEL_AUTOSELECT_POLICY[state.preset] || {})[state.metric],
        fallbackCount: DEFAULT_AUTOSELECT_COUNT,
      });
    }

    function getSelectedOrdered() {
      return modelOrder().filter(function (m) {
        return state.selected.has(m);
      });
    }

    function formatMetric(value) {
      var info = getPresetMetrics()[state.metric] || { scale: 'ratio' };
      if (!Number.isFinite(value)) return 'n/a';
      if (info.scale === 'percent') return value.toFixed(3);
      return value.toFixed(4);
    }

    function formatPct(p) {
      if (!Number.isFinite(p)) return 'n/a';
      if (p > 0 && p < 0.0001) return '<0.01%';
      return (p * 100).toFixed(2) + '%';
    }

    function capitalize(id) {
      return id.charAt(0).toUpperCase() + id.slice(1);
    }

    function getMetricLabel(metric, copy) {
      return copy['metric' + capitalize(metric)] || metric;
    }

    function renderCaseContext(copy) {
      var html = copy['caseContext' + capitalize(state.preset)] || '';
      // A metric can add a note of its own (contextKey), such as the fragile configuration of CPC18.
      var metricInfo = getPresetMetrics()[state.metric] || {};
      if (metricInfo.contextKey && copy[metricInfo.contextKey]) {
        html += (html ? '<br><br>' : '') + copy[metricInfo.contextKey];
      }

      var profile = state.dataProfile;
      if (profile) {
        html += '<br>' + escapeHtml((profile.paired ? copy.tablePaired : copy.tableLoaded)
          .replace('{rows}', profile.rowsTotal)
          .replace('{models}', profile.modelsCount)
          .replace('{groups}', profile.completeGroups));
      }

      setHtml('case-context-note', html);
    }

    // Names by convention: the case `cpc18` is copy.presetCpc18, its note copy.caseContextCpc18, and the metric `mse`
    // copy.metricMse. So a new case or metric only needs its texts.
    function renderPresetTabs() {
      var copy = getCopy();
      window.StatMlvaUiCore.renderTabButtons({
        root: document.getElementById('preset-tabs'),
        active: state.preset,
        attrName: 'data-preset',
        items: Object.keys(PRESETS).map(function (preset) {
          return { id: preset, label: copy['preset' + capitalize(preset)] || preset };
        }),
        onSelect: function (preset) {
          if (preset === state.preset) return;
          state.preset = preset;
          state.metric = Object.keys(getPresetMetrics())[0];
          renderPresetTabs();
          loadData();
        }
      });
    }

    function renderMetricTabs() {
      var copy = getCopy();
      window.StatMlvaUiCore.renderTabButtons({
        root: document.getElementById('metric-tabs'),
        active: state.metric,
        attrName: 'data-metric',
        items: Object.keys(getPresetMetrics()).map(function (metric) {
          return { id: metric, label: getMetricLabel(metric, copy) };
        }),
        onSelect: function (metric) {
          if (metric === state.metric) return;
          state.metric = metric;
          loadData();
        }
      });
    }

    function renderModelList() {
      window.StatMlvaUiCore.renderModelChecklist({
        root: document.getElementById('model-list'),
        orderedModels: modelOrder(),
        selectedSet: state.selected,
        statsByModel: state.statsByModel,
        displayNameByModel: state.modelDisplayByKey,
        formatMetric: formatMetric,
        noDataText: getCopy().noData,
        onToggle: function (model, checked) {
          if (checked) state.selected.add(model);
          else state.selected.delete(model);
          renderSelection();
          markResultsStale();
        }
      });
    }

    function renderNormalityTable() {
      var tbody = document.getElementById('normality-table-body');
      if (!tbody) return;
      if (!window.StatMlvaNormalityCore || typeof window.StatMlvaNormalityCore.renderTable !== 'function') {
        tbody.innerHTML = '';
        return;
      }

      window.StatMlvaNormalityCore.renderTable({
        tbody: tbody,
        selectedModels: getSelectedOrdered(),
        dataByModel: state.dataByModel,
        statsByModel: state.statsByModel,
        displayNameByModel: state.modelDisplayByKey,
        colorByModel: state.modelColorByKey,
        normalityRows: state.lastNormalityRows,
        pending: state.simRunning,
        formatMetric: formatMetric,
        medianFn: median,
      });
      syncNormalityFamilyNote();
    }

    // Distribution that Monte Carlo fits to the metric.
    function metricMcFamily() {
      var info = getPresetMetrics()[state.metric];
      return String((info && info.mcFamily) || 'normal').toLowerCase();
    }

    // The normality note ends with what the article of the case says about that distribution. The page has the
    // sentences of every one, and only those of the current metric are shown.
    function syncNormalityFamilyNote() {
      var family = metricMcFamily();
      document.querySelectorAll('#normality-note [data-mc-family]').forEach(function (el) {
        el.hidden = el.getAttribute('data-mc-family') !== family;
      });
    }

    function histogramTitle() {
      var copy = getCopy();
      return metricMcFamily() === 'lognormal' ? copy.chartTitleLognormal : copy.chartTitle;
    }

    // The histogram of the selection, for the page and for its window. The curve over it is the family that Monte
    // Carlo fits to the metric (a lognormal for CPC18).
    function createHistogram(canvas) {
      var copy = getCopy();
      var selected = getSelectedOrdered();
      window.SharedChartLegend.setEmptyNote(canvas, selected.length ? '' : copy.noModelsToPlot);
      if (!selected.length) return null;
      return window.SharedHistogramNormalChart.createContinuousHistogramChart({
        canvas: canvas,
        series: selected.map(function (model) {
          return {
            label: state.modelDisplayByKey[model] || deriveModelDisplayName(model, null) || model,
            values: state.dataByModel[model] || [],
            mean: state.statsByModel[model].mean,
            std: state.statsByModel[model].std,
            color: state.modelColorByKey[model],
          };
        }),
        fit: metricMcFamily(),
        normalLabel: metricMcFamily() === 'lognormal' ? copy.lognormalLegendLabel : copy.normalLegendLabel,
        xTitle: getMetricLabel(state.metric, copy),
        yTitle: copy.countLabel,
        outOfViewNote: copy.outOfViewNote,
        // Clamp the X range to ±2.5σ — the point where the fitted normal has dropped
        // to ~4% of its peak (i.e. visually flat) — so the sparse outlier tail is
        // trimmed and the bulk stays readable. CPC18's BourginMLP is right-skewed
        // (stable data: median 1.00, maximum 1.58); ±2.5σ (0.70-1.31) keeps its real
        // spread (P95 1.23) while cutting the sparse tail. No-op for tight datasets
        // (their full extent already fits inside ±2.5σ).
        rangeMode: 'sigma',
        sigmaExtent: 2.5,
      });
    }

    function renderHistogram() {
      if (state.chart) state.chart.destroy();
      state.chart = createHistogram(document.getElementById('distribution-chart'));
      setText('chart-title', histogramTitle());
      window.SharedChartLegend.renderLegend(document.getElementById('distribution-legend'), state.chart);
      histogramWindow.redraw();
    }

    function renderChart() {
      if (histogramWindow) renderHistogram();
      if (typeof options.onRenderChart === 'function') {
        options.onRenderChart({
          selected: getSelectedOrdered(),
          dataByModel: state.dataByModel,
          displayByModel: state.modelDisplayByKey,
          colorByModel: state.modelColorByKey,
          metric: state.metric,
          preset: state.preset,
          conditionMeta: state.conditionMeta,
          seedDataByModel: state.seedDataByModel,
        });
      }
    }

    // Status line under the button: it keeps the key of its text, so it follows the language of the page.
    var simStatus = window.SharedSimStatus.create('sim-progress', function (key) {
      return getCopy()[key] || '';
    });

    // Only this shows or hides the results. What a tool draws among them, such as the curves of Standardizing, does not.
    function setResultsVisible(visible) {
      document.getElementById('results-section').classList.toggle('hidden', !visible);
    }

    function buildSimulationCacheKey(mcTrials, bsTrials) {
      var selected = getSelectedOrdered().slice();
      return [
        state.preset,
        state.metric,
        selected.join('|'),
        String(mcTrials),
        String(bsTrials),
        String(readShapiroTieDraws()),
      ].join('::');
    }

    // Draws of the Shapiro-Wilk p-value without ties. The MNIST article uses 20000 (Table A.3); 200 by default keeps
    // the browser fast, with the second figure within about 0.01 of the article values.
    function readShapiroTieDraws() {
      var input = document.getElementById('shapiro-ties-input');
      var draws = clampInt(input ? input.value : 200, 0, 20000, 200);
      if (input) input.value = String(draws);
      return draws;
    }

    function readTrialsConfig() {
      var mcTrialsInput = document.getElementById('mc-trials-input');
      var bsTrialsInput = document.getElementById('bs-trials-input');
      var mcTrials = clampInt(mcTrialsInput ? mcTrialsInput.value : 40000, 200, 300000, 40000);
      var bsTrials = clampInt(bsTrialsInput ? bsTrialsInput.value : 40000, 200, 300000, 40000);
      if (mcTrialsInput) mcTrialsInput.value = String(mcTrials);
      if (bsTrialsInput) bsTrialsInput.value = String(bsTrials);
      return { mcTrials: mcTrials, bsTrials: bsTrials };
    }

    // A computation is kept as data, and every text and table is written from it, so that they can be written
    // again when the language changes or when a selection that was already computed comes back.
    function restoreSimulationFromCache() {
      var trials = readTrialsConfig();
      var cached = state.simResultsCache[buildSimulationCacheKey(trials.mcTrials, trials.bsTrials)];
      if (!cached) return false;
      notifySimulationStart();
      renderSimulation(cached);
      setResultsVisible(true);
      simStatus.show('simDone', null, { type: 'ok' });
      return true;
    }

    // Line over the table of results: what was compared, with how many draws. Not every tool has it.
    function renderSimulationSummary(result) {
      var output = document.getElementById('sim-output');
      if (!output) return;
      var copy = getCopy();
      output.innerHTML = !result ? '' : copy.resultsSummary
        .replace('{count}', String(result.selected.length))
        .replace('{order}', escapeHtml(referenceOrderText(result.selected, 'best')))
        .replace('{orderMean}', escapeHtml(referenceOrderText(result.selected, 'mean')))
        .replace('{mcTrials}', String(result.mcTrials))
        .replace('{bsTrials}', String(result.bsTrials))
        + '<br><span class="hint">' + copy.simVariesNote + '</span>';
    }

    // Probability of a wrong order, for the tools whose page has that table.
    function renderSwitchedTable(result) {
      var body = document.getElementById('results-table-body');
      if (body) body.innerHTML = result ? switchedRowsHtml(result.switchedRows || []) : '';
    }

    function switchedRowsHtml(rows) {
      return rows.map(function (row) {
        return '<tr>' +
          '<td class="shared-cell-num">' + row.n_samples + '</td>' +
          '<td class="shared-cell-num">' + formatPct(row.montecarlo_p_switched) + '</td>' +
          '<td class="shared-cell-num">' + formatPct(row.bootstrap_p_switched) + '</td>' +
          '<td class="shared-cell-num">' + formatPct(row.montecarlo_p_switched_mean) + '</td>' +
          '<td class="shared-cell-num">' + formatPct(row.bootstrap_p_switched_mean) + '</td>' +
        '</tr>';
      }).join('');
    }

    // For what a tool computes by itself from the same selection, such as the curves of Standardizing.
    function notifySimulationStart() {
      if (typeof options.onSimulationStart !== 'function') return;
      options.onSimulationStart({
        selected: getSelectedOrdered(),
        dataByModel: state.dataByModel,
        displayByModel: state.modelDisplayByKey,
        colorByModel: state.modelColorByKey,
        metric: state.metric,
        preset: state.preset,
      });
    }

    // For what only one tool draws from the computation, such as the decision trees. Without a result, it clears.
    function notifySimulation(result) {
      if (typeof options.onSimulationResult !== 'function') return;
      options.onSimulationResult({
        result: result,
        copy: getCopy(),
        preset: state.preset,
        displayByModel: state.modelDisplayByKey,
        formatPct: formatPct,
      });
    }

    // Writes a computation, or nothing when there is none for this selection or it failed.
    function renderSimulation(result) {
      state.lastSimulation = result;
      state.lastNormalityRows = result ? result.normalityRows : null;
      renderSimulationSummary(result);
      renderSwitchedTable(result);
      renderNormalityTable();
      notifySimulation(result);
    }

    function clampInt(value, min, max, fallback) {
      var n = Number(value);
      if (!Number.isFinite(n)) return fallback;
      n = Math.round(n);
      if (n < min) return min;
      if (n > max) return max;
      return n;
    }

    function markResultsStale() {
      state.simJobId += 1;
      state.simRunning = false;
      simStatus.clear();
      document.getElementById('run-sim').disabled = false;
      if (restoreSimulationFromCache()) return;
      renderSimulation(null);
      setResultsVisible(false);
    }

    // Order of the selected models from best to worst by a statistic of all their runs, the reference of the
    // misranking table: the best run ('best') or the mean ('mean').
    function referenceOrderText(models, statKey) {
      var lower = metricLowerIsBetter();
      var value = function (m) {
        var st = state.statsByModel[m] || {};
        if (statKey === 'mean') return st.mean;
        return lower ? st.min : st.max;
      };
      return models.slice().sort(function (a, b) {
        return lower ? value(a) - value(b) : value(b) - value(a);
      }).map(function (m) { return state.modelDisplayByKey[m] || m; }).join(', ');
    }

    function escapeHtml(value) {
      return String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    // The simulation, in Python, works with higher-is-better values. For a metric where lower is better, the data are
    // negated here, only for it, so its best is max(-error) = min(error). What the page shows stays positive.
    function requestPythonAnalysis(selected, mcTrials, bsTrials) {
      var data = state.dataByModel;
      if (metricLowerIsBetter()) {
        data = {};
        selected.forEach(function (model) {
          data[model] = state.dataByModel[model].map(function (value) { return -value; });
        });
      }
      var profile = state.dataProfile || {};
      return window.StatMlvaSimulationCore.requestAnalysis({
        apiBaseUrl: getApiBaseUrl(),
        selectedModels: selected,
        dataByModel: data,
        montecarloTrials: mcTrials,
        bootstrapTrials: bsTrials,
        nSamplesMin: 1,
        nSamplesMax: 5,
        analysisMode: resultsMode,
        mcFamily: metricMcFamily(),
        shapiroTieDraws: readShapiroTieDraws(),
        lowerIsBetter: metricLowerIsBetter(),
        pairingMode: profile.paired ? 'paired' : 'unpaired',
        groupingField: profile.groupingField || '',
        conditionMeta: state.conditionMeta,
        timeoutMs: 25000,
      });
    }

    async function runSimulation() {
      var runBtn = document.getElementById('run-sim');
      var jobId = ++state.simJobId;

      function finish(key, type) {
        state.simRunning = false;
        runBtn.disabled = false;
        simStatus.show(key, null, { type: type });
      }

      notifySimulationStart();
      runBtn.disabled = true;
      state.simRunning = true;
      renderSimulation(null);
      simStatus.show('simComputing', null, { busy: true });
      await new Promise(window.SharedUiCore.afterPaint);

      var selected = getSelectedOrdered();
      if (selected.length < 2) {
        setResultsVisible(false);
        finish('notEnoughModels', 'error');
        return;
      }

      var trials = readTrialsConfig();
      var result = { selected: selected, mcTrials: trials.mcTrials, bsTrials: trials.bsTrials };

      // The results show at once, with what is ready, except the trees of the ablations: their place would be empty.
      if (resultsMode !== 'ablation') setResultsVisible(true);
      renderSimulationSummary(result);

      try {
        var apiResult = await requestPythonAnalysis(selected, trials.mcTrials, trials.bsTrials);
        if (jobId !== state.simJobId) return;

        result.normalityRows = Array.isArray(apiResult && apiResult.normality) ? apiResult.normality : null;
        result.switchedRows = Array.isArray(apiResult && apiResult.switched) ? apiResult.switched : [];
        result.decisionRows = Array.isArray(apiResult && apiResult.decision_paths) ? apiResult.decision_paths : [];
        result.expectedOrder = (apiResult && apiResult.expected_order) || [];

        if (!result.decisionRows.length && !result.switchedRows.length) throw new Error('The analysis returned no rows');

        state.simResultsCache[buildSimulationCacheKey(trials.mcTrials, trials.bsTrials)] = result;
        finish('simDone', 'ok');
        renderSimulation(result);
        setResultsVisible(true);
      } catch (error) {
        if (jobId !== state.simJobId) return;
        console.error('[' + options.toolId + ']', error);
        finish('simFailed', 'error');
        renderSimulation(null);
      }
    }

    // Everything that shows the selected models.
    function renderSelection() {
      renderModelList();
      renderModelSummaryTable();
      renderChart();
      renderNormalityTable();
    }

    function selectModels(models) {
      state.selected = new Set(models);
      renderSelection();
      markResultsStale();
    }

    function bindEvents() {
      modelSummarySort = window.SharedTableSort.create(document.getElementById('model-summary-table'), {
        onChange: renderModelSummaryTable
      });

      document.getElementById('btn-all').addEventListener('click', function () { selectModels(modelOrder()); });
      document.getElementById('btn-clear').addEventListener('click', function () { selectModels([]); });
      document.getElementById('run-sim').addEventListener('click', runSimulation);

      if (histogramWindow) {
        var openHistogram = function () { histogramWindow.open({ title: histogramTitle, draw: createHistogram }); };
        document.getElementById('btn-expand-chart').addEventListener('click', openHistogram);
        window.SharedChartInteractions.attach({
          canvas: document.getElementById('distribution-chart'),
          getChart: function () { return state.chart; },
          onActivate: openHistogram,
          readonly: true,
        });
      }

      // A setting that changes, with the buttons or typed, leaves the results without effect.
      document.querySelectorAll('.sim-config-block input').forEach(function (input) {
        input.addEventListener('change', markResultsStale);
      });
    }

    // The fixed texts are in the page. These depend on the case, the metric, or the results.
    function applyLanguage() {
      var copy = getCopy();
      renderCaseContext(copy);
      renderPresetTabs();
      renderMetricTabs();
      renderSelection();
      if (state.lastSimulation) renderSimulation(state.lastSimulation);
    }

    // Data of a metric: a table with a row per run, or files with a list of values per model.
    function fetchMetricData(metricInfo) {
      function read(path) {
        return fetch(path, { cache: 'no-store' }).then(function (res) { return res.text(); });
      }
      if (metricInfo.table) {
        return read(metricInfo.table.file).then(function (raw) { return buildDataFromCsvTable(raw, metricInfo.table); });
      }
      return Promise.all(getMetricFiles(metricInfo).map(read)).then(function (raws) {
        var data = { map: {}, order: [] };
        raws.forEach(function (raw) { mergeParsedInto(data.map, data.order, window.StatToolCore.parseInlineYamlArrayMap(raw)); });
        return data;
      });
    }

    function showData(data) {
      state.dataByModel = data.map;
      state.dataModelOrder = data.order;
      state.statsByModel = computeStats(data.map);
      state.modelDisplayByKey = {};
      data.order.forEach(function (model) {
        state.modelDisplayByKey[model] = (data.displayByModel || {})[model] || deriveModelDisplayName(model, null) || model;
      });
      rebuildModelColorMap();
      state.dataProfile = data.profile || null;
      state.conditionMeta = data.conditionMeta || null;
      state.seedDataByModel = data.seedDataByModel || null;
      renderCaseContext(getCopy());
      renderMetricTabs();
      selectModels(resolveAutoselection(modelOrder()));
    }

    // Files that fail to load leave the page without models, and the list says so. When the user has already gone to
    // another metric, what arrives late is not shown.
    function loadData() {
      var load = ++state.loadId;
      fetchMetricData(getPresetMetrics()[state.metric])
        .catch(function () { return { map: {}, order: [] }; })
        .then(function (data) { if (load === state.loadId) showData(data); });
    }

    function run() {
      state.metric = Object.keys(getPresetMetrics())[0];
      if (chartMode === 'histogram') histogramWindow = window.SharedChartInteractions.createWindow('chart-modal-overlay');
      bindEvents();
      window.SharedToolPageShell.initToolPage({
        toolId: options.toolId,
        i18nApi: i18nApi,
        onApplyLanguage: function (_copy, lang) {
          state.lang = lang;
          applyLanguage();
        },
        onApplyTheme: function () {
          // The data colours change with the theme, so the swatches of the tables do too.
          rebuildModelColorMap();
          renderChart();
          renderModelSummaryTable();
          renderNormalityTable();
        },
      });
      loadData();
    }

    document.addEventListener('DOMContentLoaded', run);
  }

  window.StatMlvaComparisonCore = {
    init: init,
  };
})();