renderNavbar('revise');
refreshNavBadges();

let reviseCache = [];

async function fetchRevise() {
  const res = await fetch('/api/revise');
  const data = await res.json();
  reviseCache = data.items;
  renderReviseTable(reviseCache);
}

function renderReviseTable(items) {
  const tbody = document.getElementById('reviseTableBody');
  if (!items.length) {
    tbody.innerHTML = '<tr><td colspan="16" style="text-align:center;color:var(--muted);padding:28px;">Belum ada kasus di Tabel Revise. Silakan lakukan diagnosis pada halaman Diagnosis.</td></tr>';
    return;
  }

  tbody.innerHTML = items.map((item, idx) => {
    const isRetained = item.status === 'Retained';
    const diagTag = item.Diagnosis === 'Yes'
      ? '<span class="tag tag-pos">Yes (Sakit Paru)</span>'
      : '<span class="tag tag-neg">No (Sehat)</span>';
    const statusTag = isRetained
      ? `<span class="tag tag-neg">Retained (${item.retained_patient_id}) &bull; Berhenti</span>`
      : '<span class="tag tag-neutral">Menunggu Revise</span>';

    return `
      <tr>
        <td>${idx + 1}</td>
        <td>${item.Gender}</td>
        <td>${item.Age}</td>
        <td>${item.Cough}</td>
        <td>${item.Fever}</td>
        <td>${item.Shortness_of_breath}</td>
        <td>${item.Chest_pain}</td>
        <td>${item.Fatigue}</td>
        <td>${item.Confusion}</td>
        <td>${item.Oxygen_saturation}</td>
        <td>${item.Crackles}</td>
        <td>${item.Sputum_color}</td>
        <td>${item.Temperature}</td>
        <td>${diagTag}</td>
        <td>${statusTag}</td>
        <td>
          <div class="action-row">
            <button class="btn btn-ghost btn-sm btn-with-icon-left" onclick="openEditModal('${item.id}')" ${isRetained ? 'disabled' : ''}>${ICONS.edit}<span>Edit</span></button>
            <button class="btn btn-primary btn-sm btn-with-icon-left" onclick="retainCase('${item.id}')" ${isRetained ? 'disabled' : ''}>${ICONS.save}<span>Simpan</span></button>
            <button class="btn btn-danger-text btn-sm btn-with-icon-left" onclick="deleteRevise('${item.id}')">${ICONS.trash}<span>Delete</span></button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

window.openEditModal = function (id) {
  const item = reviseCache.find(x => x.id === id);
  if (!item) return;
  document.getElementById('editId').value = item.id;
  for (const key of FEATURE_KEYS) {
    document.getElementById(`edit_${key}`).value = item[key];
  }
  document.getElementById('edit_Diagnosis').value = item.Diagnosis;
  document.getElementById('editModal').classList.remove('hidden');
};

function closeModal() {
  document.getElementById('editModal').classList.add('hidden');
}

document.getElementById('closeModalBtn').addEventListener('click', closeModal);
document.getElementById('cancelEditBtn').addEventListener('click', closeModal);

document.getElementById('editForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('editId').value;
  const payload = { Diagnosis: document.getElementById('edit_Diagnosis').value };
  for (const key of FEATURE_KEYS) {
    const el = document.getElementById(`edit_${key}`);
    payload[key] = el.type === 'number' ? parseFloat(el.value) : el.value;
  }

  await fetch(`/api/revise/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  closeModal();
  await fetchRevise();
});

window.deleteRevise = async function (id) {
  await fetch(`/api/revise/${id}`, { method: 'DELETE' });
  await Promise.all([fetchRevise(), refreshNavBadges()]);
};

window.retainCase = async function (id) {
  const res = await fetch(`/api/revise/${id}/retain`, { method: 'POST' });
  const data = await res.json();
  document.getElementById('retainMessage').textContent = data.message;
  document.getElementById('retainAlert').classList.remove('hidden');
  await Promise.all([fetchRevise(), refreshNavBadges()]);
};

fetchRevise();

