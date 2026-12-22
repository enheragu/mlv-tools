(function () {
  if (window.StandardizingComparisonsToolConfig) return;

  window.StandardizingComparisonsToolConfig = {
    toolId: 'StandardizingComparisons',
    title: 'Standardizing Comparisons',
    presets: {
      mnist: {
        metrics: {
          accuracy: {
            files: [
              '../raw_data/accuracy_data_raw.yaml',
              '../raw_data/ablation_accuracy_data_raw.yaml'
            ],
            scale: 'percent'
          }
        }
      },
      detection: {
        metrics: {
          map50: {
            files: [
              '../raw_data/mAP50_data_raw.yaml'
            ],
            scale: 'ratio'
          },
          map5095: {
            files: [
              '../raw_data/mAP50-95_data_raw.yaml'
            ],
            scale: 'ratio'
          },
          precision: {
            files: [
              '../raw_data/P_data_raw.yaml'
            ],
            scale: 'ratio'
          },
          recall: {
            files: [
              '../raw_data/R_data_raw.yaml'
            ],
            scale: 'ratio'
          }
        }
      },
      cpc18: {
        metrics: {
          // CPC18 mean prediction error (MSE x100). Lower is better, so the
          // shared core flags it lowerIsBetter (best run = min, misranking
          // computed in the negated space; display stays positive).
          mse: {
            files: [
              '../raw_data/cpc18_mse_data_raw.yaml'
            ],
            scale: 'percent',
            lowerIsBetter: true,
            mcFamily: 'lognormal'
          },
          // Fragile configuration of the CPC18 article (Section 3.6, the original protocol, kept as a contrast)
          mseFragile: {
            files: [
              '../raw_data/cpc18_mse_data_raw_fragile.yaml'
            ],
            scale: 'percent',
            lowerIsBetter: true,
            mcFamily: 'lognormal',
            contextKey: 'caseContextCpc18Fragile'
          }
        }
      }
    },
    modelOrderPolicy: {
      mnist: {
        accuracy: 'yaml'
      },
      detection: {
        map50: 'yaml',
        map5095: 'yaml',
        precision: 'yaml',
        recall: 'yaml'
      },
      cpc18: {
        mse: 'yaml',
        mseFragile: 'yaml'
      }
    },
    selectAllByDefault: true,
    defaultAutoselectCount: 4
  };
})();
