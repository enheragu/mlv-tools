(function () {
  function boot() {
    if (!window.StatMlvaComparisonCore || !window.AblationTestsToolConfig || !window.AblationTestsI18n) {
      console.error('[AblationTests] Missing shared dependencies.');
      return;
    }

    window.StatMlvaComparisonCore.init({
      toolConfig: window.AblationTestsToolConfig,
      i18nApi: window.AblationTestsI18n,
      chartMode: 'histogram',
      resultsMode: 'ablation',
      toolId: 'AblationTests',
      onRenderChart: function (snapshot) {
        document.dispatchEvent(new CustomEvent('ablation-tests:data-update', { detail: snapshot }));
      },
      onSimulationResult: function (detail) {
        document.dispatchEvent(new CustomEvent('ablation-tests:simulation', { detail: detail }));
      },
    });
  }

  boot();
})();
