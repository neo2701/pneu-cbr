renderNavbar('cases');
refreshNavBadges();

let allCases = [];
let totalCount = 0;

async function fetchCases() {
  const res = await fetch('/api/cases?limit=2000&offset=0');
  const data = await res.json();
  allCases = data.items;
  totalCount = data.total;
  document.getElementById('casesTotalTag').textContent = `${totalCount} Kasus`;
  applyFilters();
}

function applyFilters() {
  const q = document.getElementById('searchInput').value.trim().toLowerCase();
  const diag = document.getElementById('diagFilter').value;

  const filtered = allCases.filter(c => {
    const matchQ = !q || String(c.PatientID).toLowerCase().includes(q);
    const matchD = diag === 'ALL' || c.Diagnosis === diag;
    return matchQ && matchD;
  });

  const tbody = document.getElementById('caseBaseTableBody');
  tbody.innerHTML = filtered.map((c, idx) => {
    const isNew = String(c.PatientID).startsWith('NEW');
    return `
      <tr class="${isNew ? 'row-new' : ''}">
        <td>${filtered.length - idx}</td>
        <td><strong>${c.PatientID}</strong></td>
        <td>${c.Gender}</td>
        <td>${c.Age}</td>
        <td>${c.Cough}</td>
        <td>${c.Fever}</td>
        <td>${c.Shortness_of_breath}</td>
        <td>${c.Chest_pain}</td>
        <td>${c.Fatigue}</td>
        <td>${c.Confusion}</td>
        <td>${c.Oxygen_saturation}</td>
        <td>${c.Crackles}</td>
        <td>${c.Sputum_color}</td>
        <td>${c.Temperature}</td>
        <td><span class="tag ${c.Diagnosis === 'Yes' ? 'tag-pos' : 'tag-neg'}">${c.Diagnosis}</span></td>
      </tr>
    `;
  }).join('');
}

document.getElementById('searchInput').addEventListener('input', applyFilters);
document.getElementById('diagFilter').addEventListener('change', applyFilters);

fetchCases();

