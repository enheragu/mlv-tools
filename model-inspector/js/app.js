(function () {

  var state = {
    preset: 'mnist'
  };

  // ============================================================
  // MODEL DATA
  // ============================================================

  // layers: { conv, linear } layer counts and memory: size of the parameters in
  // 32-bit floating point, in MiB (06 Table 1, 02_methodology.tex:44-51, for MNIST;
  // 08 02_methodology.tex:29,44,47,50 for the CPC18 networks). null = no source.
  // YOLOCh3m memory: 25,858,057 parameters x 4 B, computed the same way.
  var MODELS = {
    mnist: [
      { name: 'SimplePerceptron',        type: 'Perceptron',        layers: { conv: 0,  linear: 1 }, params: 7850,      memory: 0.03 },
      { name: 'HiddenLayerPerceptron',   type: 'MLP',               layers: { conv: 0,  linear: 2 }, params: 636010,    memory: 2.4 },
      { name: 'DNN_6L',                  type: 'DNN',               layers: { conv: 0,  linear: 6 }, params: 11972510,  memory: 45.7 },
      { name: 'CNN_3L',                  type: 'CNN',               layers: { conv: 2,  linear: 1 }, params: 239006,    memory: 0.9 },
      { name: 'CNN_4L',                  type: 'CNN',               layers: { conv: 2,  linear: 2 }, params: 528306,    memory: 2.0 },
      { name: 'CNN_5L',                  type: 'CNN',               layers: { conv: 4,  linear: 1 }, params: 534270,    memory: 2.0 },
      { name: 'CNN_14L',                 type: 'CNN',               layers: { conv: 13, linear: 1 }, params: 5497226,   memory: 21.0 },
      { name: 'BatchNormMaxoutNetInNet', type: 'CNN (MaxOut-NIN)',  layers: { conv: 15, linear: 0 }, params: 425220,    memory: 1.6 }
    ],
    detection: [
      { name: 'YOLOCh3m', type: 'Object Detector (YOLOv8m)', type_es: 'Detector de objetos (YOLOv8m)', layers: null, params: 25858057, memory: 98.6,
        externalRef: 'https://docs.ultralytics.com/models/yolov8/' }
    ],
    cpc18: [
      { name: 'BEAST_GB',       type: 'Gradient-boosted trees (XGBoost, 978×d3)', type_es: 'Árboles con gradient boosting (XGBoost, 978×d3)', layers: null,                     params: null,  memory: null },
      { name: 'BourginMLP',     type: 'MLP (3 hidden)', type_es: 'MLP (3 capas ocultas)',layers: { conv: 0, linear: 4 }, params: 90576, memory: 0.35 },
      { name: 'ContextDepNet',  type: 'Context-dependent NN (sigmoid)', type_es: 'Red dependiente del contexto (sigmoide)',layers: { conv: 0, linear: 3 }, params: 2305,  memory: 0.01 },
      { name: 'SparseMLP',      type: 'Sparse MLP (Erdős–Rényi mask)', type_es: 'MLP disperso (máscara de Erdős–Rényi)',layers: { conv: 0, linear: 4 }, params: 90576, memory: 0.35 },
      { name: 'PsychForest',    type: 'Random forest (500 trees)', type_es: 'Random forest (500 árboles)',layers: null,                     params: null,  memory: null },
      { name: 'LinearLogistic', type: 'Single sigmoid neuron (logistic)', type_es: 'Neurona sigmoide única (logística)',layers: { conv: 0, linear: 1 }, params: 38,    memory: 0.001 }
    ]
  };

  // ============================================================
  // DATASET DATA
  // ============================================================

  // One dataset object per preset, or an array when a preset uses several
  // datasets (detection: KAIST and LLVIP); each one gets its own card.
  // Optional per-row `value_es` translates a stat value.
  var DATASETS = {
    mnist: {
      name: 'MNIST',
      fullName: 'Modified National Institute of Standards and Technology',
      year: 1998,
      citation: 'LeCun, Y., Bottou, L., Bengio, Y. &amp; Haffner, P. (1998). Gradient-Based Learning Applied to Document Recognition. <em>Proceedings of the IEEE</em>, 86(11), 2278–2324.',
      stats: [
        { label: 'Training samples', label_es: 'Muestras de entrenamiento', value: '60,000', value_es: '60\u00a0000' },
        { label: 'Test samples',     label_es: 'Muestras de test',          value: '10,000', value_es: '10\u00a0000' },
        { label: 'Image size',       label_es: 'Tamaño de imagen',          value: '28 × 28 px, grayscale', value_es: '28 × 28 px, escala de grises' },
        { label: 'Classes',          label_es: 'Clases',                    value: '10 (digits 0–9)', value_es: '10 (dígitos 0–9)' },
        { label: 'Format',           label_es: 'Formato',                   value: 'Grayscale PNG / IDX binary', value_es: 'PNG en escala de grises / IDX binario' }
      ],
      sampleLicense: { name: 'CC BY-SA 3.0', url: 'https://creativecommons.org/licenses/by-sa/3.0/' },
      sampleDir: 'assets/sample-images/mnist/',
      sampleFiles: [
        'image_0.png', 'image_1.png', 'image_2.png', 'image_3.png',
        'image_4.png', 'image_5.png', 'image_7.png', 'image_13.png',
        'image_15.png', 'image_17.png'
      ],
      sampleGroups: null
    },
    detection: [{
      name: 'KAIST',
      fullName: 'KAIST Multispectral Pedestrian Detection Benchmark',
      year: 2015,
      citation: 'Hwang, S., Park, J., Kim, N., Choi, Y. &amp; Kweon, I. S. (2015). Multispectral Pedestrian Detection: Benchmark Dataset and Baselines. <em>Proceedings of CVPR 2015</em>.',
      stats: [
        // Scenarios and model: 06 02_methodology.tex:73 (day and night) and :81,83
        // (the study uses the daylight images only, with HSVT and VTHS).
        { label: 'Image pairs',  label_es: 'Pares de imágenes', value: '95,000+', value_es: '95\u00a0000+' },
        { label: 'Modalities',   label_es: 'Modalidades',       value: 'RGB (visible) + LWIR (thermal)', value_es: 'RGB (visible) + LWIR (térmica)' },
        { label: 'Scenarios',    label_es: 'Escenarios',        value: 'Day and night, outdoor; the study uses the daytime images only', value_es: 'Día y noche, exteriores; el estudio usa solo las imágenes de día' },
        { label: 'Task',         label_es: 'Tarea',             value: 'Pedestrian detection', value_es: 'Detección de peatones' },
        { label: 'Model',        label_es: 'Modelo',            value: 'YOLOv8m with HSVT and VTHS early fusion', value_es: 'YOLOv8m con fusión temprana HSVT y VTHS' }
      ],
      sampleLicense: { name: 'CC BY-NC-SA 4.0', url: 'https://creativecommons.org/licenses/by-nc-sa/4.0/' },
      sampleDir: 'assets/sample-images/kaist/',
      sampleGroups: [
        { key: 'kaistDay', pairs: [
          { rgb: { subdir: 'day-rgb/',   file: 'train_set00_V000_visible_I01689.png' },
            lwir: { subdir: 'day-lwir/', file: 'train_set00_V000_lwir_I01689.jpg'    } },
          { rgb: { subdir: 'day-rgb/',   file: 'train_set02_V004_visible_I00451.png' },
            lwir: { subdir: 'day-lwir/', file: 'train_set02_V004_lwir_I00451.jpg'    } }
        ]}
      ]
    }, {
      // Figures: 06 02_methodology.tex:75 (pairs, split, size, locations, hours) and :83 (conditions);
      // 8–14 µm band from the LLVIP paper (arXiv v4). Sample pairs 010062 (train) and 210263 (test),
      // as released, shown under the LLVIP terms of use: non-commercial use, with a reference to the
      // LLVIP paper or a link to its website.
      name: 'LLVIP',
      fullName: 'A Visible-infrared Paired Dataset for Low-light Vision',
      year: 2021,
      citation: 'Jia, X., Zhu, C., Li, M., Tang, W. &amp; Zhou, W. (2021). LLVIP: A visible-infrared paired dataset for low-light vision. <em>Proceedings of the IEEE/CVF International Conference on Computer Vision Workshops</em>, 3489–3497; Jia, X., Zhu, C., Li, M., Tang, W., Liu, S. &amp; Zhou, W. (2023). <em>arXiv preprint</em> arXiv:2108.10831v4.',
      stats: [
        { label: 'Image pairs',  label_es: 'Pares de imágenes', value: '15,488 (updated version, 2023)', value_es: '15 488 (versión actualizada, 2023)' },
        { label: 'Split',        label_es: 'Partición',         value: '12,025 train / 3463 test (official)', value_es: '12 025 de entrenamiento / 3463 de test (oficial)' },
        { label: 'Image size',   label_es: 'Tamaño de imagen',  value: '1280 × 1024 px, as released', value_es: '1280 × 1024 px, tal como se publica' },
        { label: 'Modalities',   label_es: 'Modalidades',       value: 'RGB (visible) + LWIR (thermal, 8–14 µm)', value_es: 'RGB (visible) + LWIR (térmica, 8–14 µm)' },
        { label: 'Scenarios',    label_es: 'Escenarios',        value: 'Static cameras, 26 locations, 6–10 p.m., mostly very dark scenes', value_es: 'Cámaras estáticas, 26 ubicaciones, de 18 a 22 h, la mayoría muy oscuras' },
        { label: 'Task',         label_es: 'Tarea',             value: 'Pedestrian detection', value_es: 'Detección de peatones' },
        { label: 'Conditions',   label_es: 'Condiciones',       value: 'VT and VTHS fusion, each without CLAHE or with CLAHE on the visible image, the thermal image, or both (8 conditions)', value_es: 'Fusión VT y VTHS, cada una sin CLAHE o con CLAHE en la imagen visible, en la térmica o en ambas (8 condiciones)' }
      ],
      termsOfUse: { url: 'https://github.com/bupt-ai-cz/LLVIP/blob/main/Term%20of%20Use%20and%20License.md' },
      website: 'https://bupt-ai-cz.github.io/LLVIP/',
      sampleDir: 'assets/sample-images/llvip/',
      sampleGroups: [
        { key: 'llvipNight', pairs: [
          { rgb: { subdir: 'visible/',   file: '210263.jpg' },
            lwir: { subdir: 'infrared/', file: '210263.jpg' } },
          { rgb: { subdir: 'visible/',   file: '010062.jpg' },
            lwir: { subdir: 'infrared/', file: '010062.jpg' } }
        ]}
      ]
    }],
    cpc18: {
      name: 'CPC18',
      fullName: 'Choice Prediction Competition 2018',
      year: 2018,
      citation: 'Plonsky, O., Apel, R., Erev, I., Ert, E. &amp; Tennenholtz, M. (2018). When and how can social scientists add value to data scientists? A choice prediction competition for human decision making. <em>Technical report</em>; data: Zenodo record 2571510.',
      stats: [
        { label: 'Task',            label_es: 'Tarea',                  value: 'Predicting human risky choice (binary monetary gambles)', value_es: 'Predecir la elección humana bajo riesgo (apuestas monetarias binarias)' },
        { label: 'Target',          label_es: 'Objetivo',               value: 'Aggregate B-rate (probability humans chose option B)', value_es: 'B-rate agregado (probabilidad de que las personas elijan la opción B)' },
        { label: 'Train',           label_es: 'Entrenamiento',          value: '208 problems / 1,040 rows (problem × block)', value_es: '208 problemas / 1040 filas (problema × bloque)' },
        { label: 'Test',            label_es: 'Test',                   value: '60 problems / 300 rows (canonical hidden split)', value_es: '60 problemas / 300 filas (partición oculta canónica)' },
        { label: 'Features',        label_es: 'Características',         value: '37 BEAST-derived features (numeric + one-hot + engineered)', value_es: '37 características derivadas de BEAST (numéricas, one-hot y construidas)' },
        { label: 'Metric',          label_es: 'Métrica',                value: 'Mean MSE of predicted choice rate (×100), lower is better', value_es: 'MSE medio de la tasa de elección predicha (×100); cuanto menor, mejor' },
        { label: 'Best published',  label_es: 'Mejor publicado',        value: 'BEAST-GB ≈ 0.57 (×100); competition winner', value_es: 'BEAST-GB ≈ 0.57 (×100); ganador de la competición' },
        { label: 'Format',          label_es: 'Formato',                value: 'Tabular (engineered numeric features), no images', value_es: 'Tabular (características numéricas construidas), sin imágenes' }
      ],
      sampleDir: null,
      sampleFiles: [],
      sampleGroups: null
    }
  };

  // ============================================================
  // SAMPLE IMAGES
  // ============================================================

  var viewer = null;
  var samples = [];   // pictures of the current use case, in page order: { src, alt, caption, className }

  function sampleTile(picture, cellClass, overlay) {
    samples.push(picture);
    return '<button type="button" class="gallery-item ' + cellClass + '" data-sample="' + (samples.length - 1) + '">' +
      '<img src="' + picture.src + '" alt="' + picture.alt + '" loading="lazy">' +
      (overlay ? '<span class="gallery-item-overlay"><span>' + overlay + '</span></span>' : '') +
      '</button>';
  }

  // ============================================================
  // HELPERS
  // ============================================================

  function getLang() {
    return window.ModelInspectorI18n.getLang();
  }

  function getCopy() {
    return window.ModelInspectorI18n.getCopy(getLang());
  }

  // Field of a model or a dataset in the language of the page: `type_es` over `type`, when there is one.
  function localized(record, field) {
    return (getLang() === 'es' && record[field + '_es']) || record[field];
  }

  function externalLink(url, text, className) {
    return '<a' + (className ? ' class="' + className + '"' : '') + ' href="' + url + '" target="_blank" rel="noopener noreferrer">' + text + '</a>';
  }

  // A cell is its content, or { html, className } when it needs a class. The first one names the row.
  function tableRows(rows) {
    return rows.map(function (cells) {
      return '<tr>' + cells.map(function (cell, i) {
        var tag = i === 0 ? 'th scope="row"' : 'td';
        var className = cell.className ? ' class="' + cell.className + '"' : '';
        return '<' + tag + className + '>' + (cell.html || cell) + '</' + tag.slice(0, 2) + '>';
      }).join('') + '</tr>';
    }).join('');
  }

  function fmtParams(n) {
    if (n === null || n === undefined) return '—';
    if (n >= 1e6) return (n / 1e6).toFixed(2) + ' M';
    if (n >= 1e4) return (n / 1e3).toFixed(1) + ' K';
    if (n >= 1e3) return (n / 1e3).toFixed(2) + ' K';
    return String(n);
  }

  function fmtMemory(n) {
    if (n === null || n === undefined) return '—';
    if (n < 0.1) return '< 0.1 MiB';
    return n.toFixed(1) + ' MiB';
  }

  function fmtLayers(l) {
    return l ? l.conv + ' / ' + l.linear : '—';
  }

  // Value of a column for its sorting; layers sort by their total, then by conv. layers.
  function sortValue(m, key) {
    if (key === 'layers') return m.layers ? (m.layers.conv + m.layers.linear) * 100 + m.layers.conv : null;
    return m[key];
  }

  // ============================================================
  // DIAGRAM WINDOW (js/architectures.js)
  // ============================================================

  function openDiagram(modelName) {
    document.getElementById('diagram-modal-title').textContent = modelName + ' — ' + getCopy().diagramTitle;
    document.getElementById('diagram-modal-content').innerHTML = window.ModelArchitectures.html(modelName);
    document.getElementById('diagram-modal-overlay').classList.remove('hidden');
  }

  function closeDiagram() {
    document.getElementById('diagram-modal-overlay').classList.add('hidden');
  }

  // ============================================================
  // MODEL TABLE
  // ============================================================

  var modelSort = null;

  function renderModels() {
    var copy = getCopy();
    var models = modelSort.apply(MODELS[state.preset], sortValue);
    document.getElementById('models-table-body').innerHTML = tableRows(models.map(function (m) {
      var architecture = window.ModelArchitectures.has(m.name)
        ? '<button type="button" class="btn-ghost btn-sm" data-diagram="' + m.name + '">' + copy.viewDiagram + '</button>'
        : externalLink(m.externalRef, copy.externalDocs, 'btn-ghost btn-sm');
      return [
        { html: m.name, className: 'model-name' },
        { html: localized(m, 'type'), className: 'shared-cell-text' },
        fmtLayers(m.layers),
        fmtParams(m.params),
        fmtMemory(m.memory),
        { html: architecture, className: 'shared-cell-action' }
      ];
    }));
    document.getElementById('models-note').hidden = state.preset !== 'detection';
  }

  // ============================================================
  // DATASET INFO
  // ============================================================

  function renderDatasets() {
    samples = [];
    document.getElementById('dataset-info-section').innerHTML = [].concat(DATASETS[state.preset]).map(renderDatasetCard).join('');
  }

  function renderDatasetCard(dataset) {
    var copy = getCopy();
    var stats = dataset.stats.map(function (s) {
      return '<tr><th scope="row">' + localized(s, 'label') + '</th><td>' + localized(s, 'value') + '</td></tr>';
    }).join('');

    var images = dataset.sampleGroups ? pairedSamples(dataset, copy) : dataset.sampleFiles.length ? digitSamples(dataset, copy) : '';

    var notes = ['<strong>' + copy.citationLabel + ':</strong> ' + dataset.citation];
    if (dataset.sampleLicense) {
      notes.push('<strong>' + copy.sampleLicenseLabel + ':</strong> ' + externalLink(dataset.sampleLicense.url, dataset.sampleLicense.name));
    }
    if (dataset.termsOfUse) {
      notes.push('<strong>' + copy.termsOfUseLabel + ':</strong> ' + externalLink(dataset.termsOfUse.url, copy.termsOfUseText) +
        ' · ' + externalLink(dataset.website, copy.datasetWebsiteLink));
    }
    if (!images) notes.push(copy.datasetNoSamplesCpc18);

    return '<div class="panel card">' +
        '<h3 class="shared-card-title">' + copy.datasetTitle + ': ' + dataset.name + '</h3>' +
        '<p class="inspector-dataset-fullname">' + dataset.fullName + ' (' + dataset.year + ')</p>' +
        '<div class="inspector-dataset-body">' +
          '<div>' +
            '<table class="inspector-stat-table"><tbody>' + stats + '</tbody></table>' +
            notes.map(function (note) { return '<p class="inspector-dataset-note">' + note + '</p>'; }).join('') +
          '</div>' +
          (images ? '<div><h4 class="inspector-subtitle">' + copy.sampleImagesTitle + '</h4>' + images + '</div>' : '') +
        '</div>' +
      '</div>';
  }

  // KAIST and LLVIP: visible and thermal image of the same scene, side by side.
  function pairedSamples(dataset, copy) {
    return dataset.sampleGroups.map(function (group) {
      var pairs = group.pairs.map(function (pair, i) {
        return '<div class="sample-pair">' + [[pair.rgb, 'RGB'], [pair.lwir, 'LWIR']].map(function (side) {
          var text = copy[group.key] + ' · ' + copy.sceneLabel + ' ' + (i + 1) + ' — ' + side[1];
          return sampleTile({ src: dataset.sampleDir + side[0].subdir + side[0].file, alt: text, caption: text }, 'sample-pair-tile', side[1]);
        }).join('') + '</div>';
      }).join('');
      return '<h5 class="sample-group-label">' + copy[group.key] + '</h5><div class="sample-pairs">' + pairs + '</div>';
    }).join('');
  }

  function digitSamples(dataset, copy) {
    return '<div class="digit-gallery">' + dataset.sampleFiles.map(function (file, i) {
      var text = copy.mnistSampleAlt + ' ' + (i + 1);
      return sampleTile({ src: dataset.sampleDir + file, alt: text, caption: text, className: 'digit-enlarged' }, 'digit-tile');
    }).join('') + '</div>';
  }

  // ============================================================
  // HARDWARE
  // ============================================================

  // Machines of each study. The main-run text comes from the i18n file (sources there); the
  // cross-machine tables read the same raw_data files as the Replication Across Machines tool.
  var HARDWARE = {
    mnist: { mainKey: 'hwMainMnist', file: '../raw_data/mnist_gpu_cells.json' },
    detection: { mainKey: 'hwMainDetection', file: null },
    cpc18: { mainKey: 'hwMainCpc18', file: '../raw_data/cpc18_machines_fragile.json', stableFile: '../raw_data/cpc18_machines.json' }
  };
  var hwData = {};

  function fetchJson(url) {
    if (!url) return Promise.resolve(null);
    if (url in hwData) return Promise.resolve(hwData[url]);
    return fetch(url, { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; })
      .then(function (j) { hwData[url] = j; return j; });
  }

  function escHtml(text) {
    return String(text).replace(/[&<>"]/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch];
    });
  }

  function hwTable(title, headings, rows) {
    return '<h4 class="inspector-subtitle">' + title + '</h4>' +
      '<div class="shared-results-table-wrap"><table class="shared-results-table shared-results-table--zebra shared-results-table--dense shared-results-table--wrap">' +
      '<thead><tr>' + headings.map(function (heading) { return '<th scope="col">' + heading + '</th>'; }).join('') + '</tr></thead>' +
      '<tbody>' + tableRows(rows.map(function (row) {
        return row.map(function (value) { return value === null || value === undefined ? '—' : escHtml(value); });
      })) + '</tbody></table></div>';
  }

  function renderHardware() {
    var preset = state.preset;
    var cfg = HARDWARE[preset];
    Promise.all([fetchJson(cfg.file), fetchJson(cfg.stableFile)]).then(function (res) {
      if (state.preset !== preset) return;
      var copy = getCopy();
      var main = res[0], stable = res[1];
      var html = '';
      if (main && main.study === 'mnist_gpu') {
        html += hwTable(copy.hwCellsTitle, [copy.hwColCell, copy.hwColGpu, copy.hwColArch, copy.hwColSms, copy.hwColStack, copy.hwColRuns],
          main.units.map(function (u) { return [u.id, u.gpu, u.architecture, u.sm_count, u.stack, u.n_trials]; }));
      } else if (main) {
        var inStable = {};
        ((stable && stable.units) || []).forEach(function (u) { inStable[u.id] = true; });
        html += hwTable(copy.hwMachinesTitle,
          [copy.hwColMachine, copy.hwColRole, copy.hwColCpu, copy.hwColNativeTier, copy.hwColRunTier, copy.hwColDispatch, copy.hwColOs, copy.hwColPath, copy.hwColStable],
          main.units.map(function (u) {
            return [u.id, (copy.hwRoles && copy.hwRoles[u.role]) || u.role, u.cpu_model, u.native_tier, u.run_tier, u.blas_dispatch, [u.os, u.kernel].filter(Boolean).join(' / '), u.path,
              inStable[u.id] ? copy.hwYes : copy.hwNo];
          }));
        if (main.fingerprints && main.fingerprints.length) {
          html += hwTable(copy.hwFingerprintsTitle, [copy.hwColMachine, copy.hwColProbes, copy.hwColVendor, copy.hwColTier, copy.hwColInitHash, copy.hwColTrainedHash],
            main.fingerprints.map(function (f) { return [f.unit, f.probes, f.vendor, f.tier, f.init_hash, f.trained_hash]; }));
        }
      }
      document.getElementById('hardware-main').textContent = copy[cfg.mainKey];
      document.getElementById('hardware-tables').innerHTML = html;
      document.getElementById('hardware-link').hidden = !main;
    });
  }

  // ============================================================
  // TABS
  // ============================================================

  function renderPresetTabs() {
    var copy = getCopy();
    StatMlvaUiCore.renderTabButtons({
      root: document.getElementById('preset-tabs'),
      active: state.preset,
      attrName: 'data-preset',
      className: 'shared-tab',
      items: [
        { id: 'mnist',     label: copy.presetMnist },
        { id: 'detection', label: copy.presetDetection },
        { id: 'cpc18',     label: copy.presetCpc18 }
      ],
      onSelect: function (preset) {
        if (preset === state.preset) return;
        state.preset = preset;
        modelSort.reset();
        renderAll();
      }
    });
  }

  // ============================================================
  // INIT
  // ============================================================

  function renderAll() {
    renderPresetTabs();
    renderModels();
    renderDatasets();
    renderHardware();
  }

  function init() {
    viewer = SharedLightbox.create('inspector-lightbox');
    document.getElementById('dataset-info-section').addEventListener('click', function (event) {
      var tile = event.target.closest('[data-sample]');
      if (tile) viewer.open(samples, Number(tile.getAttribute('data-sample')));
    });

    modelSort = SharedTableSort.create(document.getElementById('models-table'), { onChange: renderModels });
    document.getElementById('models-table-body').addEventListener('click', function (event) {
      var button = event.target.closest('[data-diagram]');
      if (button) openDiagram(button.getAttribute('data-diagram'));
    });
    document.getElementById('btn-close-diagram').addEventListener('click', closeDiagram);

    SharedToolPageShell.initToolPage({
      toolId: 'ModelInspector',
      i18nApi: window.ModelInspectorI18n,
      onApplyLanguage: renderAll
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
