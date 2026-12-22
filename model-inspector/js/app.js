(function () {
  if (window.ModelInspectorApp) return;

  var state = {
    preset: 'mnist',
    sortKey: null,
    sortDir: 1,
    diagramModelName: null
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
      { name: 'SimplePerceptron',        type: 'Perceptron',        layers: { conv: 0,  linear: 1 }, params: 7850,      memory: 0.03, hasDiagram: true },
      { name: 'HiddenLayerPerceptron',   type: 'MLP',               layers: { conv: 0,  linear: 2 }, params: 636010,    memory: 2.4,  hasDiagram: true },
      { name: 'DNN_6L',                  type: 'DNN',               layers: { conv: 0,  linear: 6 }, params: 11972510,  memory: 45.7, hasDiagram: true },
      { name: 'CNN_3L',                  type: 'CNN',               layers: { conv: 2,  linear: 1 }, params: 239006,    memory: 0.9,  hasDiagram: true },
      { name: 'CNN_4L',                  type: 'CNN',               layers: { conv: 2,  linear: 2 }, params: 528306,    memory: 2.0,  hasDiagram: true },
      { name: 'CNN_5L',                  type: 'CNN',               layers: { conv: 4,  linear: 1 }, params: 534270,    memory: 2.0,  hasDiagram: true },
      { name: 'CNN_14L',                 type: 'CNN',               layers: { conv: 13, linear: 1 }, params: 5497226,   memory: 21.0, hasDiagram: true },
      { name: 'BatchNormMaxoutNetInNet', type: 'CNN (MaxOut-NIN)',  layers: { conv: 15, linear: 0 }, params: 425220,    memory: 1.6,  hasDiagram: true }
    ],
    detection: [
      { name: 'YOLOCh3m', type: 'Object Detector (YOLOv8m)', type_es: 'Detector de objetos (YOLOv8m)', layers: null, params: 25858057, memory: 98.6, hasDiagram: false,
        externalRef: 'https://docs.ultralytics.com/models/yolov8/' }
    ],
    cpc18: [
      { name: 'BEAST_GB',       type: 'Gradient-boosted trees (XGBoost, 978×d3)', type_es: 'Árboles con gradient boosting (XGBoost, 978×d3)', layers: null,                     params: null,  memory: null,  hasDiagram: true },
      { name: 'BourginMLP',     type: 'MLP (3 hidden)', type_es: 'MLP (3 capas ocultas)',layers: { conv: 0, linear: 4 }, params: 90576, memory: 0.35,  hasDiagram: true },
      { name: 'ContextDepNet',  type: 'Context-dependent NN (sigmoid)', type_es: 'Red dependiente del contexto (sigmoide)',layers: { conv: 0, linear: 3 }, params: 2305,  memory: 0.01,  hasDiagram: true },
      { name: 'SparseMLP',      type: 'Sparse MLP (Erdős–Rényi mask)', type_es: 'MLP disperso (máscara de Erdős–Rényi)',layers: { conv: 0, linear: 4 }, params: 90576, memory: 0.35,  hasDiagram: true },
      { name: 'PsychForest',    type: 'Random forest (500 trees)', type_es: 'Random forest (500 árboles)',layers: null,                     params: null,  memory: null,  hasDiagram: true },
      { name: 'LinearLogistic', type: 'Single sigmoid neuron (logistic)', type_es: 'Neurona sigmoide única (logística)',layers: { conv: 0, linear: 1 }, params: 38,    memory: 0.001, hasDiagram: true }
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
      authors: 'LeCun, Y., Bottou, L., Bengio, Y. &amp; Haffner, P.',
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
      authors: 'Hwang, S., Park, J., Kim, N., Choi, Y. &amp; Kweon, I. S.',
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
      authors: 'Plonsky, O., Apel, R., Erev, I., Ert, E. &amp; Tennenholtz, M.',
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
  // LIGHTBOX
  // ============================================================

  var lbItems = [];        // { src, text } – flat list for current preset
  var lbIndex = -1;

  function lbOpen(idx) {
    if (idx < 0 || idx >= lbItems.length) return;
    lbIndex = idx;
    var item = lbItems[idx];
    var lb    = document.getElementById('inspector-lightbox');
    var img   = document.getElementById('inspector-lb-img');
    var cap   = document.getElementById('inspector-lb-caption');
    var ctr   = document.getElementById('inspector-lb-counter');
    if (!lb || !img) return;

    img.style.visibility = 'hidden';
    img.removeAttribute('src');
    img.alt = '';
    if (item.pixelArt) {
      img.setAttribute('data-pixel-art', '1');
    } else {
      img.removeAttribute('data-pixel-art');
    }
    lb.classList.add('active', 'is-loading');
    document.body.style.overflow = 'hidden';

    if (cap) cap.textContent = item.text;
    if (ctr) ctr.textContent = (idx + 1) + ' / ' + lbItems.length;

    var loader = new Image();
    loader.onload = function () {
      if (lbIndex !== idx) return;
      img.src = item.src;
      img.alt = item.text;
      img.style.visibility = '';
      lb.classList.remove('is-loading');
    };
    loader.onerror = loader.onload;
    loader.src = item.src;
  }

  function lbClose() {
    var lb  = document.getElementById('inspector-lightbox');
    var img = document.getElementById('inspector-lb-img');
    if (lb) lb.classList.remove('active', 'is-loading');
    if (img) { img.removeAttribute('src'); img.style.visibility = ''; }
    document.body.style.overflow = '';
    lbIndex = -1;
  }

  function lbNav(dir) {
    if (!lbItems.length) return;
    lbOpen((lbIndex + dir + lbItems.length) % lbItems.length);
  }

  // ============================================================
  // MERMAID DIAGRAM SOURCES
  // ============================================================

  var DIAGRAMS = {
    SimplePerceptron: `graph TD
    input_image("Input Image (28x28, 1ch)"):::noBox
    Linear_fc1("<b>Linear</b>(784, 10)"):::blockStyle
    output("Output (10)"):::noBox


    input_image --> Linear_fc1
    Linear_fc1 --> output`,

    HiddenLayerPerceptron: `graph TD
    input_image("Input Image (28x28, 1ch)"):::noBox
    Linear_fc1("<b>Linear</b>(784, 800)"):::blockStyle
    Linear_fc2("<b>Linear</b>(800, 10)"):::blockStyle
    output("Output (10)"):::noBox


    input_image --> Linear_fc1
    Linear_fc1 --> Linear_fc2
    Linear_fc2 --> output`,

    DNN_6L: `graph TD
    input_image("Input Image (28x28, 1ch)"):::noBox
    Linear_fc1("<b>Linear</b>(784, 2500)"):::blockStyle
    Linear_fc2("<b>Linear</b>(2500, 2000)"):::blockStyle
    Linear_fc3("<b>Linear</b>(2000, 1500)"):::blockStyle
    Linear_fc4("<b>Linear</b>(1500, 1000)"):::blockStyle
    Linear_fc5("<b>Linear</b>(1000, 500)"):::blockStyle
    Linear_fc6("<b>Linear</b>(500, 10)"):::blockStyle
    output("Output (10)"):::noBox


    input_image --> Linear_fc1
    Linear_fc1 --> Linear_fc2
    Linear_fc2 --> Linear_fc3
    Linear_fc3 --> Linear_fc4
    Linear_fc4 --> Linear_fc5
    Linear_fc5 --> Linear_fc6
    Linear_fc6 --> output`,

    CNN_3L: `graph TD
    input_image("Input Image (28x28, 1ch)"):::noBox
    Conv2d_0("<b>Conv2d</b>((5, 5), 64ch); <b>BatchNorm2d</b>(64); <b>ReLU</b>"):::blockStyle
    MaxPool2d_3("<b>MaxPool2d</b>(2)"):::blockStyle
    Conv2d_4("<b>Conv2d</b>((5, 5), 128ch); <b>BatchNorm2d</b>(128); <b>ReLU</b>"):::blockStyle
    MaxPool2d_7("<b>MaxPool2d</b>(2)"):::blockStyle
    Linear_0("<b>Linear</b>(3200, 10); <b>BatchNorm1d</b>(10)"):::blockStyle
    output("Output (10)"):::noBox


    input_image --> Conv2d_0
    Conv2d_0 --> MaxPool2d_3
    MaxPool2d_3 --> Conv2d_4
    Conv2d_4 --> MaxPool2d_7
    MaxPool2d_7 --> Linear_0
    Linear_0 --> output`,

    CNN_4L: `graph TD
    input_image("Input Image (28x28, 1ch)"):::noBox
    Conv2d_0("<b>Conv2d</b>((5, 5), 64ch); <b>BatchNorm2d</b>(64); <b>ReLU</b>"):::blockStyle
    MaxPool2d_3("<b>MaxPool2d</b>(2)"):::blockStyle
    Conv2d_4("<b>Conv2d</b>((5, 5), 128ch); <b>BatchNorm2d</b>(128); <b>ReLU</b>"):::blockStyle
    MaxPool2d_7("<b>MaxPool2d</b>(2)"):::blockStyle
    Linear_0("<b>Linear</b>(3200, 100); <b>BatchNorm1d</b>(100)"):::blockStyle
    Linear_2("<b>Linear</b>(100, 10); <b>BatchNorm1d</b>(10)"):::blockStyle
    output("Output (10)"):::noBox


    input_image --> Conv2d_0
    Conv2d_0 --> MaxPool2d_3
    MaxPool2d_3 --> Conv2d_4
    Conv2d_4 --> MaxPool2d_7
    MaxPool2d_7 --> Linear_0
    Linear_0 --> Linear_2
    Linear_2 --> output`,

    CNN_5L: `graph TD
    input_image("Input Image (28x28, 1ch)"):::noBox
    Conv2d_0("<b>Conv2d</b>((5, 5), 32ch); <b>BatchNorm2d</b>(32); <b>ReLU</b>"):::blockStyle
    Conv2d_3("<b>Conv2d</b>((5, 5), 64ch); <b>BatchNorm2d</b>(64); <b>ReLU</b>"):::blockStyle
    MaxPool2d_6("<b>MaxPool2d</b>(2)"):::blockStyle
    Conv2d_7("<b>Conv2d</b>((5, 5), 96ch); <b>BatchNorm2d</b>(96); <b>ReLU</b>"):::blockStyle
    Conv2d_10("<b>Conv2d</b>((5, 5), 128ch); <b>BatchNorm2d</b>(128); <b>ReLU</b>"):::blockStyle
    MaxPool2d_13("<b>MaxPool2d</b>(2)"):::blockStyle
    Linear_0("<b>Linear</b>(2048, 10); <b>BatchNorm1d</b>(10)"):::blockStyle
    output("Output (10)"):::noBox


    input_image --> Conv2d_0
    Conv2d_0 --> Conv2d_3
    Conv2d_3 --> MaxPool2d_6
    MaxPool2d_6 --> Conv2d_7
    Conv2d_7 --> Conv2d_10
    Conv2d_10 --> MaxPool2d_13
    MaxPool2d_13 --> Linear_0
    Linear_0 --> output`,

    CNN_14L: `graph TD
    input_image("Input Image (28x28, 1ch)"):::noBox
    Conv2d_0("<b>Conv2d</b>((3, 3), 64ch); <b>BatchNorm2d</b>(64); <b>ReLU</b>"):::blockStyle
    Conv2d_3("<b>Conv2d</b>((3, 3), 128ch); <b>BatchNorm2d</b>(128); <b>ReLU</b>"):::blockStyle
    MaxPool2d_6("<b>MaxPool2d</b>(2)"):::blockStyle
    subgraph subgraph_4 ["× 4"]
        subgraph_4_block("<b>Conv2d</b>((3, 3), 128ch); <b>BatchNorm2d</b>(128); <b>ReLU</b>"):::blockStyle
    end
    style subgraph_4 rx:10px,ry:10px
    Conv2d_19("<b>Conv2d</b>((3, 3), 256ch); <b>BatchNorm2d</b>(256); <b>ReLU</b>"):::blockStyle
    MaxPool2d_22("<b>MaxPool2d</b>(2)"):::blockStyle
    subgraph subgraph_10 ["× 2"]
        subgraph_10_block("<b>Conv2d</b>((3, 3), 256ch); <b>BatchNorm2d</b>(256); <b>ReLU</b>"):::blockStyle
    end
    style subgraph_10 rx:10px,ry:10px
    Conv2d_29("<b>Conv2d</b>((3, 3), 512ch); <b>BatchNorm2d</b>(512); <b>ReLU</b>"):::blockStyle
    Conv2d_32("<b>Conv2d</b>((1, 1), 2048ch); <b>BatchNorm2d</b>(2048); <b>ReLU</b>"):::blockStyle
    Conv2d_35("<b>Conv2d</b>((1, 1), 256ch); <b>BatchNorm2d</b>(256); <b>ReLU</b>"):::blockStyle
    MaxPool2d_38("<b>MaxPool2d</b>(2)"):::blockStyle
    Conv2d_39("<b>Conv2d</b>((3, 3), 256ch); <b>BatchNorm2d</b>(256); <b>ReLU</b>"):::blockStyle
    Linear_0("<b>Linear</b>(256, 10)"):::blockStyle
    output("Output (10)"):::noBox


    input_image --> Conv2d_0
    Conv2d_0 --> Conv2d_3
    Conv2d_3 --> MaxPool2d_6
    MaxPool2d_6 --> subgraph_4
    subgraph_4 --> Conv2d_19
    Conv2d_19 --> MaxPool2d_22
    MaxPool2d_22 --> subgraph_10
    subgraph_10 --> Conv2d_29
    Conv2d_29 --> Conv2d_32
    Conv2d_32 --> Conv2d_35
    Conv2d_35 --> MaxPool2d_38
    MaxPool2d_38 --> Conv2d_39
    Conv2d_39 --> Linear_0
    Linear_0 --> output`,

    BatchNormMaxoutNetInNet: `graph TD
    input_image("Input Image (28x28, 1ch)"):::noBox
    Conv2d_b1("<b>Conv2d</b>((5, 5), 128ch); <b>BatchNorm2d</b>(128)"):::blockStyle
    mlp1_b1_conv("<b>Conv2d</b>((1, 1), 96ch)"):::blockStyle
    mlp1_b1_max("<b>MaxOutLayer</b>(96, 96; k=5); <b>BatchNorm2d</b>(96)"):::blockStyle
    mlp2_b1_conv("<b>Conv2d</b>((1, 1), 48ch)"):::blockStyle
    mlp2_b1_max("<b>MaxOutLayer</b>(48, 48; k=5); <b>BatchNorm2d</b>(48)"):::blockStyle
    pool_b1("<b>AvgPool2d</b>(3; s:2, p=0)"):::blockStyle
    drop_b1("<b>Dropout</b>(0.5)"):::blockStyle
    Conv2d_b2("<b>Conv2d</b>((5, 5), 128ch); <b>BatchNorm2d</b>(128)"):::blockStyle
    mlp1_b2_conv("<b>Conv2d</b>((1, 1), 96ch)"):::blockStyle
    mlp1_b2_max("<b>MaxOutLayer</b>(96, 96; k=5); <b>BatchNorm2d</b>(96)"):::blockStyle
    mlp2_b2_conv("<b>Conv2d</b>((1, 1), 48ch)"):::blockStyle
    mlp2_b2_max("<b>MaxOutLayer</b>(48, 48; k=5); <b>BatchNorm2d</b>(48)"):::blockStyle
    pool_b2("<b>AvgPool2d</b>(3; s:2, p=0)"):::blockStyle
    drop_b2("<b>Dropout</b>(0.5)"):::blockStyle
    Conv2d_b3("<b>Conv2d</b>((3, 3), 128ch); <b>BatchNorm2d</b>(128)"):::blockStyle
    mlp1_b3_conv("<b>Conv2d</b>((1, 1), 96ch)"):::blockStyle
    mlp1_b3_max("<b>MaxOutLayer</b>(96, 96; k=5); <b>BatchNorm2d</b>(96)"):::blockStyle
    mlp2_b3_conv("<b>Conv2d</b>((1, 1), 10ch)"):::blockStyle
    mlp2_b3_max("<b>MaxOutLayer</b>(10, 10; k=5); <b>BatchNorm2d</b>(10)"):::blockStyle
    pool_b3("<b>AvgPool2d</b>(1; s:1, p=0)"):::blockStyle
    drop_b3("<b>Dropout</b>(0.0)"):::blockStyle
    output("Output (10)"):::noBox


    input_image --> Conv2d_b1
    Conv2d_b1 --> mlp1_b1_conv
    mlp1_b1_conv --> mlp1_b1_max
    mlp1_b1_max --> mlp2_b1_conv
    mlp2_b1_conv --> mlp2_b1_max
    mlp2_b1_max --> pool_b1
    pool_b1 --> drop_b1
    drop_b1 --> Conv2d_b2
    Conv2d_b2 --> mlp1_b2_conv
    mlp1_b2_conv --> mlp1_b2_max
    mlp1_b2_max --> mlp2_b2_conv
    mlp2_b2_conv --> mlp2_b2_max
    mlp2_b2_max --> pool_b2
    pool_b2 --> drop_b2
    drop_b2 --> Conv2d_b3
    Conv2d_b3 --> mlp1_b3_conv
    mlp1_b3_conv --> mlp1_b3_max
    mlp1_b3_max --> mlp2_b3_conv
    mlp2_b3_conv --> mlp2_b3_max
    mlp2_b3_max --> pool_b3
    pool_b3 --> drop_b3
    drop_b3 --> output`,

    BEAST_GB: `graph TD
    input_features("Input Features (37 BEAST features)"):::noBox
    tree_1("<b>Tree 1</b> (depth 3)"):::blockStyle
    tree_2("<b>Tree 2</b> (depth 3)"):::blockStyle
    tree_3("<b>Tree 3</b> (depth 3)"):::blockStyle
    tree_dots("..."):::noBox
    tree_n("<b>Tree 978</b> (depth 3)"):::blockStyle
    sum("<b>Weighted Sum</b> (lr 0.0109)"):::blockStyle
    output("Output (B-rate)"):::noBox
    input_features --> tree_1
    input_features --> tree_2
    input_features --> tree_3
    input_features --> tree_dots
    input_features --> tree_n
    tree_1 --> sum
    tree_2 --> sum
    tree_3 --> sum
    tree_dots --> sum
    tree_n --> sum
    sum --> output`,

    BourginMLP: `graph TD
    input_features("Input Features (37 BEAST features)"):::noBox
    Linear_fc1("<b>Linear</b>(37, 200); <b>SiLU</b>"):::blockStyle
    Linear_fc2("<b>Linear</b>(200, 275); <b>SiLU</b>"):::blockStyle
    Linear_fc3("<b>Linear</b>(275, 100); <b>SiLU</b>"):::blockStyle
    Linear_fc4("<b>Linear</b>(100, 1); <b>Sigmoid</b>"):::blockStyle
    output("Output (B-rate)"):::noBox
    input_features --> Linear_fc1
    Linear_fc1 --> Linear_fc2
    Linear_fc2 --> Linear_fc3
    Linear_fc3 --> Linear_fc4
    Linear_fc4 --> output`,

    ContextDepNet: `graph TD
    input_features("Input Features (37 BEAST features)"):::noBox
    Linear_fc1("<b>Linear</b>(37, 32); <b>Sigmoid</b>"):::blockStyle
    Linear_fc2("<b>Linear</b>(32, 32); <b>Sigmoid</b>"):::blockStyle
    Linear_fc3("<b>Linear</b>(32, 1); <b>Sigmoid</b>"):::blockStyle
    output("Output (B-rate)"):::noBox
    input_features --> Linear_fc1
    Linear_fc1 --> Linear_fc2
    Linear_fc2 --> Linear_fc3
    Linear_fc3 --> output`,

    SparseMLP: `graph TD
    input_features("Input Features (37 BEAST features)"):::noBox
    Linear_fc1("<b>Sparse Linear</b>(37, 200); ER mask ε=20 (~64% kept); <b>SiLU</b>"):::blockStyle
    Linear_fc2("<b>Sparse Linear</b>(200, 275); ER mask ε=20 (~17% kept); <b>SiLU</b>"):::blockStyle
    Linear_fc3("<b>Sparse Linear</b>(275, 100); ER mask ε=20 (~27% kept); <b>SiLU</b>"):::blockStyle
    Linear_fc4("<b>Linear</b>(100, 1) dense; <b>Sigmoid</b>"):::blockStyle
    output("Output (B-rate)"):::noBox
    input_features --> Linear_fc1
    Linear_fc1 --> Linear_fc2
    Linear_fc2 --> Linear_fc3
    Linear_fc3 --> Linear_fc4
    Linear_fc4 --> output`,

    PsychForest: `graph TD
    input_features("Input Features (37 BEAST features)"):::noBox
    tree_1("<b>Tree 1</b> (bootstrap, √feats)"):::blockStyle
    tree_2("<b>Tree 2</b> (bootstrap, √feats)"):::blockStyle
    tree_3("<b>Tree 3</b> (bootstrap, √feats)"):::blockStyle
    tree_dots("..."):::noBox
    tree_n("<b>Tree 500</b> (bootstrap, √feats)"):::blockStyle
    avg("<b>Average</b>"):::blockStyle
    output("Output (B-rate)"):::noBox
    input_features --> tree_1
    input_features --> tree_2
    input_features --> tree_3
    input_features --> tree_dots
    input_features --> tree_n
    tree_1 --> avg
    tree_2 --> avg
    tree_3 --> avg
    tree_dots --> avg
    tree_n --> avg
    avg --> output`,

    LinearLogistic: `graph TD
    input_features("Input Features (37 BEAST features)"):::noBox
    Linear_fc1("<b>Linear</b>(37, 1); <b>Sigmoid</b>"):::blockStyle
    output("Output (B-rate)"):::noBox
    input_features --> Linear_fc1
    Linear_fc1 --> output`
  };

  // ============================================================
  // HELPERS
  // ============================================================

  function getCopy() {
    if (window.ModelInspectorI18n) return window.ModelInspectorI18n.getCopy(window.ModelInspectorI18n.getLang());
    return {};
  }

  function getLang() {
    return window.ModelInspectorI18n ? window.ModelInspectorI18n.getLang() : 'en';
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

  // Sort value of a column; layers sort by their total, then by conv. layers.
  function sortValue(m, key) {
    if (key === 'layers') return m.layers ? (m.layers.conv + m.layers.linear) * 100 + m.layers.conv : null;
    return m[key];
  }

  function isDark() {
    return document.body.classList.contains('dark') ||
      document.documentElement.getAttribute('data-theme') === 'dark' ||
      localStorage.getItem('theme') === 'dark';
  }

  // ============================================================
  // MERMAID
  // ============================================================

  // Colors resolved from theme tokens at render time (fallbacks mirror the
  // current palette) so mermaid follows --pal-*/--clr-* retoning automatically.
  function themeToken(name, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }

  function mermaidVars() {
    var dark = isDark();
    var blue = themeToken('--pal-blue', '#58a6ff');
    var green = themeToken('--pal-green', '#3fb950');
    var gray = themeToken('--pal-gray', '#6e7681');
    var text = themeToken('--clr-text', dark ? '#e6edf3' : '#3a4658');
    var bg = themeToken('--clr-bg', dark ? '#0d1117' : '#f4f6f9');
    var surface = themeToken('--clr-surface', dark ? '#161b22' : '#ffffff');
    return {
      primaryColor:        blue + '22',
      primaryTextColor:    text,
      primaryBorderColor:  blue,
      lineColor:           gray,
      background:          bg,
      mainBkg:             blue + '22',
      nodeBorder:          blue,
      clusterBkg:          green + '22',
      clusterBorder:       green,
      titleColor:          text,
      edgeLabelBackground: dark ? surface : bg,
      fontFamily:          'ui-sans-serif, system-ui, sans-serif'
    };
  }

  // classDef blockStyle overrides per-node; noBox removes fill/stroke for label nodes
  function mermaidClassDefs() {
    var blue = themeToken('--pal-blue', '#58a6ff');
    var text = themeToken('--clr-text', isDark() ? '#e6edf3' : '#3a4658');
    return [
      'classDef blockStyle fill:' + blue + '22,stroke:' + blue + ',stroke-width:2px,color:' + text + ',font-weight:normal',
      'classDef noBox fill:none,stroke:none,color:' + text + ',font-weight:normal'
    ];
  }

  var diagramCounter = 0;

  function renderMermaidInto(container, src) {
    if (!window.mermaid) {
      container.textContent = 'Mermaid not loaded.';
      return;
    }
    var dark  = isDark();
    var tvars = mermaidVars();
    var defs  = mermaidClassDefs();
    var initBlock = '%%{init: {"theme": "base", "themeVariables": ' + JSON.stringify(tvars) + '}}%%\n';
    var themedSrc = initBlock + src + '\n' + defs[0] + '\n' + defs[1];
    var id = 'mi-diagram-' + (++diagramCounter);
    mermaid.render(id, themedSrc).then(function (result) {
      container.innerHTML = result.svg;
    }).catch(function (err) {
      container.textContent = 'Error rendering diagram.';
      console.error('[ModelInspector] mermaid render error:', err);
    });
  }

  function openDiagramModal(modelName) {
    var src = DIAGRAMS[modelName];
    if (!src) return;
    var overlay = document.getElementById('diagram-modal-overlay');
    var titleEl = document.getElementById('diagram-modal-title');
    var contentEl = document.getElementById('diagram-modal-content');
    if (!overlay || !contentEl) return;
    state.diagramModelName = modelName;
    if (titleEl) titleEl.textContent = modelName + ' — ' + (getCopy().diagramTitle || 'Architecture diagram');
    contentEl.innerHTML = '<p class="diagram-loading">' + (getCopy().diagramLoading || 'Rendering…') + '</p>';
    overlay.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    renderMermaidInto(contentEl, src);
  }

  function closeDiagramModal() {
    var overlay = document.getElementById('diagram-modal-overlay');
    if (overlay) overlay.classList.add('hidden');
    document.body.style.overflow = '';
    state.diagramModelName = null;
  }

  // ============================================================
  // MODEL TABLE
  // ============================================================

  function getSortedModels() {
    var models = (MODELS[state.preset] || []).slice();
    if (!state.sortKey) return models;
    var key = state.sortKey;
    var dir = state.sortDir;
    models.sort(function (a, b) {
      var va = sortValue(a, key), vb = sortValue(b, key);
      if (va === null || va === undefined) va = dir > 0 ? Infinity : -Infinity;
      if (vb === null || vb === undefined) vb = dir > 0 ? Infinity : -Infinity;
      return va < vb ? -dir : va > vb ? dir : 0;
    });
    return models;
  }

  function thClass(key) {
    var cls = 'inspector-sortable';
    if (state.sortKey === key) cls += ' sort-' + (state.sortDir > 0 ? 'asc' : 'desc');
    return cls;
  }

  function thAriaSort(key) {
    if (state.sortKey !== key) return '';
    return ' aria-sort="' + (state.sortDir > 0 ? 'ascending' : 'descending') + '"';
  }

  function renderTable() {
    var copy = getCopy();
    var section = document.getElementById('model-table-section');
    if (!section) return;

    var models = getSortedModels();

    var rows = models.map(function (m) {
      var archCell;
      if (m.hasDiagram) {
        archCell = '<button class="btn-ghost btn-sm btn-diagram" data-model="' + m.name + '">' +
          (copy.viewDiagram || 'View') + '</button>';
      } else if (m.externalRef) {
        archCell = '<a href="' + m.externalRef + '" target="_blank" rel="noopener noreferrer" class="btn-ghost btn-sm">' +
          (copy.externalDocs || 'Docs') + '</a>';
      } else {
        archCell = '—';
      }
      return '<tr>' +
        '<td class="col-name">' + m.name + '</td>' +
        '<td class="col-type">' + ((getLang() === 'es' && m.type_es) ? m.type_es : m.type) + '</td>' +
        '<td class="col-layers">' + fmtLayers(m.layers) + '</td>' +
        '<td class="col-params">' + fmtParams(m.params) + '</td>' +
        '<td class="col-memory">' + fmtMemory(m.memory) + '</td>' +
        '<td class="col-arch">' + archCell + '</td>' +
        '</tr>';
    }).join('');

    // For detection, add a note below the (single-row) table
    var noteHtml = '';
    if (state.preset === 'detection' && copy.detectionModelNote) {
      noteHtml = '<p class="inspector-model-note">' + copy.detectionModelNote + '</p>';
    }

    section.innerHTML =
      '<div class="inspector-card panel card">' +
        '<h3 class="shared-card-title inspector-table-title">' + (copy.modelTableTitle || 'Models') + '</h3>' +
        '<div class="inspector-table-wrap">' +
          '<table class="inspector-table" role="grid">' +
            '<thead><tr>' +
              '<th scope="col">' + (copy.colModel || 'Model') + '</th>' +
              '<th scope="col">' + (copy.colType || 'Type') + '</th>' +
              '<th scope="col" class="' + thClass('layers') + '"' + thAriaSort('layers') + ' data-sort-key="layers">' + (copy.colLayers || 'Layers') + '</th>' +
              '<th scope="col" class="' + thClass('params') + '"' + thAriaSort('params') + ' data-sort-key="params">' + (copy.colParams || 'Parameters') + '</th>' +
              '<th scope="col" class="' + thClass('memory') + '"' + thAriaSort('memory') + ' data-sort-key="memory">' + (copy.colMemory || 'Memory') + '</th>' +
              '<th scope="col">' + (copy.colArch || 'Architecture') + '</th>' +
            '</tr></thead>' +
            '<tbody>' + rows + '</tbody>' +
          '</table>' +
        '</div>' +
        noteHtml +
      '</div>';

    section.querySelectorAll('th[data-sort-key]').forEach(function (th) {
      th.addEventListener('click', function () {
        var key = th.getAttribute('data-sort-key');
        if (state.sortKey === key) {
          state.sortDir = -state.sortDir;
        } else {
          state.sortKey = key;
          state.sortDir = 1;
        }
        renderTable();
      });
    });

    section.querySelectorAll('.btn-diagram').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openDiagramModal(btn.getAttribute('data-model'));
      });
    });
  }

  // ============================================================
  // DATASET INFO
  // ============================================================

  function renderDatasetInfo() {
    var copy = getCopy();
    var lang = getLang();
    var datasets = [].concat(DATASETS[state.preset] || []);
    var section = document.getElementById('dataset-info-section');
    if (!section || !datasets.length) return;

    lbItems = [];
    section.innerHTML = datasets.map(function (dataset) {
      return renderDatasetCard(dataset, copy, lang);
    }).join('');
  }

  function renderDatasetCard(dataset, copy, lang) {
    var statsHtml = dataset.stats.map(function (s) {
      var label = (lang === 'es' && s.label_es) ? s.label_es : s.label;
      var value = (lang === 'es' && s.value_es) ? s.value_es : s.value;
      return '<tr><th scope="row">' + label + '</th><td>' + value + '</td></tr>';
    }).join('');

    var imagesHtml = '';
    var noteHtml = '';
    var hasGroups = dataset.sampleGroups && dataset.sampleGroups.length;
    var hasFiles  = dataset.sampleFiles && dataset.sampleFiles.length;
    if (!hasGroups && !hasFiles) {
      // No gallery (tabular data): the table spans full width and the reason
      // goes into a subtle caption, not an empty image panel.
      var noteKey = dataset.noSamplesKey || ('datasetNoSamples' + dataset.name);
      var noteText = copy[noteKey] || copy.datasetNoSamplesCpc18 ||
        'This is a tabular dataset, so there is no image gallery.';
      if (dataset.website) {
        noteText += ' <a href="' + dataset.website + '" target="_blank" rel="noopener noreferrer">' +
          (copy.datasetWebsiteLink || 'Dataset website') + '</a>';
      }
      noteHtml = '<p class="inspector-dataset-note">' + noteText + '</p>';
    } else if (dataset.sampleGroups) {
      // KAIST and LLVIP: paired RGB+LWIR groups
      imagesHtml = dataset.sampleGroups.map(function (g) {
        var groupLabel = copy[g.key] || g.key;
        var pairsHtml = (g.pairs || []).map(function (pair, pIdx) {
          function makeItem(side, modality) {
            var src  = dataset.sampleDir + side.subdir + side.file;
            var text = groupLabel + ' · ' + (copy.sceneLabel || 'scene') + ' ' + (pIdx + 1) + ' — ' + modality;
            var idx  = lbItems.length;
            lbItems.push({ src: src, text: text });
            return '<div class="gallery-item kaist-cell" data-lb-idx="' + idx + '">' +
              '<img src="' + src + '" alt="' + text + '" loading="lazy">' +
              '<div class="gallery-item-overlay"><span>' + modality + '</span></div>' +
              '</div>';
          }
          return '<div class="kaist-pair">' +
            makeItem(pair.rgb, 'RGB') +
            makeItem(pair.lwir, 'LWIR') +
            '</div>';
        }).join('');
        return '<div class="sample-group">' +
          '<h5 class="sample-group-label">' + groupLabel + '</h5>' +
          '<div class="kaist-pairs">' + pairsHtml + '</div>' +
          '</div>';
      }).join('');
    } else {
      // MNIST: 5-column grid
      var mnistImgs = (dataset.sampleFiles || []).map(function (f, fIdx) {
        var src  = dataset.sampleDir + f;
        var text = (copy.mnistSampleAlt || 'MNIST sample') + ' ' + (fIdx + 1);
        var idx  = lbItems.length;
        lbItems.push({ src: src, text: text, pixelArt: true });
        return '<div class="gallery-item mnist-cell" data-lb-idx="' + idx + '">' +
          '<img src="' + src + '" alt="' + text + '" loading="lazy">' +
          '</div>';
      }).join('');
      imagesHtml = '<div class="mnist-gallery">' +
        (mnistImgs || '<p class="inspector-images-placeholder">' + (copy.sampleImagesPlaceholder || 'Coming soon.') + '</p>') +
        '</div>';
    }

    return '<div class="inspector-card panel card">' +
        '<h3 class="shared-card-title inspector-dataset-title">' +
          (copy.datasetTitle || 'Dataset') + ': ' + dataset.name +
        '</h3>' +
        '<p class="inspector-dataset-fullname">' + dataset.fullName + ' (' + dataset.year + ')</p>' +
        '<div class="inspector-dataset-body' + (imagesHtml ? '' : ' inspector-dataset-body--full') + '">' +
          '<div class="inspector-dataset-meta">' +
            '<table class="inspector-stat-table">' +
              '<tbody>' + statsHtml + '</tbody>' +
            '</table>' +
            '<p class="inspector-citation"><strong>' + (copy.citationLabel || 'Citation') + ':</strong> ' + dataset.citation + '</p>' +
            (dataset.sampleLicense
              ? '<p class="inspector-citation"><strong>' + (copy.sampleLicenseLabel || 'Sample images license') + ':</strong> ' +
                  '<a href="' + dataset.sampleLicense.url + '" target="_blank" rel="noopener noreferrer">' + dataset.sampleLicense.name + '</a></p>'
              : '') +
            (dataset.termsOfUse
              ? '<p class="inspector-citation"><strong>' + (copy.termsOfUseLabel || 'Terms of use') + ':</strong> ' +
                  '<a href="' + dataset.termsOfUse.url + '" target="_blank" rel="noopener noreferrer">' +
                  (copy.termsOfUseText || 'non-commercial use, own terms') + '</a>' +
                  (dataset.website
                    ? ' · <a href="' + dataset.website + '" target="_blank" rel="noopener noreferrer">' +
                        (copy.datasetWebsiteLink || 'Dataset website') + '</a>'
                    : '') + '</p>'
              : '') +
            noteHtml +
          '</div>' +
          (imagesHtml
            ? '<div class="inspector-dataset-images">' +
                '<h4 class="inspector-images-title">' + (copy.sampleImagesTitle || 'Sample images') + '</h4>' +
                imagesHtml +
              '</div>'
            : '') +
        '</div>' +
      '</div>';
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
    return String(text == null ? '' : text).replace(/[&<>"]/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch];
    });
  }

  function hwTable(title, cols, rows) {
    return '<h4 class="inspector-images-title">' + escHtml(title) + '</h4>' +
      '<div class="inspector-table-wrap"><table class="inspector-table inspector-hw-table">' +
      '<thead><tr>' + cols.map(function (c) { return '<th scope="col">' + escHtml(c) + '</th>'; }).join('') + '</tr></thead>' +
      '<tbody>' + rows.map(function (r) {
        return '<tr>' + r.map(function (v, i) { return i === 0 ? '<th scope="row">' + escHtml(v) + '</th>' : '<td>' + escHtml(v == null ? '—' : v) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }

  function renderHardware() {
    var preset = state.preset;
    var cfg = HARDWARE[preset];
    var section = document.getElementById('hardware-section');
    if (!section || !cfg) return;
    Promise.all([fetchJson(cfg.file), fetchJson(cfg.stableFile)]).then(function (res) {
      if (state.preset !== preset) return;
      var copy = getCopy();
      var main = res[0], stable = res[1];
      var html = '<p class="inspector-hw-main">' + (copy[cfg.mainKey] || '') + '</p>';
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
              inStable[u.id] ? (copy.hwYes || 'yes') : ''];
          }));
        if (main.fingerprints && main.fingerprints.length) {
          html += hwTable(copy.hwFingerprintsTitle, [copy.hwColMachine, copy.hwColProbes, copy.hwColVendor, copy.hwColTier, copy.hwColInitHash, copy.hwColTrainedHash],
            main.fingerprints.map(function (f) { return [f.unit, f.probes, f.vendor, f.tier, f.init_hash, f.trained_hash]; }));
        }
      }
      if (main) {
        html += '<p class="inspector-hw-link"><a href="../cross-machine/">' + escHtml(copy.hwToolLink || 'Replication Across Machines') + '</a></p>';
      }
      section.innerHTML = '<div class="inspector-card panel card">' +
        '<h3 class="shared-card-title inspector-dataset-title">' + escHtml(copy.hardwareTitle || 'Hardware') + '</h3>' + html + '</div>';
    });
  }

  // ============================================================
  // TABS
  // ============================================================

  function renderPresetTabs() {
    var copy = getCopy();
    var root = document.getElementById('preset-tabs');
    if (!root || !window.StatMlvaUiCore) return;

    StatMlvaUiCore.renderTabButtons({
      root: root,
      active: state.preset,
      attrName: 'data-preset',
      className: 'shared-tab',
      items: [
        { id: 'mnist',     label: copy.presetMnist     || 'MNIST' },
        { id: 'detection', label: copy.presetDetection || 'Detection' },
        { id: 'cpc18',     label: copy.presetCpc18     || 'CPC18' }
      ],
      onSelect: function (preset) {
        if (preset === state.preset) return;
        state.preset = preset;
        state.sortKey = null;
        state.sortDir = 1;
        renderPresetTabs();
        renderTable();
        renderDatasetInfo();
        renderHardware();
      }
    });
  }

  // ============================================================
  // INIT
  // ============================================================

  function setText(id, value) {
    var el = document.getElementById(id);
    if (el && value != null) el.textContent = value;
  }

  function setAttrs(id, attrs) {
    var el = document.getElementById(id);
    if (!el) return;
    Object.keys(attrs).forEach(function (k) { if (attrs[k] != null) el.setAttribute(k, attrs[k]); });
  }

  // With its own onApplyLanguage, the shell leaves the title and the static chrome to the page.
  function applyLanguage() {
    var copy = getCopy();
    if (copy) {
      if (copy.pageTitle) document.title = copy.pageTitle;
      setText('diagram-modal-title', copy.diagramTitle);
      setText('btn-close-diagram', copy.diagramClose);
      setAttrs('preset-tabs', { 'aria-label': copy.presetTabsLabel });
      setAttrs('inspector-lb-close', { 'aria-label': copy.lbClose, title: copy.lbClose });
      setAttrs('inspector-lb-prev', { 'aria-label': copy.lbPrev, title: copy.lbPrev });
      setAttrs('inspector-lb-next', { 'aria-label': copy.lbNext, title: copy.lbNext });
      setText('site-subtitle', copy.subtitle);
      setText('intro-title', copy.introTitle);
      setText('intro-text', copy.introText);
    }
    renderPresetTabs();
    renderTable();
    renderDatasetInfo();
    renderHardware();
  }

  function init() {
    if (window.mermaid) {
      mermaid.initialize({ startOnLoad: false, securityLevel: 'loose' });
    }

    // Re-render mermaid on theme change
    var observer = new MutationObserver(function () {
      if (state.diagramModelName) {
        var contentEl = document.getElementById('diagram-modal-content');
        if (contentEl) renderMermaidInto(contentEl, DIAGRAMS[state.diagramModelName]);
      }
    });
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    // Diagram modal keyboard
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        closeDiagramModal();
        lbClose();
      }
      if (e.key === 'ArrowLeft')  lbNav(-1);
      if (e.key === 'ArrowRight') lbNav(1);
    });

    // Lightbox button wiring
    var lbEl   = document.getElementById('inspector-lightbox');
    var lbStage = document.getElementById('inspector-lb-stage');
    if (lbEl) {
      lbEl.addEventListener('click', function (e) {
        if (e.target === lbEl) lbClose();
      });
    }
    var lbClose_btn = document.getElementById('inspector-lb-close');
    if (lbClose_btn) lbClose_btn.addEventListener('click', lbClose);
    var lbPrev = document.getElementById('inspector-lb-prev');
    if (lbPrev) lbPrev.addEventListener('click', function (e) { e.stopPropagation(); lbNav(-1); });
    var lbNext = document.getElementById('inspector-lb-next');
    if (lbNext) lbNext.addEventListener('click', function (e) { e.stopPropagation(); lbNav(1); });
    if (lbStage) lbStage.addEventListener('click', function (e) { e.stopPropagation(); });

    // Gallery click delegation (dataset section)
    document.getElementById('dataset-info-section').addEventListener('click', function (e) {
      var item = e.target.closest('[data-lb-idx]');
      if (!item) return;
      lbOpen(parseInt(item.getAttribute('data-lb-idx'), 10));
    });

    if (window.StatMlvaPageShell) {
      StatMlvaPageShell.initToolPage({
        toolTitle: 'Model & Data Inspector',
        toolId: 'ModelInspector',
        fallbackLang: 'en',
        i18nApi: window.ModelInspectorI18n,
        relatedWorkSourceUrl: '/mlv-tools/assets/related-work.json',
        publicationsSourceUrl: window.PUBLICATIONS_SOURCE_URL || 'https://enheragu.github.io/publications-data.json',
        onApplyLanguage: applyLanguage
      });
    }

    renderPresetTabs();
    renderTable();
    renderDatasetInfo();
    renderHardware();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.ModelInspectorApp = { closeDiagramModal: closeDiagramModal };
})();
