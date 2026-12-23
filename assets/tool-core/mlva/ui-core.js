(function () {
  if (window.StatMlvaUiCore) return;

  function escapeAttr(text) {
    return String(text).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  }

  function renderTabButtons(options) {
    var root = options && options.root;
    if (!root) return;

    var items = Array.isArray(options.items) ? options.items : [];
    var active = options.active;
    var attrName = options.attrName || 'data-id';
    var className = options.className || 'shared-tab';
    var onSelect = typeof options.onSelect === 'function' ? options.onSelect : function () {};

    root.innerHTML = items.map(function (item) {
      var id = item.id;
      var label = item.label;
      var isActive = id === active;
      return '<button class="' + className + (isActive ? ' active' : '') + '" type="button" role="tab" aria-selected="' + isActive + '" ' + attrName + '="' + id + '">' + label + '</button>';
    }).join('');

    root.querySelectorAll('[' + attrName + ']').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute(attrName);
        onSelect(id);
      });
    });
  }

  function renderModelChecklist(options) {
    var root = options && options.root;
    if (!root) return;

    var ordered = Array.isArray(options.orderedModels) ? options.orderedModels : [];
    var selected = options.selectedSet;
    var statsByModel = options.statsByModel || {};
    var displayNameByModel = options.displayNameByModel || {};
    var titleByModel = options.titleByModel || {};
    var formatMetric = typeof options.formatMetric === 'function' ? options.formatMetric : function (v) { return String(v); };
    var noDataText = options.noDataText || 'No data available';
    var onToggle = typeof options.onToggle === 'function' ? options.onToggle : function () {};

    var selectedRows = [];
    var unselectedRows = [];
    for (var i = 0; i < ordered.length; i += 1) {
      var model = ordered[i];
      if (selected && selected.has(model)) selectedRows.push(model);
      else unselectedRows.push(model);
    }
    var finalOrder = selectedRows.concat(unselectedRows);

    var html = finalOrder.map(function (model, index) {
      var st = statsByModel[model] || { mean: NaN, std: NaN, n: 0 };
      var displayName = displayNameByModel[model] || model;
      var checked = selected && selected.has(model) ? ' checked' : '';
      var row = [
        '<label class="shared-checkbox-item">',
        '<span class="cb-idx">' + String(index + 1) + '</span>',
        '<input type="checkbox" data-model="' + model + '"' + checked + '>',
        '<span class="cb-name" title="' + escapeAttr(titleByModel[model] || displayName) + '">' + displayName + '</span>',
        '<span class="cb-meta-wrap">',
        '<span class="cb-meta-chip"><span class="cb-stat-symbol">x̄</span> ' + formatMetric(st.mean) + '</span>',
        '<span class="cb-meta-chip">s ' + formatMetric(st.std) + '</span>',
        '<span class="cb-meta-chip">n ' + st.n + '</span>',
        '</span>',
        '</label>'
      ].join('');

      if (selectedRows.length > 0 && unselectedRows.length > 0 && model === selectedRows[selectedRows.length - 1]) {
        row += '<div class="cb-divider"></div>';
      }
      return row;
    }).join('');

    // The list is written again after each change, with the selected models first: the focus follows its box, and
    // the list scrolls to it only for who moves with the keyboard.
    var held = root.contains(document.activeElement) ? document.activeElement : null;
    var heldModel = held && held.getAttribute('data-model');
    var byKeyboard = !!held && held.matches(':focus-visible');

    root.innerHTML = html || '<p class="hint">' + noDataText + '</p>';

    var again = heldModel && root.querySelector('[data-model="' + CSS.escape(heldModel) + '"]');
    if (again) again.focus({ preventScroll: !byKeyboard });

    root.querySelectorAll('input[type="checkbox"]').forEach(function (cb) {
      cb.addEventListener('change', function (ev) {
        var model = ev.target.getAttribute('data-model');
        onToggle(model, !!ev.target.checked);
      });
    });
  }

  // Card with a chart, like the one of widgets/widget_plot_card.html, for the charts that depend on the data.
  //   title        text of its heading
  //   isName       true when the title is the name of a model or a condition: it keeps its capitals
  //   className    class for the styles of the tool (optional)
  //   expandLabel, onExpand   button that shows the chart bigger, which a click on the chart does too (optional)
  // Returns { root, headline, legend, canvas }. The legend is for SharedChartLegend.renderLegend.
  function createPlotCard(options) {
    var root = document.createElement('section');
    root.className = 'panel panel-chart card shared-plot-card ' + (options.className || '');
    root.innerHTML =
      '<div class="card-headline shared-plot-headline"><h3 class="shared-plot-title"></h3></div>' +
      '<div class="shared-chart-legend"></div>' +
      '<div class="chart-wrap"><canvas class="shared-plot-canvas"></canvas></div>';
    var card = {
      root: root,
      headline: root.querySelector('.shared-plot-headline'),
      legend: root.querySelector('.shared-chart-legend'),
      canvas: root.querySelector('canvas'),
    };
    var title = root.querySelector('h3');
    title.classList.toggle('shared-plot-title--name', !!options.isName);
    // A long name breaks after an underscore.
    String(options.title).split(/(?<=_)/).forEach(function (part, index) {
      if (index) title.append(document.createElement('wbr'));
      title.append(part);
    });
    if (options.onExpand) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn-outline btn-chart-expand';
      button.textContent = options.expandLabel;
      button.addEventListener('click', options.onExpand);
      card.headline.append(button);
      card.canvas.style.cursor = 'zoom-in';
      card.canvas.addEventListener('click', options.onExpand);
    }
    return card;
  }

  window.StatMlvaUiCore = {
    renderTabButtons: renderTabButtons,
    renderModelChecklist: renderModelChecklist,
    createPlotCard: createPlotCard,
  };
})();
