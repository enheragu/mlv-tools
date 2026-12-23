// Architecture of each model: its steps from the input to the output, and how they are drawn. A step is one of:
//   'Conv2d (3 × 3, 64 ch) + BatchNorm2d (64) + ReLU'   box with its layers, and the parameters of each one
//   { end: key }                    input or output
//   { box: key }                    box that is not a layer
//   { repeat: 4, layers: '…' }      box that is repeated, one after another
//   { layers: '…', kept: 64 }       box with the share of its weights that the mask keeps
//   { trees: 978, label: key }      trees side by side
// The keys are texts of js/i18n.js.
(function () {
  'use strict';

  var IMAGE = { end: 'archImage' };
  var CLASSES = { end: 'archClasses' };
  var FEATURES = { end: 'archFeatures' };
  var B_RATE = { end: 'archBRate' };

  function conv(size, channels) {
    return 'Conv2d (' + size + ' × ' + size + ', ' + channels + ' ch) + BatchNorm2d (' + channels + ')';
  }

  // One of the three blocks of BatchNormMaxoutNetInNet, with `last` channels at its end.
  function maxoutBlock(size, last, pool, dropout) {
    return [
      conv(size, 128),
      'Conv2d (1 × 1, 96 ch)',
      'MaxOutLayer (96, 96, k = 5) + BatchNorm2d (96)',
      'Conv2d (1 × 1, ' + last + ' ch)',
      'MaxOutLayer (' + last + ', ' + last + ', k = 5) + BatchNorm2d (' + last + ')',
      'AvgPool2d (' + pool + ')',
      'Dropout (' + dropout + ')',
    ];
  }

  var MODELS = {
    SimplePerceptron: [IMAGE, 'Linear (784, 10)', CLASSES],
    HiddenLayerPerceptron: [IMAGE, 'Linear (784, 800)', 'Linear (800, 10)', CLASSES],
    DNN_6L: [
      IMAGE, 'Linear (784, 2500)', 'Linear (2500, 2000)', 'Linear (2000, 1500)', 'Linear (1500, 1000)',
      'Linear (1000, 500)', 'Linear (500, 10)', CLASSES,
    ],
    CNN_3L: [
      IMAGE, conv(5, 64) + ' + ReLU', 'MaxPool2d (2)', conv(5, 128) + ' + ReLU', 'MaxPool2d (2)',
      'Linear (3200, 10) + BatchNorm1d (10)', CLASSES,
    ],
    CNN_4L: [
      IMAGE, conv(5, 64) + ' + ReLU', 'MaxPool2d (2)', conv(5, 128) + ' + ReLU', 'MaxPool2d (2)',
      'Linear (3200, 100) + BatchNorm1d (100)', 'Linear (100, 10) + BatchNorm1d (10)', CLASSES,
    ],
    CNN_5L: [
      IMAGE, conv(5, 32) + ' + ReLU', conv(5, 64) + ' + ReLU', 'MaxPool2d (2)', conv(5, 96) + ' + ReLU',
      conv(5, 128) + ' + ReLU', 'MaxPool2d (2)', 'Linear (2048, 10) + BatchNorm1d (10)', CLASSES,
    ],
    CNN_14L: [
      IMAGE, conv(3, 64) + ' + ReLU', conv(3, 128) + ' + ReLU', 'MaxPool2d (2)',
      { repeat: 4, layers: conv(3, 128) + ' + ReLU' },
      conv(3, 256) + ' + ReLU', 'MaxPool2d (2)',
      { repeat: 2, layers: conv(3, 256) + ' + ReLU' },
      conv(3, 512) + ' + ReLU', conv(1, 2048) + ' + ReLU', conv(1, 256) + ' + ReLU', 'MaxPool2d (2)',
      conv(3, 256) + ' + ReLU', 'Linear (256, 10)', CLASSES,
    ],
    BatchNormMaxoutNetInNet: [IMAGE].concat(
      maxoutBlock(5, 48, '3, stride 2', '0.5'),
      maxoutBlock(5, 48, '3, stride 2', '0.5'),
      maxoutBlock(3, 10, '1, stride 1', '0.0'),
      CLASSES
    ),
    BEAST_GB: [FEATURES, { trees: 978, label: 'archBoostedTrees' }, { box: 'archWeightedSum' }, B_RATE],
    BourginMLP: [
      FEATURES, 'Linear (37, 200) + SiLU', 'Linear (200, 275) + SiLU', 'Linear (275, 100) + SiLU',
      'Linear (100, 1) + Sigmoid', B_RATE,
    ],
    ContextDepNet: [FEATURES, 'Linear (37, 32) + Sigmoid', 'Linear (32, 32) + Sigmoid', 'Linear (32, 1) + Sigmoid', B_RATE],
    SparseMLP: [
      FEATURES, { layers: 'Sparse Linear (37, 200) + SiLU', kept: 64 }, { layers: 'Sparse Linear (200, 275) + SiLU', kept: 17 },
      { layers: 'Sparse Linear (275, 100) + SiLU', kept: 27 }, 'Linear (100, 1) + Sigmoid', B_RATE,
    ],
    PsychForest: [FEATURES, { trees: 500, label: 'archForestTrees' }, { box: 'archAverage' }, B_RATE],
    LinearLogistic: [FEATURES, 'Linear (37, 1) + Sigmoid', B_RATE],
  };

  function t(key, vars) {
    return window.ModelInspectorI18n.t(key, vars);
  }

  function element(tag, className, content) {
    return '<' + tag + ' class="' + className + '">' + content + '</' + tag + '>';
  }

  // The name of each layer in bold, and its parameters after it. A layer is never split between two lines.
  function layersHtml(layers) {
    return layers.split(' + ').map(function (layer, index) {
      return element('span', 'arch-layer', (index ? '+ ' : '') + layer.replace(/^[^(]+/, function (name) {
        return '<strong>' + name.trim() + '</strong> ';
      }));
    }).join(' ');
  }

  function stepHtml(step) {
    if (typeof step === 'string') return element('li', 'arch-box', layersHtml(step));
    if (step.end) return element('li', 'arch-end', t(step.end));
    if (step.box) return element('li', 'arch-box', layersHtml(t(step.box)));
    if (step.kept) {
      return element('li', 'arch-box', layersHtml(step.layers) + element('span', 'arch-note', t('archMask', { kept: step.kept })));
    }
    if (step.repeat) {
      return element('li', 'arch-group', element('span', 'arch-group-label', '× ' + step.repeat) +
        element('div', 'arch-box', layersHtml(step.layers)));
    }
    var trees = [1, 2, 3].map(function (n) { return element('div', 'arch-box', t('archTree', { n: n })); });
    return element('li', 'arch-group', element('span', 'arch-group-label', t(step.label)) +
      element('div', 'arch-row', trees.join('') + '<span>…</span>' + element('div', 'arch-box', t('archTree', { n: step.trees }))));
  }

  window.ModelArchitectures = {
    models: MODELS,
    has: function (name) { return name in MODELS; },
    html: function (name) { return '<ol class="arch-flow">' + MODELS[name].map(stepHtml).join('') + '</ol>'; },
  };
})();
