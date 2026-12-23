// Calculations of Standardizing Comparisons, without any drawing: survival function of the runs against the fitted
// distribution, exceedance curves, and standard error of the mean and of the standard deviation by number of runs.
// In all of them, `info` is what matters of the metric: { negated, family }, with `negated` true when lower is better,
// and `family` the distribution that Monte Carlo fits, 'normal' or 'lognormal'.

(function () {
  'use strict';

  const SAMPLE_SIZES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
  const MAX_SAMPLE_SIZE = SAMPLE_SIZES[SAMPLE_SIZES.length - 1];

  // The curves work in higher-is-better space, where the favorable tail is the upper one. A lower-is-better metric
  // (the CPC18 error) is negated, so its P90 is the P10 of the error and a run "above" it has a lower error, the
  // target of the CPC18 article.
  function orientedValues(values, info) {
    const data = (values || []).filter(v => Number.isFinite(v));
    return info && info.negated ? data.map(v => -v) : data;
  }

  // Box-Muller normal sample
  function normalSample(mean, std) {
    let u;
    do { u = Math.random(); } while (u === 0);
    return mean + std * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random());
  }

  // Normal inverse CDF (ppf) using approximation (for browser, no scipy)
  // Source: https://stackoverflow.com/a/36641438
  function normalPpf(p, mean, std) {
    if (p <= 0) return -Infinity;
    if (p >= 1) return Infinity;
    const a1 = -39.6968302866538, a2 = 220.946098424521, a3 = -275.928510446969;
    const a4 = 138.357751867269, a5 = -30.6647980661472, a6 = 2.50662827745924;
    const b1 = -54.4760987982241, b2 = 161.585836858041, b3 = -155.698979859887;
    const b4 = 66.8013118877197, b5 = -13.2806815528857;
    const c1 = -0.00778489400243029, c2 = -0.322396458041136, c3 = -2.40075827716184;
    const c4 = -2.54973253934373, c5 = 4.37466414146497, c6 = 2.93816398269878;
    const d1 = 0.00778469570904146, d2 = 0.32246712907004, d3 = 2.445134137143;
    const d4 = 3.75440866190742;
    const pLow = 0.02425, pHigh = 1 - pLow;
    let q, r;
    if (p < pLow) {
      q = Math.sqrt(-2 * Math.log(p));
      return mean + std * (((((c1 * q + c2) * q + c3) * q + c4) * q + c5) * q + c6) /
        ((((d1 * q + d2) * q + d3) * q + d4) * q + 1);
    } else if (p <= pHigh) {
      q = p - 0.5;
      r = q * q;
      return mean + std * (((((a1 * r + a2) * r + a3) * r + a4) * r + a5) * r + a6) * q /
        (((((b1 * r + b2) * r + b3) * r + b4) * r + b5) * r + 1);
    } else {
      q = Math.sqrt(-2 * Math.log(1 - p));
      return mean - std * (((((c1 * q + c2) * q + c3) * q + c4) * q + c5) * q + c6) /
        ((((d1 * q + d2) * q + d3) * q + d4) * q + 1);
    }
  }

  // Monte Carlo draw of one run, in the oriented space, from the family of the metric fitted to the runs: the normal
  // with the given ddof (as in mnist-learning-playground sampling_param_compute.py), or the lognormal fitted by
  // maximum likelihood to the positive errors (mean and ddof = 0 std of their logarithms, as the CPC18 article does).
  function makeMcSampler(data, info, ddof) {
    const n = data.length;
    if (info && info.family === 'lognormal') {
      const sign = info.negated ? -1 : 1;
      const logs = data.map(v => Math.log(sign * v));
      const lm = logs.reduce((a, b) => a + b, 0) / n;
      const ls = Math.sqrt(logs.reduce((a, b) => a + Math.pow(b - lm, 2), 0) / n);
      return { ok: ls > 1e-12, draw: () => sign * Math.exp(normalSample(lm, ls)) };
    }
    const mean = data.reduce((a, b) => a + b, 0) / n;
    const std = Math.sqrt(data.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / Math.max(1, n - (ddof || 0)));
    return { ok: std > 1e-9, draw: () => normalSample(mean, std) };
  }

  // Replace trailing zeros with null so Chart.js stops drawing the line there
  function trimTrailingZeros(arr) {
    let last = arr.length - 1;
    while (last > 0 && (arr[last] === 0 || arr[last] === null)) last--;
    return arr.map((v, i) => (i > last ? null : v));
  }

  // Compute survival function (empirical P(X > x_p) [%], oriented values) using the thresholds of the fitted family:
  // the normal with the ddof = 0 std (as in mnist-learning-playground plot_distribution.py), or the lognormal fitted
  // by maximum likelihood to the positive errors.
  function computeSurvivalFittedNormal(values, info) {
    if (!values.length) return Array(101).fill(null);
    const n = values.length;
    const percentiles = Array.from({length: 101}, (_, i) => i); // 0..100
    const data = values.filter(v => Number.isFinite(v));
    if (!data.length) return Array(101).fill(null);
    let quantile;
    if (info && info.family === 'lognormal') {
      // P-th percentile of the oriented values = (100 - P)-th percentile of the error, negated
      const sign = info.negated ? -1 : 1;
      const logs = data.map(v => Math.log(sign * v));
      const lm = logs.reduce((a, b) => a + b, 0) / logs.length;
      const ls = Math.sqrt(logs.reduce((a, b) => a + Math.pow(b - lm, 2), 0) / logs.length);
      if (ls < 1e-12) return Array(101).fill(null);
      quantile = p => sign * Math.exp(normalPpf(sign > 0 ? p : 1 - p, lm, ls));
    } else {
      const mean = data.reduce((a, b) => a + b, 0) / data.length;
      const std = Math.sqrt(data.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / data.length);
      if (std < 1e-9) return Array(101).fill(null);
      quantile = p => normalPpf(p, mean, std);
    }
    // For each percentile, compute the fitted threshold and empirical rate
    const raw = percentiles.map(p => {
      const threshold = quantile(p / 100);
      const survivors = data.filter(v => v > threshold).length;
      return (survivors / n) * 100;
    });
    return trimTrailingZeros(raw);
  }

  // Empirical percentile (linear interpolation)
  function empiricalPercentile(sortedData, p) {
    const idx = p / 100 * (sortedData.length - 1);
    const lo = Math.floor(idx), hi = Math.ceil(idx);
    return sortedData[lo] + (sortedData[hi] - sortedData[lo]) * (idx - lo);
  }

  // Number of values of an ascending array strictly greater than x.
  function countAbove(sorted, x) {
    let lo = 0, hi = sorted.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (sorted[mid] > x) hi = mid; else lo = mid + 1;
    }
    return sorted.length - lo;
  }

  // P(at least 1 of N > empirical P_x) for every sample size and every percentile of the range, in [0, 1], on oriented
  // values. As in mnist-learning-playground sampling_param_compute.py, the threshold is the empirical percentile, the
  // comparison is strict, Bootstrap resamples the runs and Monte Carlo draws from the normal fitted with the ddof = 0
  // standard deviation (or from the lognormal of the metric, see makeMcSampler). Each simulation draws N_max runs once
  // and is reused for every N and every percentile (at least one of the first N runs exceeds a threshold when their
  // maximum does), so the estimate of each point is the same as with separate draws, the curves are smoother, and the
  // article budget of 4e4 simulations stays fast.
  // method: 'bootstrap' | 'montecarlo'
  // Returns { [percentile]: Array(SAMPLE_SIZES.length) }.
  function computeExceedanceCurves(data, percentiles, method, iterations, info) {
    const n = data.length;
    const out = {};
    if (!n) {
      percentiles.forEach(p => { out[p] = SAMPLE_SIZES.map(() => null); });
      return out;
    }
    const sorted = data.slice().sort((a, b) => a - b);
    const mc = makeMcSampler(data, info, 0);
    if (!mc.ok) {
      percentiles.forEach(p => { out[p] = SAMPLE_SIZES.map(() => null); });
      return out;
    }

    // runningMax[s - 1][i]: maximum of the first s draws of simulation i.
    const runningMax = SAMPLE_SIZES.map(() => new Float64Array(iterations));
    for (let i = 0; i < iterations; i++) {
      let max = -Infinity;
      for (let s = 0; s < MAX_SAMPLE_SIZE; s++) {
        const val = method === 'bootstrap' ? data[Math.floor(Math.random() * n)] : mc.draw();
        if (val > max) max = val;
        runningMax[s][i] = max;
      }
    }
    runningMax.forEach(col => col.sort());
    percentiles.forEach(p => {
      const threshold = empiricalPercentile(sorted, p);
      out[p] = SAMPLE_SIZES.map(s => countAbove(runningMax[s - 1], threshold) / iterations);
    });
    return out;
  }

  // Standard error curves of one model.
  // method: 'analytical' | 'bootstrap' | 'montecarlo'
  // Returns { mean: [...], std: [...] }, one standard error per SAMPLE_SIZES entry, for the mean and the standard
  // deviation of N runs. As in mnist-learning-playground sampling_param_compute.py: analytical sigma/sqrt(N) and
  // sigma/sqrt(2(N-1)), Monte Carlo from the normal fitted with the ddof = 1 standard deviation (or from the lognormal
  // of the metric, see makeMcSampler), and the standard error as the ddof = 1 standard deviation of the estimates. Each
  // simulation draws N_max runs once and its first N runs give the estimate for every N, so both statistics and all
  // sizes come from the same draws.
  function computeSamplingErrorCurves(data, method, nIterations, info) {
    var n = data.length;
    var gMean = data.reduce(function (a, b) { return a + b; }, 0) / n;
    var gStd = Math.sqrt(data.reduce(function (a, b) { return a + Math.pow(b - gMean, 2); }, 0) / (n - 1));

    if (method === 'analytical') {
      return {
        mean: SAMPLE_SIZES.map(function (ns) { return gStd / Math.sqrt(ns); }),
        std: SAMPLE_SIZES.map(function (ns) { return ns < 2 ? NaN : gStd / Math.sqrt(2 * (ns - 1)); }),
      };
    }

    // Running sums of the draws centered on the mean of the runs (the standard deviation does not change, and the
    // sums of squares keep their precision): estimates of the mean and the sd of the first N draws, per simulation.
    var mc = method === 'montecarlo' ? makeMcSampler(data, info, 1) : null;
    var meanEst = SAMPLE_SIZES.map(function () { return new Float64Array(nIterations); });
    var sdEst = SAMPLE_SIZES.map(function () { return new Float64Array(nIterations); });
    for (var it = 0; it < nIterations; it++) {
      var sum = 0, sumSq = 0;
      for (var s = 1; s <= MAX_SAMPLE_SIZE; s++) {
        var v = (method === 'bootstrap' ? data[Math.floor(Math.random() * n)] : mc.draw()) - gMean;
        sum += v;
        sumSq += v * v;
        meanEst[s - 1][it] = gMean + sum / s;
        sdEst[s - 1][it] = s < 2 ? NaN : Math.sqrt(Math.max(0, (sumSq - sum * sum / s) / (s - 1)));
      }
    }
    function sdOf(estimates) {
      var m = 0;
      for (var i = 0; i < nIterations; i++) m += estimates[i];
      m /= nIterations;
      var acc = 0;
      for (var j = 0; j < nIterations; j++) acc += Math.pow(estimates[j] - m, 2);
      return Math.sqrt(acc / (nIterations - 1));
    }
    return {
      mean: SAMPLE_SIZES.map(function (ns, i) { return sdOf(meanEst[i]); }),
      std: SAMPLE_SIZES.map(function (ns, i) { return ns < 2 ? NaN : sdOf(sdEst[i]); }),
    };
  }

  // Mean of several curves at each point, over the values that exist. Null where there is none.
  function averageCurve(curves) {
    return SAMPLE_SIZES.map((_, i) => {
      const values = curves.map(curve => curve[i]).filter(Number.isFinite);
      return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
    });
  }

  window.StandardizingCurves = {
    SAMPLE_SIZES,
    orientedValues,
    computeSurvivalFittedNormal,
    computeExceedanceCurves,
    computeSamplingErrorCurves,
    averageCurve,
  };
})();
