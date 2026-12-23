// Decision path trees of a sequential ablation: from each level of the factor that is fixed first, the
// probability of every condition that the ablation can choose next. There is one tree per factor, a table with
// the probability of reaching the best condition, and a window that shows one tree alone.
//
// It draws what the comparison core sends in `ablation-tests:simulation`: the result of a computation with the
// texts of the page, or no result when there is nothing to show.

(function () {
  'use strict';

  var CARD_GAP = 8;

  // Short names for the cards of the trees. The note under each tree explains them.
  var SHORT_FACTOR = { learning_rate: 'LR', batch_size: 'BS', rgb_eq: 'RGB EQ', th_eq: 'TH EQ' };

  var view = null;          // what is on screen: rows, texts, and formats
  var chosen = {};          // per factor: { start, path: [id of the node chosen in each level] }
  var openFactor = null;    // factor of the tree shown in the window

  function byId(id) {
    return document.getElementById(id);
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // ---------------------------------------------------------------- conditions and their names

  // 'learning_rate=0.001 | batch_size=32' -> [{ factor, value }, ...]
  function parseCondition(text) {
    return String(text == null ? '' : text).split('|').map(function (part) {
      var cut = part.indexOf('=');
      return cut === -1
        ? { factor: '', value: part.trim() }
        : { factor: part.slice(0, cut).trim(), value: part.slice(cut + 1).trim() };
    }).filter(function (item) { return item.value; });
  }

  // Equalization is on or off: a mark says it better than the name of the method.
  function levelText(factor, value) {
    if (!/_eq(ualization)?$/.test(factor)) return value;
    return /^(none|false)$/i.test(value) ? '✗' : '✓';
  }

  function shortLabel(item) {
    if (!item.factor || item.factor === 'fusion') return item.value;   // a fusion method names itself
    return (SHORT_FACTOR[item.factor] || item.factor.replace(/_/g, ' ')) + ': ' + levelText(item.factor, item.value);
  }

  function factorName(factor) {
    return window.StatMlvaComparisonI18nCore.factorLabel(view.copy, factor);
  }

  function compareLevels(a, b) {
    var na = Number(a);
    var nb = Number(b);
    return Number.isFinite(na) && Number.isFinite(nb) ? na - nb : String(a).localeCompare(String(b));
  }

  function compareConditions(a, b) {
    var pa = parseCondition(a);
    var pb = parseCondition(b);
    for (var i = 0; i < Math.min(pa.length, pb.length); i += 1) {
      var order = compareLevels(pa[i].value, pb[i].value);
      if (order) return order;
    }
    return pa.length - pb.length;
  }

  function probability(value) {
    return Number.isFinite(value) ? value : 0;
  }

  // ---------------------------------------------------------------- the nodes of one tree

  // Every way through the tree from one start: the condition of the first sweep and then the level of the fixed
  // factor chosen in the second.
  function pathsFrom(startRow) {
    var paths = [];
    ((startRow && startRow.branches) || []).slice().sort(function (a, b) {
      return compareConditions(a.step1_key, b.step1_key);
    }).forEach(function (branch) {
      var first = {
        step1Key: String(branch.step1_key),
        mcFirst: probability(branch.montecarlo_p_step1),
        bsFirst: probability(branch.bootstrap_p_step1),
      };
      var items = parseCondition(branch.step1_label);
      var options = (branch.step2_options || []).slice().sort(function (a, b) {
        return compareLevels(a.step2_value, b.step2_value);
      });
      if (!options.length) {
        paths.push(Object.assign({
          items: items, mc: first.mcFirst, bs: first.bsFirst, best: !!branch.is_global_best_step1,
        }, first));
      }
      options.forEach(function (option) {
        paths.push(Object.assign({
          items: items.concat(parseCondition(option.step2_label)),
          mc: first.mcFirst * probability(option.montecarlo_p_step2),
          bs: first.bsFirst * probability(option.bootstrap_p_step2),
          best: !!branch.is_global_best_step1 && !!option.is_global_best_step2,
        }, first));
      });
    });
    return paths;
  }

  // The computation gives the probability of the first sweep and of the whole path. A sweep over several factors
  // takes several levels of the drawing, so the probability of a node is the sum of the paths through it.
  function levelsFrom(startRow, startKey) {
    var levels = [];
    var nodes = {};
    var countedStep1 = {};
    pathsFrom(startRow).forEach(function (path) {
      var parentId = 'start::' + startKey;
      path.items.forEach(function (item, level) {
        var id = parentId + '>>' + item.factor + '=' + item.value;
        var node = nodes[id];
        if (!node) {
          node = nodes[id] = { id: id, parentId: parentId, label: shortLabel(item), mc: 0, bs: 0, best: false };
          (levels[level] = levels[level] || []).push(node);
        }
        node.best = node.best || path.best;
        if (level > 0) {
          node.mc += path.mc;
          node.bs += path.bs;
        } else if (!countedStep1[id + '||' + path.step1Key]) {
          countedStep1[id + '||' + path.step1Key] = true;
          node.mc += path.mcFirst;
          node.bs += path.bsFirst;
        }
        parentId = id;
      });
    });
    // The children of a node stay together, in the order of their parents, so that the lines do not cross.
    levels.forEach(function (level, index) {
      if (!index) return;
      var rank = {};
      levels[index - 1].forEach(function (node, position) { rank[node.id] = position; });
      level.sort(function (a, b) { return rank[a.parentId] - rank[b.parentId]; });
    });
    return levels;
  }

  function choiceOf(factor) {
    return chosen[factor] || (chosen[factor] = { start: '', path: [] });
  }

  // Keeps the chosen path while it exists, and otherwise follows the first node of each level.
  function settlePath(choice, levels) {
    var parentId = 'start::' + choice.start;
    choice.path = levels.map(function (level, index) {
      var children = level.filter(function (node) { return node.parentId === parentId; });
      if (!children.length) return '';
      var node = children.find(function (item) { return item.id === choice.path[index]; }) || children[0];
      parentId = node.id;
      return node.id;
    });
  }

  // ---------------------------------------------------------------- markup

  function cardHtml(classes, attributes, title, probs) {
    return '<button type="button" class="decision-choice ' + classes.filter(Boolean).join(' ') + '" ' + attributes + '>' +
      '<span class="decision-choice-title">' + escapeHtml(title) + '</span>' +
      probs.map(function (item) {
        return '<span class="decision-choice-prob">' + item[0] + ': <strong>' + escapeHtml(view.formatPct(item[1])) + '</strong></span>';
      }).join('') +
      '</button>';
  }

  function treeHtml(factor) {
    var rows = view.byFactor[factor];
    var choice = choiceOf(factor);
    var startRow = rows.find(function (row) { return row.start === choice.start; }) || rows[0];
    choice.start = startRow.start;
    var levels = levelsFrom(startRow, choice.start);
    settlePath(choice, levels);

    var startCards = rows.map(function (row) {
      var active = row.start === choice.start;
      return cardHtml(
        ['decision-start-choice', active && 'is-active'],
        'aria-pressed="' + active + '" data-start-key="' + escapeHtml(row.start) + '"',
        shortLabel({ factor: factor, value: String(row.start_value) }), []
      );
    }).join('');

    var columns = levels.map(function (level, index) {
      return '<div class="decision-column">' + level.map(function (node) {
        var active = choice.path[index] === node.id;
        return cardHtml(
          ['decision-level-choice', active && 'is-active', node.best && 'decision-choice--best'],
          'aria-pressed="' + active + '" data-level="' + index + '" data-node-id="' + escapeHtml(node.id) +
            '" data-parent-node-id="' + escapeHtml(node.parentId) + '"',
          node.label, [['MC', node.mc], ['Boot', node.bs]]
        );
      }).join('') + '</div>';
    }).join('');

    return '<div class="decision-flow-scroll" data-factor="' + escapeHtml(factor) + '">' +
        '<div class="decision-flow" style="--decision-columns: ' + (levels.length + 1) + '">' +
          '<svg class="decision-links" aria-hidden="true"></svg>' +
          '<div class="decision-column">' + startCards + '</div>' + columns +
        '</div>' +
      '</div>' +
      '<p class="decision-legend-note">' + escapeHtml(view.legend) + '</p>';
  }

  function treeTitle(factor) {
    return view.copy.fixFactorLabel + ': ' + factorName(factor);
  }

  // The card of a tree. The tree itself goes in its second box, each time that a path is chosen.
  function treeCardHtml(factor) {
    return '<section class="panel panel-chart card shared-plot-card">' +
        '<div class="card-headline shared-plot-headline">' +
          '<h3 class="shared-plot-title">' + escapeHtml(treeTitle(factor)) + '</h3>' +
          '<button class="btn-outline btn-chart-expand" type="button" data-expand-factor="' + escapeHtml(factor) + '">' +
            escapeHtml(view.copy.expand) + '</button>' +
        '</div>' +
        '<div class="decision-tree" data-tree="' + escapeHtml(factor) + '"></div>' +
      '</section>';
  }

  function summaryHtml() {
    var copy = view.copy;
    var rowsHtml = view.factors.map(function (factor) {
      return view.byFactor[factor].map(function (row) {
        return '<tr>' +
          '<td class="shared-cell-text">' + escapeHtml(factorName(factor) + ': ' + levelText(factor, String(row.start_value))) + '</td>' +
          '<td class="shared-cell-num">' + view.formatPct(row.montecarlo_p_reach_best) + '</td>' +
          '<td class="shared-cell-num">' + view.formatPct(row.bootstrap_p_reach_best) + '</td>' +
        '</tr>';
      }).join('');
    }).join('');
    return '<p class="decision-best-chip">' + escapeHtml(copy.globalBestConditionLabel) + ': <strong>' + escapeHtml(view.best) + '</strong></p>' +
      '<div class="decision-summary shared-results-table-wrap shared-results-table-wrap--raised-head">' +
        '<table class="shared-results-table shared-results-table--head-center shared-results-table--num shared-results-table--zebra shared-results-table--hover shared-results-table--cap-right">' +
          '<thead>' +
            '<tr><th class="shared-th-ghost" aria-hidden="true"></th><th class="shared-th-cap shared-th-cap--edge-right" colspan="2" scope="colgroup">' +
              escapeHtml(copy.thPReachBestGroup) + '</th></tr>' +
            '<tr><th scope="col">' + escapeHtml(copy.thStartValue) + '</th><th scope="col">Monte Carlo</th><th scope="col">Bootstrap</th></tr>' +
          '</thead>' +
          '<tbody>' + rowsHtml + '</tbody>' +
        '</table>' +
      '</div>';
  }

  // ---------------------------------------------------------------- layout: same size, aligned, joined by lines

  function levelsOf(flow) {
    var levels = [];
    flow.querySelectorAll('.decision-level-choice').forEach(function (card) {
      var level = Number(card.dataset.level);
      (levels[level] = levels[level] || []).push(card);
    });
    return levels;
  }

  function equalizeCards(flow) {
    var cards = Array.prototype.slice.call(flow.querySelectorAll('.decision-choice'));
    cards.forEach(function (card) { card.style.width = card.style.minHeight = card.style.transform = ''; });
    var boxes = cards.map(function (card) { return card.getBoundingClientRect(); });
    var widest = Math.max.apply(null, boxes.map(function (box) { return Math.ceil(box.width); }));
    var tallest = Math.max.apply(null, boxes.map(function (box) { return Math.ceil(box.height); }));
    var column = Math.floor(flow.querySelector('.decision-column').getBoundingClientRect().width);
    var width = Math.min(widest, column);
    cards.forEach(function (card) {
      card.style.width = width + 'px';
      card.style.minHeight = tallest + 'px';
    });
  }

  // Moves each card to the middle of its children, as far as the cards of its column leave room.
  function alignWithChildren(flow) {
    var frame = flow.getBoundingClientRect();
    var levels = levelsOf(flow);
    function middle(card) {
      var box = card.getBoundingClientRect();
      return box.top - frame.top + box.height / 2;
    }
    for (var level = levels.length - 2; level >= 0; level -= 1) {
      var items = levels[level].map(function (card) {
        var children = levels[level + 1].filter(function (child) { return child.dataset.parentNodeId === card.dataset.nodeId; });
        var now = middle(card);
        var target = children.length
          ? children.reduce(function (sum, child) { return sum + middle(child); }, 0) / children.length
          : now;
        return { card: card, half: card.offsetHeight / 2, now: now, at: target };
      });
      items.forEach(function (item, index) {
        var previous = items[index - 1];
        item.at = Math.max(item.at, previous ? previous.at + previous.half + item.half + CARD_GAP : item.half);
      });
      items.slice().reverse().forEach(function (item, index, reversed) {
        var next = reversed[index - 1];
        item.at = Math.min(item.at, next ? next.at - next.half - item.half - CARD_GAP : frame.height - item.half);
      });
      items.forEach(function (item) {
        if (Math.abs(item.at - item.now) > 0.5) item.card.style.transform = 'translateY(' + Math.round(item.at - item.now) + 'px)';
      });
    }
  }

  // A line with two rounded corners, or a straight one when there is no room for them.
  function linkPath(from, to) {
    var radius = Math.min(8, (to.x - from.x) / 2);
    var dy = to.y - from.y;
    if (Math.abs(dy) < 0.5) return 'M' + from.x + ' ' + from.y + ' H' + to.x;
    if (Math.abs(dy) < radius * 2) return 'M' + from.x + ' ' + from.y + ' L' + to.x + ' ' + to.y;
    var x = (from.x + to.x) / 2;
    var step = dy > 0 ? radius : -radius;
    var arc = ' A' + radius + ' ' + radius + ' 0 0 ';
    return 'M' + from.x + ' ' + from.y + ' H' + (x - radius) +
      arc + (dy > 0 ? 1 : 0) + ' ' + x + ' ' + (from.y + step) +
      ' V' + (to.y - step) +
      arc + (dy > 0 ? 0 : 1) + ' ' + (x + radius) + ' ' + to.y +
      ' H' + to.x;
  }

  function drawLinks(flow) {
    var svg = flow.querySelector('.decision-links');
    var frame = flow.getBoundingClientRect();
    function side(card, edge) {
      var box = card.getBoundingClientRect();
      return { x: Math.round(box[edge] - frame.left), y: Math.round(box.top - frame.top + box.height / 2) };
    }
    svg.setAttribute('viewBox', '0 0 ' + Math.round(frame.width) + ' ' + Math.round(frame.height));
    var links = [];
    levelsOf(flow).forEach(function (cards, level, levels) {
      cards.forEach(function (card) {
        var parent = level
          ? levels[level - 1].find(function (item) { return item.dataset.nodeId === card.dataset.parentNodeId; })
          : flow.querySelector('.decision-start-choice.is-active');
        if (!parent) return;
        var best = card.classList.contains('decision-choice--best');
        links.push({
          best: best,
          html: '<path class="decision-link' + (card.classList.contains('is-active') ? ' is-active' : '') +
            (best ? ' decision-link--best' : '') + '" d="' + linkPath(side(parent, 'right'), side(card, 'left')) + '"/>',
        });
      });
    });
    // The path to the best condition goes on top of the others.
    links.sort(function (a, b) { return a.best - b.best; });
    svg.innerHTML = links.map(function (link) { return link.html; }).join('');
  }

  function layOut(root) {
    if (!root || !root.offsetWidth) return;
    root.querySelectorAll('.decision-flow').forEach(function (flow) {
      equalizeCards(flow);
      alignWithChildren(flow);
      drawLinks(flow);
    });
  }

  // ---------------------------------------------------------------- page

  // Draws a root again and gives the focus back to the card that had it.
  function paint(root, html) {
    var active = document.activeElement;
    var held = active && root.contains(active) && active.closest('.decision-flow-scroll');
    var selector = held && '.decision-flow-scroll[data-factor="' + CSS.escape(held.dataset.factor) + '"] ' +
      (active.dataset.nodeId
        ? '[data-node-id="' + CSS.escape(active.dataset.nodeId) + '"]'
        : '[data-start-key="' + CSS.escape(active.dataset.startKey || '') + '"]');
    root.innerHTML = html;
    layOut(root);
    var again = selector && root.querySelector(selector);
    if (again) again.focus({ preventScroll: true });
  }

  function paintTrees() {
    document.querySelectorAll('#decision-tree-plots [data-tree]').forEach(function (root) {
      paint(root, treeHtml(root.dataset.tree));
    });
    if (openFactor) paint(byId('decision-tree-modal-canvas'), treeHtml(openFactor));
  }

  function render(detail) {
    var block = byId('decision-tree-block');
    var rows = (detail.result && detail.result.decisionRows) || [];
    block.classList.toggle('hidden', !rows.length);
    if (!rows.length) {
      view = null;
      byId('decision-tree-canvas').innerHTML = byId('decision-tree-plots').innerHTML = '';
      return;
    }

    var byFactor = {};
    rows.forEach(function (row) { (byFactor[row.start_factor] = byFactor[row.start_factor] || []).push(row); });
    Object.keys(byFactor).forEach(function (factor) {
      byFactor[factor].sort(function (a, b) { return compareLevels(a.start_value, b.start_value); });
    });
    // The global best is the condition with the best mean, as in the simulation, and not the last of the
    // reference order, which ranks by the best single run.
    var best = rows[0].global_best_model;
    view = {
      copy: detail.copy,
      formatPct: detail.formatPct,
      byFactor: byFactor,
      factors: Object.keys(byFactor).sort(),
      best: detail.displayByModel[best] || best,
      legend: detail.preset === 'detection' ? detail.copy.decisionLegendNoteDetection : detail.copy.decisionLegendNote,
    };
    byId('decision-tree-canvas').innerHTML = summaryHtml();
    byId('decision-tree-plots').innerHTML = view.factors.map(treeCardHtml).join('');
    paintTrees();
  }

  function onTreeClick(event) {
    var card = event.target.closest('.decision-choice');
    var expand = event.target.closest('[data-expand-factor]');
    if (expand) {
      openWindow(expand.dataset.expandFactor);
    } else if (card) {
      var choice = choiceOf(card.closest('.decision-flow-scroll').dataset.factor);
      if (card.dataset.startKey) {
        choice.start = card.dataset.startKey;
        choice.path = [];
      } else {
        choice.path = choice.path.slice(0, Number(card.dataset.level));
        choice.path.push(card.dataset.nodeId);
      }
      paintTrees();
    }
  }

  function openWindow(factor) {
    openFactor = factor;
    byId('decision-tree-modal-title').textContent = treeTitle(factor);
    byId('decision-tree-modal-overlay').classList.remove('hidden');
    paint(byId('decision-tree-modal-canvas'), treeHtml(factor));
  }

  function closeWindow() {
    openFactor = null;
    byId('decision-tree-modal-overlay').classList.add('hidden');
    byId('decision-tree-modal-canvas').innerHTML = '';
  }

  ['decision-tree-plots', 'decision-tree-modal-canvas'].forEach(function (id) {
    var root = byId(id);
    var width = 0;
    root.addEventListener('click', onTreeClick);
    new ResizeObserver(function () {
      if (root.offsetWidth === width) return;
      width = root.offsetWidth;
      layOut(root);
    }).observe(root);
  });
  byId('btn-close-decision-tree-modal').addEventListener('click', closeWindow);
  document.addEventListener('ablation-tests:simulation', function (event) { render(event.detail); });
})();
