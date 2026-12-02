renderNavbar('diagnosis');
refreshNavBadges();

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.tab).classList.remove('hidden');
  });
});

function renderDiagnosisResult(cbr) {
  const sec = document.getElementById('resultSection');
  sec.classList.remove('hidden');

  const isPos = cbr.diagnosis === 'Yes';
  const banner = document.getElementById('diagnosisBanner');
  banner.className = `verdict-bar ${isPos ? 'pos' : 'neg'}`;
  banner.innerHTML = `
    <div>
      <div class="muted">Hasil Diagnosis Sistem (Reuse &mdash; Majority Voting)</div>
      <div class="verdict-title">${cbr.diagnosis_label}</div>
      <div class="muted num">Keyakinan: <strong>${cbr.confidence_pct}%</strong> (${cbr.reuse.votes_yes} suara Yes vs ${cbr.reuse.votes_no} suara No dari ${cbr.reuse.total_trees} pohon)</div>
    </div>
    <span class="tag ${isPos ? 'tag-pos' : 'tag-neg'}">Diagnosis: ${cbr.diagnosis}</span>
  `;

  document.getElementById('retrieveTableBody').innerHTML = cbr.retrieve.top_k.map(item => `
    <tr>
      <td>#${item.rank}</td>
      <td><strong>${item.PatientID}</strong></td>
      <td><strong>${item.global_similarity_pct}%</strong></td>
      <td>${item.rf_proximity_pct}% (${item.matching_trees_count}/${item.total_trees})</td>
      <td><span class="tag ${item.Diagnosis === 'Yes' ? 'tag-pos' : 'tag-neg'}">${item.Diagnosis} (${item.Diagnosis_label})</span></td>
    </tr>
  `).join('');

  document.getElementById('localGlobalDetails').innerHTML = cbr.retrieve.top_k.map(item => `
    <details class="acc-item" ${item.rank === 1 ? 'open' : ''}>
      <summary>
        <span>Rank #${item.rank} &mdash; ${item.PatientID} (Global Sim: ${item.global_similarity_pct}%)</span>
        <span class="tag ${item.Diagnosis === 'Yes' ? 'tag-pos' : 'tag-neg'}">${item.Diagnosis}</span>
      </summary>
      <div class="table-wrap" style="margin-top:10px;">
        <table class="clean-table">
          <thead>
            <tr>
              <th>Atribut</th>
              <th>Kasus Baru</th>
              <th>Kasus ${item.PatientID}</th>
              <th>Range</th>
              <th>Local Sim (s<sub>i</sub>)</th>
              <th>Bobot RF (w<sub>i</sub>)</th>
              <th>w<sub>i</sub> &times; s<sub>i</sub></th>
            </tr>
          </thead>
          <tbody>
            ${item.local_details.map(d => `
              <tr>
                <td><strong>${d.feature}</strong></td>
                <td>${d.query_raw} (${d.query_enc})</td>
                <td>${d.case_raw} (${d.case_enc})</td>
                <td>${d.type === 'Nominal' ? 'Nominal' : d.range}</td>
                <td>${d.local_sim}</td>
                <td>${d.weight}</td>
                <td>${d.weighted_sim}</td>
              </tr>
            `).join('')}
          </tbody>
          <tfoot>
            <tr style="background:#F0FDFA;font-weight:700;">
              <td colspan="5">Global Similarity = (&Sigma; w<sub>i</sub>&middot;s<sub>i</sub> / &Sigma; w<sub>i</sub>) &times; 100%</td>
              <td>${item.weight_sum}</td>
              <td>${item.weighted_sum} &rarr; ${item.global_similarity_pct}%</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </details>
  `).join('');

  document.getElementById('votingSummary').innerHTML = `
    <div class="vote-card">
      <div class="muted">Suara Sakit Paru (Yes)</div>
      <strong class="num" style="font-size:1.15rem;color:var(--pos);">${cbr.reuse.votes_yes} / ${cbr.reuse.total_trees} Pohon</strong>
    </div>
    <div class="vote-card">
      <div class="muted">Suara Tidak Sakit Paru (No)</div>
      <strong class="num" style="font-size:1.15rem;color:var(--accent);">${cbr.reuse.votes_no} / ${cbr.reuse.total_trees} Pohon</strong>
    </div>
  `;

  document.getElementById('treePathsContainer').innerHTML = cbr.reuse.tree_details.map(t => `
    <details class="acc-item">
      <summary>
        <span>Pohon #${t.tree_no} (Leaf #${t.leaf_id})</span>
        <span class="tag ${t.prediction === 'Yes' ? 'tag-pos' : 'tag-neg'}">${t.prediction}</span>
      </summary>
      <ol class="path-list">
        ${t.path.map(step => `
          <li>
            <strong>${step.feature}</strong> = ${step.value}
            (<code>${step.operator} ${step.threshold_display}</code>)
            &mdash; Gini: ${step.gini}, Samples: ${step.samples} [No: ${step.class_counts.No}, Yes: ${step.class_counts.Yes}]
          </li>
        `).join('')}
      </ol>
    </details>
  `).join('');

  sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

document.getElementById('diagnoseForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {};
  for (const key of FEATURE_KEYS) {
    const el = document.getElementById(key);
    payload[key] = el.type === 'number' ? parseFloat(el.value) : el.value;
  }
  const res = await fetch('/api/diagnose', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  renderDiagnosisResult(data.cbr);
  await refreshNavBadges();
});

document.getElementById('btnPresetPos').addEventListener('click', () => {
  const preset = {
    Gender: 'F', Age: 62, Cough: 'Bloody', Fever: 'High',
    Shortness_of_breath: 'Severe', Chest_pain: 'Moderate', Fatigue: 'Severe',
    Confusion: 'Yes', Oxygen_saturation: 88, Crackles: 'Yes',
    Sputum_color: 'Green', Temperature: 40.2
  };
  for (const [k, v] of Object.entries(preset)) document.getElementById(k).value = v;
});

document.getElementById('btnPresetNeg').addEventListener('click', () => {
  const preset = {
    Gender: 'M', Age: 24, Cough: 'Dry', Fever: 'None',
    Shortness_of_breath: 'None', Chest_pain: 'None', Fatigue: 'Mild',
    Confusion: 'No', Oxygen_saturation: 98, Crackles: 'No',
    Sputum_color: 'Clear', Temperature: 36.7
  };
  for (const [k, v] of Object.entries(preset)) document.getElementById(k).value = v;
});

