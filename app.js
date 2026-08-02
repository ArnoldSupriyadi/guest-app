/* =========================================================
   SISTEM PENERIMAAN TAMU — PWA
   Offline-tolerant + realtime multi-tablet via Supabase
   ========================================================= */
'use strict';

// ---------- KONFIGURASI ----------
const CFG = {
  url:      'https://mtpzxtqalqqghwokqkkf.supabase.co',
  anonKey:  'sb_publishable_d9Oml9vNnrzsgYKj-jD3Fg_2a4gQkoI',
  eventId:  'd3fcaddf-d769-42fb-ab5d-d5c0fa0930e3',
  username: 'roemah_umara'
};

const LS = {
  device: 'tamu.device',
  auth:   'tamu.auth',
  cache:  'tamu.cache.' + CFG.eventId,
  queue:  'tamu.queue.' + CFG.eventId
};

const sb = window.supabase.createClient(CFG.url, CFG.anonKey, {
  realtime: { params: { eventsPerSecond: 20 } }
});

// ---------- STATE ----------
const S = {
  event: null,
  guests: [],          // sumber kebenaran di layar
  queue: [],           // operasi yang belum tersimpan ke server
  filter: 'all',
  search: '',
  tab: 'daftar',
  device: localStorage.getItem(LS.device) || '',
  online: navigator.onLine,
  channel: null,
  dupIndex: new Map()  // nama ternormalisasi -> [ids berurutan]
};

// ---------- UTIL ----------
const $  = id => document.getElementById(id);
const el = (t, c) => { const n = document.createElement(t); if (c) n.className = c; return n; };

const esc = s => String(s ?? '').replace(/[&<>"']/g, m =>
  ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));

// normalisasi untuk pencarian: buang gelar/sapaan & tanda baca
const GELAR = /\b(bapak|bpk|ibu|bu|pak|mr|mrs|ms|drs|dr|ir|h|hj)\b\.?/gi;
function norm(s) {
  return String(s ?? '').toLowerCase()
    .replace(GELAR, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

function jam(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false });
}
function jamLengkap(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('id-ID', {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
  });
}

let toastT;
function toast(msg, kind) {
  const t = $('toast');
  t.textContent = msg;
  t.className = 'show' + (kind ? ' ' + kind : '');
  clearTimeout(toastT);
  toastT = setTimeout(() => { t.className = ''; }, 2400);
}

function buzz(ms) { if (navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) {} } }

// ---------- PERSISTENSI LOKAL ----------
function saveCache() {
  try { localStorage.setItem(LS.cache, JSON.stringify({ ev: S.event, g: S.guests, at: Date.now() })); }
  catch (e) { console.warn('cache gagal', e); }
}
function loadCache() {
  try {
    const raw = localStorage.getItem(LS.cache);
    if (!raw) return false;
    const d = JSON.parse(raw);
    if (!d || !Array.isArray(d.g) || !d.g.length) return false;
    S.event = d.ev; S.guests = d.g;
    return true;
  } catch (e) { return false; }
}
function saveQueue() { try { localStorage.setItem(LS.queue, JSON.stringify(S.queue)); } catch (e) {} }
function loadQueue() {
  try { S.queue = JSON.parse(localStorage.getItem(LS.queue) || '[]') || []; }
  catch (e) { S.queue = []; }
}

// ---------- INDIKATOR KONEKSI ----------
function setConn(mode) {
  const c = $('conn');
  if (!c) return;
  c.className = mode;
  c.title = { on: 'Tersambung — data tersinkron', off: 'Offline — perubahan disimpan di tablet', sync: 'Menyinkronkan…' }[mode] || '';
}
function renderPending() {
  const p = $('pending');
  if (!p) return;
  if (S.queue.length) {
    p.textContent = '⏳ ' + S.queue.length + ' perubahan menunggu sync';
    p.classList.remove('hide');
  } else {
    p.classList.add('hide');
  }
}

// =========================================================
//  ANTREAN OFFLINE
//  Setiap perubahan langsung tampil di layar (optimistic),
//  lalu dikirim ke server. Gagal -> masuk antrean, retry otomatis.
// =========================================================
function enqueue(op) {
  // gabungkan op update pada tamu yang sama agar antrean tidak menumpuk
  if (op.type === 'update') {
    const i = S.queue.findIndex(q => q.type === 'update' && q.id === op.id);
    if (i > -1) { S.queue[i].patch = { ...S.queue[i].patch, ...op.patch }; saveQueue(); renderPending(); return; }
  }
  S.queue.push(op);
  saveQueue();
  renderPending();
}

let flushing = false;
async function flushQueue() {
  if (flushing || !S.queue.length || !navigator.onLine) return;
  flushing = true;
  setConn('sync');

  while (S.queue.length) {
    const op = S.queue[0];
    try {
      if (op.type === 'update') {
        const { error } = await sb.from('tamu_guests').update(op.patch).eq('id', op.id);
        if (error) throw error;
      } else if (op.type === 'insert') {
        const { error } = await sb.from('tamu_guests').insert(op.row);
        if (error) throw error;
      } else if (op.type === 'delete') {
        const { error } = await sb.from('tamu_guests').delete().eq('id', op.id);
        if (error) throw error;
      }
      S.queue.shift();
      saveQueue();
      renderPending();
    } catch (e) {
      console.warn('flush gagal, coba lagi nanti', e);
      flushing = false;
      setConn(navigator.onLine ? 'off' : 'off');
      return;
    }
  }

  flushing = false;
  setConn('on');
  renderPending();
}

setInterval(flushQueue, 8000);
window.addEventListener('online',  () => { S.online = true;  setConn('sync'); flushQueue(); refresh(true); });
window.addEventListener('offline', () => { S.online = false; setConn('off'); });

// =========================================================
//  DATA
// =========================================================
async function fetchAll() {
  const [ev, gs] = await Promise.all([
    sb.from('tamu_events').select('*').eq('id', CFG.eventId).single(),
    sb.from('tamu_guests').select('*').eq('event_id', CFG.eventId)
      .order('is_walkin', { ascending: true })
      .order('no_urut', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: true })
  ]);
  if (ev.error) throw ev.error;
  if (gs.error) throw gs.error;
  return { event: ev.data, guests: gs.data || [] };
}

// gabungkan data server dengan perubahan lokal yang belum tersinkron
function mergeQueueOver(list) {
  if (!S.queue.length) return list;
  const byId = new Map(list.map(g => [g.id, g]));
  for (const op of S.queue) {
    if (op.type === 'update' && byId.has(op.id)) Object.assign(byId.get(op.id), op.patch);
    else if (op.type === 'insert' && !byId.has(op.row.id)) { byId.set(op.row.id, op.row); list.push(op.row); }
    else if (op.type === 'delete') { byId.delete(op.id); list = list.filter(g => g.id !== op.id); }
  }
  return list;
}

async function refresh(silent) {
  if (!navigator.onLine) { setConn('off'); if (!silent) toast('Offline — memakai data tersimpan'); return; }
  try {
    setConn('sync');
    await flushQueue();
    const d = await fetchAll();
    S.event = d.event;
    S.guests = mergeQueueOver(d.guests);
    buildDupIndex();
    saveCache();
    render();
    setConn(S.queue.length ? 'off' : 'on');
    if (!silent) toast('Data diperbarui', 'ok');
  } catch (e) {
    console.error(e);
    setConn('off');
    if (!silent) toast('Gagal memuat — memakai data tersimpan', 'err');
  }
}

function buildDupIndex() {
  const m = new Map();
  for (const g of S.guests) {
    if (g.is_walkin) continue;
    const k = norm(g.nama);
    if (!k) continue;
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(g.id);
  }
  S.dupIndex = m;
}

function upsertLocal(row) {
  const i = S.guests.findIndex(g => g.id === row.id);
  if (i > -1) S.guests[i] = { ...S.guests[i], ...row };
  else S.guests.push(row);
}

// ---------- REALTIME ----------
function subscribe() {
  if (S.channel) { try { sb.removeChannel(S.channel); } catch (e) {} }
  S.channel = sb.channel('tamu-' + CFG.eventId)
    .on('postgres_changes',
      { event: '*', schema: 'public', table: 'tamu_guests', filter: 'event_id=eq.' + CFG.eventId },
      payload => {
        if (payload.eventType === 'DELETE') {
          S.guests = S.guests.filter(g => g.id !== payload.old.id);
        } else {
          const row = payload.new;
          // jangan timpa perubahan lokal yang belum tersinkron
          const pending = S.queue.find(q => q.type === 'update' && q.id === row.id);
          upsertLocal(pending ? { ...row, ...pending.patch } : row);
        }
        buildDupIndex(); saveCache(); render();
      })
    .subscribe(st => {
      if (st === 'SUBSCRIBED') setConn(S.queue.length ? 'off' : 'on');
      else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') setConn('off');
    });
}

// =========================================================
//  AKSI
// =========================================================
function toggleHadir(id) {
  const g = S.guests.find(x => x.id === id);
  if (!g) return;
  const jadiHadir = !g.hadir;
  const now = new Date().toISOString();

  g.hadir = jadiHadir;
  g.checked_in_at = jadiHadir ? now : null;
  g.checked_in_by = jadiHadir ? (S.device || null) : null;

  enqueue({ type: 'update', id, patch: {
    hadir: jadiHadir,
    checked_in_at: jadiHadir ? now : null,
    checked_in_by: jadiHadir ? (S.device || null) : null
  }});

  saveCache(); render(jadiHadir ? id : null);
  buzz(jadiHadir ? 35 : 18);
  toast(jadiHadir ? '✓ ' + g.nama + ' hadir' : '↺ ' + g.nama + ' dibatalkan', jadiHadir ? 'ok' : '');
  flushQueue();
}

function simpanCatatan(id, teks) {
  const g = S.guests.find(x => x.id === id);
  if (!g) return;
  const v = (teks || '').trim() || null;
  g.catatan = v;
  enqueue({ type: 'update', id, patch: { catatan: v } });
  saveCache(); render();
  toast(v ? 'Catatan disimpan' : 'Catatan dihapus', 'ok');
  flushQueue();
}

function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
}

function tambahWalkin(nama, company, hp, catatan, langsungHadir) {
  const now = new Date().toISOString();
  const row = {
    id: uuid(), event_id: CFG.eventId, no_urut: null,
    nama: nama.trim(),
    company: (company || '').trim() || null,
    handphone: (hp || '').trim() || null,
    catatan: (catatan || '').trim() || null,
    is_walkin: true,
    hadir: !!langsungHadir,
    checked_in_at: langsungHadir ? now : null,
    checked_in_by: langsungHadir ? (S.device || null) : null,
    created_at: now, updated_at: now
  };
  S.guests.push(row);
  enqueue({ type: 'insert', row });
  buildDupIndex(); saveCache(); render(row.id);
  buzz(35);
  toast('✓ ' + row.nama + ' ditambahkan', 'ok');
  flushQueue();
}

function hapusWalkin(id) {
  S.guests = S.guests.filter(g => g.id !== id);
  enqueue({ type: 'delete', id });
  saveCache(); render();
  toast('Tamu walk-in dihapus');
  flushQueue();
}

// =========================================================
//  RENDER
// =========================================================
function filtered() {
  const q = norm(S.search);
  const digits = S.search.replace(/\D/g, '');
  return S.guests.filter(g => {
    if (S.filter === 'hadir'   && !g.hadir) return false;
    if (S.filter === 'belum'   &&  g.hadir) return false;
    if (S.filter === 'walkin'  && !g.is_walkin) return false;
    if (S.filter === 'catatan' && !g.catatan) return false;
    if (!q) return true;
    if (norm(g.nama).includes(q)) return true;
    if (g.company && norm(g.company).includes(q)) return true;
    if (g.catatan && norm(g.catatan).includes(q)) return true;
    if (String(g.no_urut ?? '') === S.search.trim()) return true;
    if (digits.length >= 3 && g.handphone && g.handphone.replace(/\D/g, '').includes(digits)) return true;
    return false;
  });
}

function counts() {
  const c = { all: S.guests.length, hadir: 0, belum: 0, walkin: 0, note: 0 };
  for (const g of S.guests) {
    if (g.hadir) c.hadir++; else c.belum++;
    if (g.is_walkin) c.walkin++;
    if (g.catatan) c.note++;
  }
  return c;
}

function cardEl(g, flashId) {
  const c = el('div', 'card' + (g.hadir ? ' hadir' : '') + (g.is_walkin ? ' walkin' : '') + (g.id === flashId ? ' flash' : ''));

  const main = el('div', 'c-main');

  const nm = el('div', 'c-name');
  nm.textContent = g.nama;
  main.appendChild(nm);

  const meta = el('div', 'c-meta');
  if (g.no_urut != null) { const t = el('span', 'tag no'); t.textContent = '#' + g.no_urut; meta.appendChild(t); }
  if (g.is_walkin)       { const t = el('span', 'tag wi'); t.textContent = 'WALK-IN'; meta.appendChild(t); }
  if (g.company)         { const s = el('span'); s.textContent = g.company; meta.appendChild(s); }
  if (g.handphone)       { const s = el('span'); s.textContent = '📞 ' + g.handphone; meta.appendChild(s); }

  // penanda nama kembar — bantu petugas membedakan baris identik
  const ids = S.dupIndex.get(norm(g.nama));
  if (ids && ids.length > 1) {
    const t = el('span', 'tag dup');
    t.textContent = 'KEMBAR ' + (ids.indexOf(g.id) + 1) + '/' + ids.length;
    meta.appendChild(t);
  }
  if (meta.childNodes.length) main.appendChild(meta);

  if (g.hadir && g.checked_in_at) {
    const t = el('div', 'c-time');
    t.textContent = '✓ ' + jam(g.checked_in_at) + (g.checked_in_by ? ' · ' + g.checked_in_by : '');
    main.appendChild(t);
  }
  if (g.catatan) {
    const n = el('div', 'c-note');
    n.textContent = '📝 ' + g.catatan;
    main.appendChild(n);
  }

  const act = el('div', 'c-act');
  const tick = el('button', 'tick');
  tick.textContent = g.hadir ? '✓' : '○';
  tick.title = g.hadir ? 'Batalkan kehadiran' : 'Tandai hadir';
  tick.onclick = e => { e.stopPropagation(); toggleHadir(g.id); };
  act.appendChild(tick);

  const note = el('button', 'mini');
  note.textContent = g.catatan ? '📝' : '✎';
  note.title = 'Catatan';
  note.onclick = e => { e.stopPropagation(); modalCatatan(g); };
  act.appendChild(note);

  c.appendChild(main);
  c.appendChild(act);
  c.onclick = () => toggleHadir(g.id);
  return c;
}

function render(flashId) {
  if (!S.event) return;

  $('evName').textContent = S.event.nama;
  const d = new Date(S.event.tanggal + 'T00:00:00');
  $('evSub').textContent =
    d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    + (S.device ? ' · ' + S.device : '');

  const c = counts();
  $('sHadir').textContent = c.hadir;
  $('sBelum').textContent = c.belum;
  $('sTotal').textContent = c.all;
  $('cAll').textContent = c.all;
  $('cBelum').textContent = c.belum;
  $('cHadir').textContent = c.hadir;
  $('cWalkin').textContent = c.walkin;
  $('cNote').textContent = c.note;

  if (S.tab === 'daftar') renderDaftar(flashId);
  else renderRekap();

  renderPending();
}

function renderDaftar(flashId) {
  const list = $('list');
  const rows = filtered();
  list.innerHTML = '';

  if (!rows.length) {
    const e = el('div', 'empty');
    e.style.gridColumn = '1/-1';
    if (S.search) {
      e.innerHTML = '<div class="e-ico">🔍</div><p>Tidak ada tamu cocok dengan<br><b>"' + esc(S.search) + '"</b><br><br>' +
                    'Tamu tidak terdaftar? Tekan <b>＋ Tamu Baru</b> di kanan bawah.</p>';
    } else {
      e.innerHTML = '<div class="e-ico">📭</div><p>Tidak ada tamu pada filter ini.</p>';
    }
    list.appendChild(e);
    return;
  }

  const frag = document.createDocumentFragment();
  for (const g of rows) frag.appendChild(cardEl(g, flashId));
  list.appendChild(frag);
}

function renderRekap() {
  const c = counts();
  const pct = c.all ? Math.round(c.hadir / c.all * 100) : 0;
  const hadir = S.guests.filter(g => g.hadir)
    .sort((a, b) => new Date(b.checked_in_at || 0) - new Date(a.checked_in_at || 0));
  const walkin = S.guests.filter(g => g.is_walkin);

  const r = $('rekap');
  r.innerHTML =
    '<div class="big-stats">' +
      '<div class="bs g"><b>' + c.hadir + '</b><span>SUDAH HADIR</span></div>' +
      '<div class="bs w"><b>' + c.belum + '</b><span>BELUM HADIR</span></div>' +
      '<div class="bs i"><b>' + c.walkin + '</b><span>WALK-IN</span></div>' +
      '<div class="bs"><b>' + pct + '%</b><span>KEHADIRAN</span></div>' +
    '</div>' +
    '<div class="bar"><div style="width:' + pct + '%"></div></div>' +

    '<div class="sec-title">EXPORT DATA</div>' +
    '<div class="exports">' +
      '<button class="exp" data-x="all"><span class="ei">📄</span><span><b>Semua Tamu (CSV)</b>' +
        '<span>Seluruh ' + c.all + " baris + status, jam, catatan</span></span></button>" +
      '<button class="exp" data-x="hadir"><span class="ei">✅</span><span><b>Hanya yang Hadir (CSV)</b>' +
        '<span>' + c.hadir + ' tamu beserta jam check-in</span></span></button>' +
      '<button class="exp" data-x="belum"><span class="ei">⚠️</span><span><b>Belum Hadir (CSV)</b>' +
        '<span>' + c.belum + ' tamu yang belum tercatat</span></span></button>' +
      '<button class="exp" data-x="json"><span class="ei">💾</span><span><b>Backup Lengkap (JSON)</b>' +
        '<span>Cadangan mentah seluruh data</span></span></button>' +
    '</div>' +

    '<div class="sec-title">RIWAYAT CHECK-IN (TERBARU DI ATAS)</div>' +
    '<div class="tbl-wrap">' +
      (hadir.length
        ? '<table><thead><tr><th>JAM</th><th>NAMA</th><th>PERUSAHAAN</th><th>MEJA</th><th>CATATAN</th></tr></thead><tbody>' +
          hadir.map(g =>
            '<tr><td class="t">' + jam(g.checked_in_at) + '</td>' +
            '<td>' + esc(g.nama) + (g.is_walkin ? ' <span class="tag wi">WI</span>' : '') + '</td>' +
            '<td>' + esc(g.company || '—') + '</td>' +
            '<td>' + esc(g.checked_in_by || '—') + '</td>' +
            '<td>' + esc(g.catatan || '') + '</td></tr>').join('') +
          '</tbody></table>'
        : '<div class="empty"><p>Belum ada tamu yang check-in.</p></div>') +
    '</div>' +

    (walkin.length
      ? '<div class="sec-title">TAMU WALK-IN (' + walkin.length + ')</div>' +
        '<div class="tbl-wrap"><table><thead><tr><th>NAMA</th><th>PERUSAHAAN</th><th>HP</th><th>STATUS</th><th></th></tr></thead><tbody>' +
        walkin.map(g =>
          '<tr><td>' + esc(g.nama) + '</td><td>' + esc(g.company || '—') + '</td><td>' + esc(g.handphone || '—') + '</td>' +
          '<td class="' + (g.hadir ? 't' : '') + '">' + (g.hadir ? 'Hadir ' + jam(g.checked_in_at) : 'Belum') + '</td>' +
          '<td><button class="mini" style="width:40px" data-del="' + g.id + '" title="Hapus">🗑</button></td></tr>').join('') +
        '</tbody></table></div>'
      : '');

  r.querySelectorAll('[data-x]').forEach(b => b.onclick = () => doExport(b.dataset.x));
  r.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    const g = S.guests.find(x => x.id === b.dataset.del);
    if (g) modalKonfirmasi('Hapus tamu walk-in?', g.nama + ' akan dihapus permanen dari daftar.',
      'Hapus', () => hapusWalkin(g.id));
  });
}

// =========================================================
//  EXPORT
// =========================================================
function csvCell(v) {
  const s = String(v ?? '');
  return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function doExport(kind) {
  const tgl = S.event.tanggal;
  const namaFile = 'Tamu_' + S.event.nama.replace(/\s+/g, '_') + '_' + tgl;

  if (kind === 'json') {
    download(namaFile + '_backup.json',
      JSON.stringify({ event: S.event, guests: S.guests, diexport: new Date().toISOString() }, null, 2),
      'application/json');
    toast('Backup JSON diunduh', 'ok');
    return;
  }

  let rows = S.guests;
  if (kind === 'hadir') rows = rows.filter(g => g.hadir);
  if (kind === 'belum') rows = rows.filter(g => !g.hadir);

  const head = ['No', 'Nama', 'Perusahaan', 'Handphone', 'Status', 'Jam Check-in', 'Meja/Petugas', 'Tipe', 'Catatan'];
  const body = rows.map(g => [
    g.no_urut ?? '', g.nama, g.company || '', g.handphone || '',
    g.hadir ? 'HADIR' : 'BELUM HADIR',
    g.checked_in_at ? jamLengkap(g.checked_in_at) : '',
    g.checked_in_by || '',
    g.is_walkin ? 'Walk-in' : 'Undangan',
    g.catatan || ''
  ]);

  // sep=; + BOM supaya rapi dibuka di Excel Indonesia
  const csv = 'sep=;\n' + [head, ...body].map(r => r.map(csvCell).join(';')).join('\n');
  download(namaFile + '_' + kind + '.csv', '﻿' + csv, 'text/csv;charset=utf-8');
  toast(rows.length + ' baris diexport', 'ok');
}

function download(name, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

// =========================================================
//  MODAL
// =========================================================
function closeModal() { const m = document.querySelector('.modal'); if (m) m.remove(); }

function baseModal(inner) {
  closeModal();
  const m = el('div', 'modal');
  const b = el('div', 'modal-box');
  b.innerHTML = inner;
  m.appendChild(b);
  m.onclick = e => { if (e.target === m) closeModal(); };
  document.body.appendChild(m);
  return b;
}

function modalCatatan(g) {
  const b = baseModal(
    '<h2>Catatan Tamu</h2>' +
    '<p class="msub"><b>' + esc(g.nama) + '</b>' + (g.company ? ' · ' + esc(g.company) : '') + '</p>' +
    '<div class="f"><label>CATATAN</label><textarea id="mNote" placeholder="cth. titip kado, duduk meja VIP, datang bersama 2 orang…"></textarea></div>' +
    '<div class="mbtns"><button class="b-ghost" id="mCancel">Batal</button><button class="b-gold" id="mSave">Simpan</button></div>'
  );
  const ta = b.querySelector('#mNote');
  ta.value = g.catatan || '';
  setTimeout(() => ta.focus(), 60);
  b.querySelector('#mCancel').onclick = closeModal;
  b.querySelector('#mSave').onclick = () => { simpanCatatan(g.id, ta.value); closeModal(); };
}

function modalWalkin() {
  const b = baseModal(
    '<h2>Tamu Baru (Walk-in)</h2>' +
    '<p class="msub">Untuk tamu yang <b>tidak ada</b> di daftar undangan. Data ini ikut terekam di rekap &amp; export.</p>' +
    '<div class="f"><label>NAMA TAMU *</label><input id="wNama" type="text" placeholder="Nama lengkap" autocomplete="off"></div>' +
    '<div class="f"><label>PERUSAHAAN / INSTANSI</label><input id="wComp" type="text" placeholder="Opsional" autocomplete="off"></div>' +
    '<div class="f"><label>NO. HANDPHONE</label><input id="wHp" type="tel" placeholder="Opsional" autocomplete="off"></div>' +
    '<div class="f"><label>CATATAN</label><textarea id="wNote" placeholder="Opsional" style="min-height:64px"></textarea></div>' +
    '<div class="mbtns"><button class="b-ghost" id="mCancel">Batal</button>' +
    '<button class="b-green" id="mSave">Simpan &amp; Tandai Hadir</button></div>'
  );
  const nm = b.querySelector('#wNama');
  setTimeout(() => nm.focus(), 60);
  b.querySelector('#mCancel').onclick = closeModal;

  const submit = () => {
    const v = nm.value.trim();
    if (!v) { nm.style.borderColor = 'var(--err)'; nm.focus(); return; }
    tambahWalkin(v, b.querySelector('#wComp').value, b.querySelector('#wHp').value, b.querySelector('#wNote').value, true);
    closeModal();
  };
  b.querySelector('#mSave').onclick = submit;
  nm.onkeydown = e => { if (e.key === 'Enter') submit(); };
}

function modalKonfirmasi(judul, pesan, labelOk, onOk) {
  const b = baseModal(
    '<h2>' + esc(judul) + '</h2><p class="msub">' + esc(pesan) + '</p>' +
    '<div class="mbtns"><button class="b-ghost" id="mCancel">Batal</button>' +
    '<button class="b-red" id="mOk">' + esc(labelOk) + '</button></div>'
  );
  b.querySelector('#mCancel').onclick = closeModal;
  b.querySelector('#mOk').onclick = () => { closeModal(); onOk(); };
}

// =========================================================
//  EVENT BINDING
// =========================================================
function bindUI() {
  document.querySelectorAll('nav button').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('nav button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      S.tab = btn.dataset.tab;
      $('tab-daftar').classList.toggle('hide', S.tab !== 'daftar');
      $('tab-daftar').style.display = S.tab === 'daftar' ? 'flex' : 'none';
      $('tab-rekap').classList.toggle('hide', S.tab !== 'rekap');
      $('fab').style.display = S.tab === 'daftar' ? 'flex' : 'none';
      render();
    };
  });

  document.querySelectorAll('.chip').forEach(ch => {
    ch.onclick = () => {
      document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
      ch.classList.add('active');
      S.filter = ch.dataset.f;
      render();
    };
  });

  const s = $('search');
  s.oninput = () => {
    S.search = s.value;
    $('clearSearch').classList.toggle('hide', !s.value);
    render();
  };
  $('clearSearch').onclick = () => { s.value = ''; S.search = ''; $('clearSearch').classList.add('hide'); s.focus(); render(); };

  $('fab').onclick = modalWalkin;
  $('btnRefresh').onclick = () => refresh(false);

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeModal();
    // ketik langsung = fokus ke pencarian (untuk tablet dgn keyboard fisik / scanner)
    if (S.tab === 'daftar' && !e.ctrlKey && !e.metaKey && !e.altKey &&
        e.key.length === 1 && document.activeElement.tagName !== 'INPUT' &&
        document.activeElement.tagName !== 'TEXTAREA' && !document.querySelector('.modal')) {
      s.focus();
    }
  });

  // cegah layar tidur selama acara
  if ('wakeLock' in navigator) {
    const lock = async () => { try { await navigator.wakeLock.request('screen'); } catch (e) {} };
    lock();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') lock(); });
  }
}

// =========================================================
//  GATE / BOOT
// =========================================================
async function boot() {
  loadQueue();
  const punyaCache = loadCache();

  // coba ambil data event untuk verifikasi PIN
  let ev = null;
  try {
    const r = await sb.from('tamu_events').select('*').eq('id', CFG.eventId).single();
    if (!r.error) ev = r.data;
  } catch (e) { /* offline */ }

  if (!ev && S.event) ev = S.event;   // fallback cache saat offline

  if (!ev) {
    $('gateSub').textContent = 'Tidak dapat memuat data acara. Periksa koneksi internet lalu muat ulang halaman.';
    return;
  }

  S.event = ev;
  $('gateSub').textContent = ev.nama + ' · ' +
    new Date(ev.tanggal + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  $('gateForm').classList.remove('hide');
  $('deviceInput').value = S.device;

  const sudahAuth = localStorage.getItem(LS.auth) === ev.pin;
  if (sudahAuth && S.device) return masuk(true);

  const submit = () => {
    const dev = $('deviceInput').value.trim();
    const pin = $('pinInput').value.trim();
    if (!dev) { $('gateErr').textContent = 'Isi username terlebih dahulu.'; return; }
    if (dev.toLowerCase() !== CFG.username.toLowerCase()) {
      $('gateErr').textContent = 'Username salah.';
      return;
    }
    if (pin !== ev.pin) {
      $('gateErr').textContent = 'PIN salah.';
      $('pinInput').value = ''; buzz(120);
      return;
    }
    S.device = CFG.username;
    localStorage.setItem(LS.device, CFG.username);
    localStorage.setItem(LS.auth, pin);
    masuk(false);
  };
  $('gateBtn').onclick = submit;
  $('pinInput').onkeydown = e => { if (e.key === 'Enter') submit(); };
  setTimeout(() => $('deviceInput').focus(), 100);
}

async function masuk(pakaiCache) {
  $('gate').remove();
  $('app').classList.remove('hide');
  bindUI();

  if (pakaiCache && S.guests.length) { buildDupIndex(); render(); }

  await refresh(true);
  subscribe();
  flushQueue();
  setTimeout(() => $('search').focus(), 250);
}

// service worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(e => console.warn('SW gagal', e));
  });
}

boot();
