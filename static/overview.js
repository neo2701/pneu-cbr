(async () => {
  renderNavbar('overview');
  const meta = await refreshNavBadges();
  if (!meta) return;

  document.getElementById('ovTotalCases').textContent = meta.total_cases;
  const s = meta.split_eval;
  if (s) {
    document.getElementById('ovTrainCount').textContent = `${s.train_count} Kasus`;
    document.getElementById('ovTrainAcc').textContent = `Train Accuracy: ${s.train_accuracy}%`;
    document.getElementById('ovTestCount').textContent = `${s.test_count} Kasus`;
    document.getElementById('ovTestAcc').textContent = `Test Accuracy: ${s.test_accuracy}%`;
    document.getElementById('ovF1').textContent = `${s.f1_score}%`;
    document.getElementById('ovPrecRec').textContent = `Precision: ${s.precision}% · Recall: ${s.recall}%`;
  }

  const entries = Object.entries(meta.feature_importances || {}).sort((a, b) => b[1] - a[1]);
  document.getElementById('ovImportanceGrid').innerHTML = entries.map(([name, pct]) => `
    <div class="imp-row">
      <span>${name}</span>
      <div class="imp-bar"><div class="imp-fill" style="width:${Math.min(100, pct * 2.5)}%"></div></div>
      <strong class="num">${pct}%</strong>
    </div>
  `).join('');
})();

