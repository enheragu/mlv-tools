/*
 * Statistics of the "Replication Across Machines" tool.
 *
 * Pure functions, with the definitions of the article scripts they reproduce:
 * - 06 (MNIST, GPU cells): mnist-learning-playground scripts/article/cross_machine.py
 * - 08 (CPC18, CPU machines): cpc18-learning-playground src/17_article_tables.py and
 *   src/18_text_numbers.py
 * Percentiles use linear interpolation (the numpy default) and standard deviations
 * say their ddof. Random draws use a seeded generator of this file, so bootstrap
 * results match the articles within resampling noise, not bit for bit.
 */
(function (root) {
  'use strict';

  // ---------- basic moments and order statistics ----------

  function mean(x) {
    var s = 0;
    for (var i = 0; i < x.length; i += 1) s += x[i];
    return s / x.length;
  }

  function sd(x, ddof) {
    var m = mean(x);
    var s = 0;
    for (var i = 0; i < x.length; i += 1) s += (x[i] - m) * (x[i] - m);
    return Math.sqrt(s / (x.length - (ddof || 0)));
  }

  function sortedCopy(x) {
    return Float64Array.from(x).sort();
  }

  // numpy.percentile with the default linear method, on an ascending array.
  function percentileSorted(a, q) {
    var n = a.length;
    if (!n) return NaN;
    var pos = (n - 1) * q / 100;
    var lo = Math.floor(pos);
    var hi = Math.min(lo + 1, n - 1);
    var frac = pos - lo;
    return frac === 0 ? a[lo] : a[lo] + (a[hi] - a[lo]) * frac;
  }

  function percentile(x, q) {
    return percentileSorted(sortedCopy(x), q);
  }

  function median(x) {
    return percentile(x, 50);
  }

  function argBest(x, lowerIsBetter) {
    var best = 0;
    for (var i = 1; i < x.length; i += 1) {
      if (lowerIsBetter ? x[i] < x[best] : x[i] > x[best]) best = i;
    }
    return best;
  }

  // ---------- distributions ----------

  // Inverse of the standard normal CDF (Acklam), refined with one Halley step.
  function normInv(p) {
    var a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
    var b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
    var c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
    var d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
    var q, r, x;
    if (p < 0.02425) {
      q = Math.sqrt(-2 * Math.log(p));
      x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    } else if (p > 1 - 0.02425) {
      q = Math.sqrt(-2 * Math.log(1 - p));
      x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    } else {
      q = p - 0.5;
      r = q * q;
      x = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
    }
    var e = normCdf(x) - p;
    var u = e * Math.sqrt(2 * Math.PI) * Math.exp(x * x / 2);
    return x - u / (1 + x * u / 2);
  }

  // Complementary error function (Numerical Recipes erfcc, relative error < 1.2e-7).
  function erfc(x) {
    var z = Math.abs(x);
    var t = 1 / (1 + 0.5 * z);
    var r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 +
      t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 +
      t * (-0.82215223 + t * 0.17087277)))))))));
    return x >= 0 ? r : 2 - r;
  }

  function normCdf(x) {
    return 0.5 * erfc(-x / Math.SQRT2);
  }

  function lnGamma(z) {
    var g = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
      12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - lnGamma(1 - z);
    z -= 1;
    var x = 0.99999999999980993;
    for (var i = 0; i < g.length; i += 1) x += g[i] / (z + i + 1);
    var t = z + g.length - 0.5;
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
  }

  // Regularized incomplete beta I_x(a, b) (continued fraction, modified Lentz).
  function betaInc(x, a, b) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    var front = Math.exp(lnGamma(a + b) - lnGamma(a) - lnGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    if (x > (a + 1) / (a + b + 2)) return 1 - betaInc(1 - x, b, a);
    var tiny = 1e-300;
    var f = 1, c = 1, d = 0;
    for (var i = 0; i <= 400; i += 1) {
      var m = Math.floor(i / 2);
      var num;
      if (i === 0) num = 1;
      else if (i % 2 === 0) num = (m * (b - m) * x) / ((a + 2 * m - 1) * (a + 2 * m));
      else num = -((a + m) * (a + b + m) * x) / ((a + 2 * m) * (a + 2 * m + 1));
      d = 1 + num * d;
      if (Math.abs(d) < tiny) d = tiny;
      d = 1 / d;
      c = 1 + num / c;
      if (Math.abs(c) < tiny) c = tiny;
      var cd = c * d;
      f *= cd;
      if (Math.abs(1 - cd) < 1e-14) break;
    }
    return front * (f - 1) / a;
  }

  // Two-sided p of Student's t with df degrees of freedom.
  function tTwoSided(t, df) {
    return betaInc(df / (df + t * t), df / 2, 0.5);
  }

  // Quantile of Student's t (bisection on the two-sided tail).
  function tInv(p, df) {
    var tail = 2 * Math.min(p, 1 - p);
    var lo = 0, hi = 1e3;
    for (var i = 0; i < 200; i += 1) {
      var mid = (lo + hi) / 2;
      if (tTwoSided(mid, df) > tail) lo = mid; else hi = mid;
    }
    var t = (lo + hi) / 2;
    return p < 0.5 ? -t : t;
  }

  // ---------- ranks and seed order ----------

  // Average ranks (1-based), as scipy.stats.rankdata.
  function rankAverage(x) {
    var n = x.length;
    var idx = new Array(n);
    for (var i = 0; i < n; i += 1) idx[i] = i;
    idx.sort(function (p, q) { return x[p] - x[q]; });
    var ranks = new Float64Array(n);
    var ties = [];
    var k = 0;
    while (k < n) {
      var j = k;
      while (j + 1 < n && x[idx[j + 1]] === x[idx[k]]) j += 1;
      var r = (k + j) / 2 + 1;
      for (var t = k; t <= j; t += 1) ranks[idx[t]] = r;
      if (j > k) ties.push(j - k + 1);
      k = j + 1;
    }
    return { ranks: ranks, ties: ties };
  }

  function pearson(x, y) {
    var mx = mean(x), my = mean(y);
    var sxy = 0, sxx = 0, syy = 0;
    for (var i = 0; i < x.length; i += 1) {
      sxy += (x[i] - mx) * (y[i] - my);
      sxx += (x[i] - mx) * (x[i] - mx);
      syy += (y[i] - my) * (y[i] - my);
    }
    return sxy / Math.sqrt(sxx * syy);
  }

  // Spearman correlation; 1 when either side is constant (06 cross_machine.py:63).
  function spearman(x, y) {
    if (sd(x) === 0 || sd(y) === 0) return 1;
    return pearson(rankAverage(x).ranks, rankAverage(y).ranks);
  }

  // 06 (cross_machine.py:64-66): % of seed pairs whose order is inverted, over the
  // pairs that are not tied in either unit.
  function inversionsExcludingTies(u, w) {
    var inv = 0, valid = 0;
    for (var i = 0; i < u.length; i += 1) {
      for (var j = i + 1; j < u.length; j += 1) {
        var du = Math.sign(u[i] - u[j]), dw = Math.sign(w[i] - w[j]);
        if (du !== 0 && dw !== 0) {
          valid += 1;
          if (du !== dw) inv += 1;
        }
      }
    }
    return valid ? 100 * inv / valid : 0;
  }

  // 08 (18_text_numbers.py:213-219): share of seed pairs strictly inverted, over all
  // pairs and over the closest 10% of pairs of x.
  function inversionsAllPairs(x, y) {
    var n = x.length;
    var m = n * (n - 1) / 2;
    var adx = new Float64Array(m);
    var inverted = new Uint8Array(m);
    var k = 0, inv = 0;
    for (var i = 0; i < n; i += 1) {
      for (var j = i + 1; j < n; j += 1) {
        var dx = x[i] - x[j], dy = y[i] - y[j];
        adx[k] = Math.abs(dx);
        if (dx * dy < 0) { inverted[k] = 1; inv += 1; }
        k += 1;
      }
    }
    var cut = percentile(adx, 10);
    var close = 0, closeInv = 0;
    for (k = 0; k < m; k += 1) {
      if (adx[k] <= cut) {
        close += 1;
        closeInv += inverted[k];
      }
    }
    return { all: 100 * inv / m, close10: close ? 100 * closeInv / close : 0 };
  }

  // ---------- variance shares ----------

  // 06 (cross_machine.py:70-74): seed, cell and seed x cell components of a cells x seeds
  // matrix, as shares (%) of their sum.
  function varianceShares06(M) {
    var k = M.length, n = M[0].length;
    var rowMeans = M.map(mean);
    var colMeans = new Float64Array(n);
    var gm = 0;
    for (var j = 0; j < n; j += 1) {
      var s = 0;
      for (var i = 0; i < k; i += 1) s += M[i][j];
      colMeans[j] = s / k;
      gm += s;
    }
    gm /= k * n;
    var vSeed = Math.pow(sd(colMeans, 1), 2);
    var vCell = Math.pow(sd(rowMeans, 1), 2);
    var ss = 0;
    for (var a = 0; a < k; a += 1) {
      for (var b = 0; b < n; b += 1) {
        var r = M[a][b] - colMeans[b] - rowMeans[a] + gm;
        ss += r * r;
      }
    }
    var vRes = ss / ((k - 1) * (n - 1));
    var tot = vSeed + vCell + vRes;
    if (!tot) return { seed: 100, cell: 0, interaction: 0 };
    return { seed: 100 * vSeed / tot, cell: 100 * vCell / tot, interaction: 100 * vRes / tot };
  }

  // 08 (18_text_numbers.py:222-227): share (%) of the total SS of the seed x machine table
  // of two machines that is neither seed nor machine main effect.
  function interactionShare08(x, y) {
    var n = x.length;
    var gm = (mean(x) + mean(y)) / 2;
    var total = 0, ssSeed = 0;
    for (var i = 0; i < n; i += 1) {
      total += (x[i] - gm) * (x[i] - gm) + (y[i] - gm) * (y[i] - gm);
      var rm = (x[i] + y[i]) / 2;
      ssSeed += 2 * (rm - gm) * (rm - gm);
    }
    var ssMachine = n * (Math.pow(mean(x) - gm, 2) + Math.pow(mean(y) - gm, 2));
    return total ? 100 * (total - ssSeed - ssMachine) / total : 0;
  }

  // ---------- tail statistic (P90 empirical in 06, P10 of a lognormal fit in 08) ----------

  function tailStat(x, tail) {
    if (tail.fit === 'lognormal') {
      var logs = x.map(Math.log);
      return Math.exp(mean(logs) + normInv(tail.percentile / 100) * sd(logs, 0));
    }
    return percentile(x, tail.percentile);
  }

  // ---------- random generator and bootstrap ----------

  // Seeded 32-bit generator (mulberry32).
  function makeRng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // 08 (17_article_tables.py:81-86): bootstrap 95% CI of the lognormal P10.
  function lognormalTailCi(x, tail, nBoot, seed) {
    var rng = makeRng(seed);
    var n = x.length;
    var logs = Float64Array.from(x, Math.log);
    var z = normInv(tail.percentile / 100);
    var draws = new Float64Array(nBoot);
    for (var b = 0; b < nBoot; b += 1) {
      var s = 0, s2 = 0;
      for (var i = 0; i < n; i += 1) {
        var v = logs[Math.floor(rng() * n)];
        s += v;
        s2 += v * v;
      }
      var m = s / n;
      draws[b] = Math.exp(m + z * Math.sqrt(Math.max(s2 / n - m * m, 0)));
    }
    draws.sort();
    return [percentileSorted(draws, 2.5), percentileSorted(draws, 97.5)];
  }

  var TRANSFER_STATS = ['mean', 'median', 'p90', 'p95', 'p99', 'best'];

  function statsOfSorted(a, lowerIsBetter) {
    var s = 0;
    for (var i = 0; i < a.length; i += 1) s += a[i];
    return {
      mean: s / a.length,
      median: percentileSorted(a, 50),
      p90: percentileSorted(a, 90),
      p95: percentileSorted(a, 95),
      p99: percentileSorted(a, 99),
      best: lowerIsBetter ? a[0] : a[a.length - 1]
    };
  }

  // 06 (cross_machine.py:44-59): for each statistic, observed range between the cells
  // (rows of M) and the probability that resampling every cell from the pooled runs
  // gives a range at least as large. One resample per replicate feeds all the
  // statistics (the script draws one per statistic; the marginal probabilities are the
  // same). Runs in chunks so the page stays responsive.
  function transferProbability(M, options) {
    var opts = options || {};
    var nBoot = opts.nBoot || 40000;
    var lowerIsBetter = !!opts.lowerIsBetter;
    var rng = makeRng(opts.seed || 20260904);
    var k = M.length, n = M[0].length;
    var pooled = new Float64Array(k * n);
    for (var i = 0; i < k; i += 1) pooled.set(M[i], i * n);
    var observed = {};
    var per = M.map(function (row) { return statsOfSorted(sortedCopy(row), lowerIsBetter); });
    TRANSFER_STATS.forEach(function (st) {
      var vals = per.map(function (p) { return p[st]; });
      observed[st] = Math.max.apply(null, vals) - Math.min.apply(null, vals);
    });
    var hits = {};
    TRANSFER_STATS.forEach(function (st) { hits[st] = 0; });
    var buf = new Float64Array(n);
    var done = 0;
    var chunk = opts.chunk || 500;
    return new Promise(function (resolve) {
      function step() {
        var end = Math.min(done + chunk, nBoot);
        for (var b = done; b < end; b += 1) {
          var lo = {}, hi = {};
          for (var c = 0; c < k; c += 1) {
            for (var j = 0; j < n; j += 1) buf[j] = pooled[Math.floor(rng() * pooled.length)];
            buf.sort();
            var st = statsOfSorted(buf, lowerIsBetter);
            for (var t = 0; t < TRANSFER_STATS.length; t += 1) {
              var key = TRANSFER_STATS[t];
              if (c === 0 || st[key] < lo[key]) lo[key] = st[key];
              if (c === 0 || st[key] > hi[key]) hi[key] = st[key];
            }
          }
          for (var t2 = 0; t2 < TRANSFER_STATS.length; t2 += 1) {
            var key2 = TRANSFER_STATS[t2];
            if (hi[key2] - lo[key2] >= observed[key2] - 1e-12) hits[key2] += 1;
          }
        }
        done = end;
        if (typeof opts.onProgress === 'function') opts.onProgress(done / nBoot);
        if (done < nBoot) {
          setTimeout(step, 0);
        } else {
          var p = {};
          TRANSFER_STATS.forEach(function (st) { p[st] = hits[st] / nBoot; });
          resolve({ observed: observed, p: p });
        }
      }
      step();
    });
  }

  // ---------- paired comparison of two machines (08 Appendix D) ----------

  // 08 (18_text_numbers.py:198-200): t interval of the mean of the paired differences.
  function pairedCi(d, level) {
    var half = tInv(0.5 + level / 2, d.length - 1) * sd(d, 1) / Math.sqrt(d.length);
    var m = mean(d);
    return [m - half, m + half];
  }

  // scipy.stats.ttest_rel: two-sided p.
  function pairedT(d) {
    var t = mean(d) / (sd(d, 1) / Math.sqrt(d.length));
    return tTwoSided(Math.abs(t), d.length - 1);
  }

  // scipy.stats.wilcoxon for large samples: zeros dropped, normal approximation with
  // tie correction and no continuity correction; two-sided p.
  function wilcoxonP(d) {
    var nz = [];
    for (var i = 0; i < d.length; i += 1) if (d[i] !== 0) nz.push(d[i]);
    var n = nz.length;
    if (!n) return 1;
    var r = rankAverage(nz.map(Math.abs));
    var rPlus = 0;
    for (i = 0; i < n; i += 1) if (nz[i] > 0) rPlus += r.ranks[i];
    var mn = n * (n + 1) / 4;
    var se = n * (n + 1) * (2 * n + 1) / 24;
    r.ties.forEach(function (t) { se -= (t * t * t - t) / 48; });
    var z = (rPlus - mn) / Math.sqrt(se);
    return 2 * normCdf(-Math.abs(z));
  }

  // ---------- pairing helpers ----------

  // Columns of the units over the seeds that every unit has (the articles use only the
  // seeds trained in every cell or path).
  function commonColumns(condition, unitIds, source) {
    var values = source || condition.values;
    var cols = unitIds.map(function () { return []; });
    var keep = [];
    for (var i = 0; i < condition.seeds.length; i += 1) {
      var ok = true;
      for (var u = 0; u < unitIds.length; u += 1) {
        var arr = values[unitIds[u]];
        if (!arr || arr[i] === null || arr[i] === undefined) { ok = false; break; }
      }
      if (!ok) continue;
      keep.push(i);
      for (u = 0; u < unitIds.length; u += 1) cols[u].push(values[unitIds[u]][i]);
    }
    return { index: keep, columns: cols };
  }

  // 08 (17_article_tables.py:139-143): the value of a path is that of the first of its
  // machines that has the seed (machines of a path agree bit for bit).
  function collapseGroups(condition, groups, key) {
    var src = condition[key || 'values'];
    if (!src) return null;
    var out = {};
    groups.forEach(function (g) {
      var members = g.units.filter(function (u) { return src[u]; });
      if (!members.length) return;
      out[g.id] = condition.seeds.map(function (_, i) {
        for (var m = 0; m < members.length; m += 1) {
          var v = src[members[m]][i];
          if (v !== null && v !== undefined) return v;
        }
        return null;
      });
    });
    return out;
  }

  var api = {
    mean: mean, sd: sd, median: median, percentile: percentile, percentileSorted: percentileSorted, argBest: argBest,
    normInv: normInv, normCdf: normCdf, tInv: tInv, tTwoSided: tTwoSided,
    spearman: spearman, inversionsExcludingTies: inversionsExcludingTies, inversionsAllPairs: inversionsAllPairs,
    varianceShares06: varianceShares06, interactionShare08: interactionShare08,
    tailStat: tailStat, lognormalTailCi: lognormalTailCi, transferProbability: transferProbability, TRANSFER_STATS: TRANSFER_STATS,
    pairedCi: pairedCi, pairedT: pairedT, wilcoxonP: wilcoxonP,
    commonColumns: commonColumns, collapseGroups: collapseGroups, makeRng: makeRng
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CrossMachineStats = api;
})(typeof window !== 'undefined' ? window : this);
