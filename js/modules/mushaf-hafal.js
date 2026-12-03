/** Tombol hafalan di setiap halaman mushaf. */
(function () {
  const $ = (id) => document.getElementById(id);
  const active = () => Number(window.AlKalam?.state?.activePage || window.AlKalam?.state?.currentPage || 1);

  function closeMenu() { const m = $('mhMenu'); if (m) m.hidden = true; }

  async function hafalPage() {
    closeMenu();
    window.AlKalamHifz?.startPagePlan?.(active());
  }

  async function repeatPage() {
    closeMenu();
    window.AlKalamMode?.set('hafal');
    await window.AlKalamRepeat?.startPage?.(active(), 10);
  }

  async function openModal(html) {
    const ov = document.createElement('div');
    ov.className = 'confirm-back';
    ov.innerHTML = `<div class="confirm-card mh-modal">${html}</div>`;
    document.body.appendChild(ov);
    ov.addEventListener('click', (e) => { if (e.target === ov) ov.remove(); });
    return ov;
  }

  async function pickRange() {
    closeMenu();
    const chapters = await window.AlKalam.DataManager.load('chapters').catch(() => []);
    const opts = (chapters || []).map((c) => `<option value="${c.id}">${c.id}. ${c.name_simple || ''}</option>`).join('');
    const ov = await openModal(`<strong>Pilih surat &amp; ayat</strong>
      <div class="mh-form">
        <select id="mhSurah">${opts}</select>
        <input id="mhFrom" type="number" min="1" value="1" aria-label="Dari ayat">
        <input id="mhTo" type="number" min="1" value="5" aria-label="Sampai ayat">
      </div>
      <div class="confirm-actions">
        <button class="btn btn-sm" data-cancel>Batal</button>
        <button class="btn btn-sm btn-primary" data-go>Hafal 20×</button>
      </div>`);
    ov.querySelector('[data-cancel]').addEventListener('click', () => ov.remove());
    ov.querySelector('[data-go]').addEventListener('click', async () => {
      const surah = Number($('mhSurah').value) || 1;
      const from = Number($('mhFrom').value) || 1;
      const to = Number($('mhTo').value) || from;
      ov.remove();
      await window.AlKalamHifz?.startRangePlan?.(surah, from, to);
    });
  }

  async function pickJuz() {
    closeMenu();
    const grid = Array.from({ length: 30 }, (_, i) => `<button class="btn btn-sm" data-juz="${i + 1}">Juz ${i + 1}</button>`).join('');
    const ov = await openModal(`<strong>Pilih juz</strong><div class="mh-juz-grid">${grid}</div>`);
    ov.querySelectorAll('[data-juz]').forEach((b) => b.addEventListener('click', async () => {
      const juz = Number(b.dataset.juz);
      ov.remove();
      const pm = await window.AlKalam.DataManager.load('pageMap');
      const info = pm.find((x) => (x.verses || []).some((v) => Number(v.juz) === juz));
      if (info) await window.AlKalamHifz?.startPagePlan?.(info.page);
    }));
  }

  function bind() {
    const root = $('mushafHafal');
    if (!root) return;
    $('mhMain')?.addEventListener('click', hafalPage);
    $('mhToggle')?.addEventListener('click', (e) => { e.stopPropagation(); const m = $('mhMenu'); if (m) m.hidden = !m.hidden; });
    root.querySelector('[data-mh-20]')?.addEventListener('click', hafalPage);
    root.querySelectorAll('[data-mh-setoran]').forEach((b) => b.addEventListener('click', async () => {
      closeMenu();
      window.AlKalamMode?.set('setoran');
      await window.AlKalamSetoran?.startPage?.(active());
    }));
    root.querySelector('[data-mh-repeat]')?.addEventListener('click', repeatPage);
    root.querySelectorAll('[data-mh-range]').forEach((b) => b.addEventListener('click', pickRange));
    root.querySelectorAll('[data-mh-juz]').forEach((b) => b.addEventListener('click', pickJuz));
    document.addEventListener('click', (e) => { if (!root.contains(e.target)) closeMenu(); });
    setInterval(() => {
      const view = window.AlKalam?.state?.currentView;
      root.hidden = view !== 'mushaf';
      const bp = document.getElementById('mhMain');
      if (bp) bp.textContent = `Hafal hal. ${Number(window.AlKalam?.state?.activePage || 1)}`;
    }, 700);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();
