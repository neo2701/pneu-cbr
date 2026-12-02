/* Shared navbar, currentColor SVG icons, and live badge loader */
const FEATURE_KEYS = [
  'Gender', 'Age', 'Cough', 'Fever', 'Shortness_of_breath', 'Chest_pain',
  'Fatigue', 'Confusion', 'Oxygen_saturation', 'Crackles', 'Sputum_color', 'Temperature'
];

const ICONS = {
  pulse: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>',
  home: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>',
  diag: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 15h6"/><path d="M12 12v6"/></svg>',
  revise: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  cases: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/></svg>',
  edit: '<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>',
  save: '<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
  trash: '<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>'
};

function renderNavbar(activeRoute) {
  const nav = document.getElementById('navbar');
  if (!nav) return;

  const links = [
    { href: '/', label: 'Overview', key: 'overview', icon: ICONS.home },
    { href: '/diagnosis', label: 'Diagnosis', key: 'diagnosis', icon: ICONS.diag },
    { href: '/revise', label: 'Revise', key: 'revise', icon: ICONS.revise, badgeId: 'navReviseBadge' },
    { href: '/cases', label: 'Basis Kasus', key: 'cases', icon: ICONS.cases, badgeId: 'navCasesBadge' },
  ];

  nav.innerHTML = `
    <div class="wrap nav-inner">
      <a href="/" class="brand">
        <span class="brand-mark">${ICONS.pulse}</span>
        <span>CBR Pneumonia</span>
      </a>
      <nav class="nav-links">
        ${links.map(l => `
          <a href="${l.href}" class="nav-link ${l.key === activeRoute ? 'active' : ''}">
            ${l.icon}
            <span>${l.label}</span>
            ${l.badgeId ? `<span class="nav-badge num" id="${l.badgeId}">-</span>` : ''}
          </a>
        `).join('')}
      </nav>
    </div>
  `;
}

async function refreshNavBadges() {
  try {
    const [metaRes, revRes] = await Promise.all([fetch('/api/meta'), fetch('/api/revise')]);
    const meta = await metaRes.json();
    const rev = await revRes.json();

    const casesBadge = document.getElementById('navCasesBadge');
    const reviseBadge = document.getElementById('navReviseBadge');
    if (casesBadge) casesBadge.textContent = meta.total_cases;
    if (reviseBadge) {
      const pending = rev.items.filter(x => x.status !== 'Retained').length;
      reviseBadge.textContent = pending;
    }
    return meta;
  } catch (err) {
    console.error('Failed to refresh nav badges', err);
    return null;
  }
}
