/* Trail Finder — liste + carte des trails pour une date donnée */
(() => {
  'use strict';

  const DATA_URL = 'data/trails.json';
  // Couleurs des parcours : du plus court (vert) au plus long (rouge foncé)
  const COLORS = ['#1b9e77', '#3a7bd5', '#e6a700', '#e8590c', '#c2185b', '#6a1b9a'];
  const FLAGS = { France: '🇫🇷', Espagne: '🇪🇸', Italie: '🇮🇹', Suisse: '🇨🇭', Belgique: '🇧🇪', Allemagne: '🇩🇪', Autriche: '🇦🇹', Portugal: '🇵🇹', Andorre: '🇦🇩', Luxembourg: '🇱🇺', 'Royaume-Uni': '🇬🇧', Norvège: '🇳🇴', Slovénie: '🇸🇮', Grèce: '🇬🇷' };

  const $ = (s) => document.querySelector(s);
  const el = {
    date: $('#date'), window: $('#window'), country: $('#country'), distance: $('#distance'),
    search: $('#search'), gpxImport: $('#gpxImport'), moreBtn: $('#moreBtn'), more: $('#moreFilters'),
    list: $('#list'), empty: $('#empty'), widenBtn: $('#widenBtn'), resultTitle: $('#resultTitle'),
    resultCount: $('#resultCount'), layout: $('#layout'), detail: $('#detail'), legend: $('#legend'),
    demoBanner: $('#demoBanner'),
  };

  const state = { events: [], filtered: [], selectedId: null, hidden: new Set(), importedLayers: [] };

  /* ---------- Dates ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return toISO(d); };
  const daysBetween = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 864e5);
  const fmtLong = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const fmtShort = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });

  function formatRange(ev) {
    if (ev.startDate === ev.endDate) return fmtShort.format(parseISO(ev.startDate));
    return `${fmtShort.format(parseISO(ev.startDate))} → ${fmtShort.format(parseISO(ev.endDate))}`;
  }

  function relative(ev, ref) {
    if (ev.startDate <= ref && ev.endDate >= ref) return 'ce jour';
    const d = ev.startDate > ref ? daysBetween(ref, ev.startDate) : -daysBetween(ev.endDate, ref);
    return d > 0 ? `J+${d}` : `J${d}`;
  }

  function statusBadge(ev) {
    if (!ev.status || ev.status === 'confirmé') return '';
    return `<span class="status status-${ev.status === 'annoncé' ? 'pending' : 'off'}">${esc(ev.status)}</span>`;
  }
  const fmtDay = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- Carte ---------- */
  const map = L.map('map', { zoomControl: true, attributionControl: true }).setView([46.2, 4.5], 5);
  const osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '&copy; contributeurs OpenStreetMap',
  });
  const topo = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
    maxZoom: 17, attribution: '&copy; OpenStreetMap, SRTM | style &copy; OpenTopoMap (CC-BY-SA)',
  });
  topo.addTo(map);
  L.control.layers({ 'Relief (OpenTopoMap)': topo, 'Plan (OpenStreetMap)': osm }, null, { position: 'topright' }).addTo(map);

  window.__map = map; // pratique pour le débogage dans la console
  const markersLayer = L.layerGroup().addTo(map);
  const tracesLayer = L.featureGroup().addTo(map);
  const importLayer = L.featureGroup().addTo(map);
  const markers = new Map();

  function markerIcon(ev, selected) {
    return L.divIcon({
      className: '',
      html: `<div class="pin${selected ? ' selected' : ''}"><span>${ev.races.length}</span></div>`,
      iconSize: [30, 38], iconAnchor: [15, 36], popupAnchor: [0, -32],
    });
  }

  /* ---------- Filtres ---------- */
  function readFilters() {
    const [dmin, dmax] = el.distance.value ? el.distance.value.split('-').map(Number) : [0, Infinity];
    return {
      date: el.date.value, win: Number(el.window.value), country: el.country.value,
      dmin, dmax, q: el.search.value.trim().toLowerCase(),
    };
  }

  function raceMatches(r, f) { return r.distanceKm >= f.dmin && r.distanceKm < f.dmax; }

  function applyFilters() {
    const f = readFilters();
    if (!f.date) return;
    const from = addDays(f.date, -f.win), to = addDays(f.date, f.win);
    state.filtered = state.events.filter((ev) => {
      if (ev.endDate < from || ev.startDate > to) return false;
      if (f.country && ev.country !== f.country) return false;
      if (!ev.races.some((r) => raceMatches(r, f))) return false;
      if (f.q && !`${ev.name} ${ev.city} ${ev.department || ''} ${ev.region} ${ev.country}`.toLowerCase().includes(f.q)) return false;
      return true;
    }).sort((a, b) => Math.abs(daysBetween(f.date, a.startDate)) - Math.abs(daysBetween(f.date, b.startDate)) || a.startDate.localeCompare(b.startDate) || a.name.localeCompare(b.name));

    el.resultTitle.textContent = f.win === 0 ? fmtLong.format(parseISO(f.date)) : `Autour du ${fmtLong.format(parseISO(f.date))}`;
    const nRaces = state.filtered.reduce((s, ev) => s + ev.races.filter((r) => raceMatches(r, f)).length, 0);
    el.resultCount.textContent = state.filtered.length
      ? `${state.filtered.length} événement${state.filtered.length > 1 ? 's' : ''} · ${nRaces} parcours${f.win ? ` · du ${fmtShort.format(parseISO(from))} au ${fmtShort.format(parseISO(to))}` : ''}`
      : '';

    renderList(f);
    renderMarkers();
    if (state.selectedId && !state.filtered.some((e) => e.id === state.selectedId)) closeDetail();
    syncUrl();
  }

  /* ---------- Liste ---------- */
  function raceChips(ev, f) {
    return ev.races.map((r, i) => {
      const dim = f && !raceMatches(r, f) ? ' dim' : '';
      return `<span class="chip${dim}" style="--c:${COLORS[i % COLORS.length]}">${esc(r.name)}${r.elevationGain ? ` <small>D+${r.elevationGain}</small>` : ''}</span>`;
    }).join('');
  }

  function renderList(f) {
    el.empty.hidden = state.filtered.length > 0;
    el.widenBtn.hidden = f.win >= 30;
    el.list.innerHTML = state.filtered.map((ev) => `
      <li>
        <button type="button" class="event-card${ev.id === state.selectedId ? ' selected' : ''}" data-id="${esc(ev.id)}">
          <div class="event-top">
            <span class="event-date">${esc(formatRange(ev))}</span>
            <span>${statusBadge(ev)}<span class="rel">${esc(relative(ev, f.date))}</span></span>
          </div>
          <h2>${esc(ev.name)}</h2>
          <p class="muted">${FLAGS[ev.country] || '🏳️'} ${esc(ev.city)} · ${ev.department ? `${esc(ev.department)}, ` : ''}${esc(ev.region)}, ${esc(ev.country)}</p>
          <div class="chips">${raceChips(ev, f)}</div>
        </button>
      </li>`).join('');
  }

  function renderMarkers() {
    markersLayer.clearLayers();
    markers.clear();
    for (const ev of state.filtered) {
      const m = L.marker([ev.lat, ev.lng], { icon: markerIcon(ev, ev.id === state.selectedId), title: ev.name, riseOnHover: true })
        .on('click', () => selectEvent(ev.id, { fromMap: true }));
      m.bindTooltip(`<strong>${esc(ev.name)}</strong><br>${esc(formatRange(ev))} · ${ev.races.map((r) => esc(r.name)).join(' / ')}`, { direction: 'top', offset: [0, -30] });
      m.addTo(markersLayer);
      markers.set(ev.id, m);
    }
    if (!state.selectedId && state.filtered.length) {
      const b = L.latLngBounds(state.filtered.map((e) => [e.lat, e.lng]));
      map.stop();
      map.fitBounds(b.pad(0.25), { maxZoom: 9, animate: false });
    }
  }

  /* ---------- Sélection d'un événement : tracés ---------- */
  async function selectEvent(id, { fromMap = false } = {}) {
    const ev = state.events.find((e) => e.id === id);
    if (!ev) return;
    state.selectedId = id;
    state.hidden.clear();
    document.querySelectorAll('.event-card').forEach((c) => c.classList.toggle('selected', c.dataset.id === id));
    markers.forEach((m, mid) => {
      const e = state.events.find((x) => x.id === mid);
      m.setIcon(markerIcon(e, mid === id));
    });
    if (!fromMap) setView('map');
    renderDetail(ev, null);
    tracesLayer.clearLayers();
    el.legend.hidden = true;

    const results = await Promise.all(ev.races.map((r) => (r.gpx ? GPX.load(r.gpx).catch((err) => ({ error: err.message })) : Promise.resolve(null))));
    if (state.selectedId !== id) return; // l'utilisateur a changé de sélection entre-temps
    drawTraces(ev, results);
    renderDetail(ev, results);
    syncUrl();
  }

  function drawTraces(ev, results) {
    tracesLayer.clearLayers();
    // du plus long au plus court, pour que les petits parcours restent visibles au-dessus
    const order = ev.races.map((r, i) => i).sort((a, b) => ev.races[b].distanceKm - ev.races[a].distanceKm);
    for (const i of order) {
      const res = results[i];
      if (!res || res.error || state.hidden.has(ev.races[i].id)) continue;
      const color = COLORS[i % COLORS.length];
      const latlngs = res.points.map((p) => [p[0], p[1]]);
      L.polyline(latlngs, { color: '#fff', weight: 7, opacity: 0.85 }).addTo(tracesLayer);
      L.polyline(latlngs, { color, weight: 4, opacity: 0.95 })
        .bindTooltip(`${esc(ev.name)} — ${esc(ev.races[i].name)}`, { sticky: true })
        .addTo(tracesLayer);
    }
    L.circleMarker([ev.lat, ev.lng], { radius: 7, color: '#fff', weight: 3, fillColor: '#111', fillOpacity: 1 })
      .bindTooltip('Départ', { direction: 'right' }).addTo(tracesLayer);

    el.legend.innerHTML = `<strong>${esc(ev.name)}</strong>` + ev.races.map((r, i) => `
      <label><input type="checkbox" data-race="${esc(r.id)}" ${state.hidden.has(r.id) ? '' : 'checked'}>
      <i style="background:${COLORS[i % COLORS.length]}"></i>${esc(r.name)}${results[i]?.error ? ' ⚠️' : ''}</label>`).join('');
    el.legend.hidden = false;
    el.legend.onchange = (e) => {
      const rid = e.target.dataset.race;
      if (!rid) return;
      e.target.checked ? state.hidden.delete(rid) : state.hidden.add(rid);
      drawTraces(ev, results);
      syncDetailToggles();
    };
    fitTraces();
  }

  function fitTraces() {
    const b = tracesLayer.getBounds();
    if (!b.isValid()) return;
    map.stop(); // interrompt une animation en cours qui écraserait ce cadrage
    const open = !el.detail.hidden;
    const mobile = window.matchMedia('(max-width: 899px)').matches;
    map.fitBounds(b, {
      paddingTopLeft: [30, mobile ? 30 : 60],
      // laisse de la place à la fiche détail (en bas sur mobile, à droite sur ordinateur)
      paddingBottomRight: [open && !mobile ? el.detail.offsetWidth + 80 : 30, open && mobile ? Math.min(el.detail.offsetHeight, window.innerHeight * 0.45) + 20 : 30],
      maxZoom: 14,
    });
  }

  function renderDetail(ev, results) {
    const rows = ev.races.map((r, i) => {
      const res = results?.[i];
      const measured = res && !res.error ? `${res.distanceKm.toFixed(1)} km mesurés` : res?.error ? esc(res.error) : results ? 'pas de tracé' : 'chargement…';
      return `<li>
        <label class="race-toggle">
          <input type="checkbox" data-race="${esc(r.id)}" ${state.hidden.has(r.id) ? '' : 'checked'} ${res && !res.error ? '' : 'disabled'}>
          <i style="background:${COLORS[i % COLORS.length]}"></i>
          <span><strong>${esc(r.name)}</strong>${r.elevationGain ? ` · D+ ${r.elevationGain} m` : ''}${r.date && r.date !== ev.startDate ? ` · ${esc(fmtShort.format(parseISO(r.date)))}` : ''}<br><small class="muted">${measured}</small></span>
        </label>
        ${r.gpx ? `<a class="dl" href="${esc(r.gpx)}" download aria-label="Télécharger le GPX ${esc(r.name)}">GPX</a>` : ''}
      </li>`;
    }).join('');
    el.detail.innerHTML = `
      <div class="sheet-handle" aria-hidden="true"></div>
      <button type="button" class="close" aria-label="Fermer">×</button>
      <p class="event-date">${esc(formatRange(ev))}${ev.demo ? ' · <span class="demo-tag">démo</span>' : ''} ${statusBadge(ev)}</p>
      <h2>${esc(ev.name)}</h2>
      <p class="muted">${FLAGS[ev.country] || ''} ${esc(ev.city)} · ${ev.department ? `${esc(ev.department)}, ` : ''}${esc(ev.region)}, ${esc(ev.country)}</p>
      ${ev.coordsApprox ? '<p class="muted small">Position du départ approximative (village).</p>' : ''}
      ${ev.distancesEdition ? `<p class="small note">Distances de l'édition ${esc(ev.distancesEdition)} : celles de cette année ne sont pas encore publiées.</p>` : ''}
      <ul class="races">${rows}</ul>
      <div class="actions">
        <button type="button" class="zoom">Centrer les tracés</button>
        <a class="nav" href="https://www.google.com/maps/dir/?api=1&destination=${ev.lat},${ev.lng}" target="_blank" rel="noopener">Itinéraire</a>
        ${/^https?:\/\//.test(ev.website || '') ? `<a class="nav" href="${esc(ev.website)}" target="_blank" rel="noopener">Site officiel</a>` : ''}
      </div>
      ${/^https?:\/\//.test(ev.source || '') ? `<p class="muted small source">Source : <a href="${esc(ev.source)}" target="_blank" rel="noopener">${esc(new URL(ev.source).hostname)}</a>${ev.lastVerified ? ` · vérifié le ${esc(fmtDay.format(parseISO(ev.lastVerified)))}` : ''}</p>` : ''}`;
    el.detail.hidden = false;
    el.layout.classList.add('has-detail');
    el.detail.querySelector('.close').onclick = closeDetail;
    el.detail.querySelector('.zoom').onclick = () => { setView('map'); fitTraces(); };
    el.detail.querySelector('.races').onchange = (e) => {
      const rid = e.target.dataset.race;
      if (!rid || !results) return;
      e.target.checked ? state.hidden.delete(rid) : state.hidden.add(rid);
      drawTraces(ev, results);
    };
  }

  function syncDetailToggles() {
    el.detail.querySelectorAll('input[data-race]').forEach((c) => { c.checked = !state.hidden.has(c.dataset.race); });
  }

  function closeDetail() {
    state.selectedId = null;
    el.detail.hidden = true;
    el.layout.classList.remove('has-detail');
    el.legend.hidden = true;
    tracesLayer.clearLayers();
    document.querySelectorAll('.event-card.selected').forEach((c) => c.classList.remove('selected'));
    markers.forEach((m, id) => m.setIcon(markerIcon(state.events.find((e) => e.id === id), false)));
    syncUrl();
  }

  /* ---------- Import de GPX personnels ---------- */
  el.gpxImport.addEventListener('change', async () => {
    for (const file of el.gpxImport.files) {
      try {
        const res = GPX.parse(await file.text());
        const line = L.polyline(res.points.map((p) => [p[0], p[1]]), { color: '#7b2ff7', weight: 4, dashArray: '8 6' })
          .bindTooltip(`${esc(res.name || file.name)} — ${res.distanceKm.toFixed(1)} km, D+ ${res.elevationGain} m`, { sticky: true })
          .addTo(importLayer);
        state.importedLayers.push(line);
      } catch (err) {
        alert(`${file.name} : ${err.message}`);
      }
    }
    el.gpxImport.value = '';
    if (importLayer.getLayers().length) { setView('map'); map.fitBounds(importLayer.getBounds(), { padding: [30, 30] }); }
  });

  /* ---------- Vues (mobile) ---------- */
  function setView(v) {
    el.layout.dataset.view = v;
    document.querySelectorAll('.tabbar button').forEach((b) => b.classList.toggle('active', b.dataset.view === v));
    if (v === 'map') setTimeout(() => { map.invalidateSize(); if (state.selectedId) fitTraces(); }, 60);
  }
  document.querySelectorAll('.tabbar button').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));

  /* ---------- URL (partage d'une recherche) ---------- */
  function syncUrl() {
    const p = new URLSearchParams();
    p.set('date', el.date.value);
    p.set('w', el.window.value);
    if (el.country.value) p.set('pays', el.country.value);
    if (el.distance.value) p.set('dist', el.distance.value);
    if (state.selectedId) p.set('trail', state.selectedId);
    history.replaceState(null, '', `?${p}`);
  }

  /* ---------- Démarrage ---------- */
  async function init() {
    const params = new URLSearchParams(location.search);
    el.date.value = params.get('date') || toISO(new Date());
    if (params.get('w')) el.window.value = params.get('w');
    if (params.get('dist')) el.distance.value = params.get('dist');

    try {
      const res = await fetch(DATA_URL, { cache: 'no-cache' });
      const data = await res.json();
      state.events = data.events;
      el.demoBanner.hidden = !data.demo;
      if (data.updated) document.querySelector('.brand').title = `Données mises à jour le ${fmtDay.format(parseISO(data.updated))}`;
    } catch (err) {
      el.list.innerHTML = `<li class="error">Impossible de charger les données (${esc(err.message)}).</li>`;
      return;
    }

    const countries = [...new Set(state.events.map((e) => e.country))].sort((a, b) => a.localeCompare(b, 'fr'));
    el.country.insertAdjacentHTML('beforeend', countries.map((c) => `<option value="${esc(c)}">${FLAGS[c] || ''} ${esc(c)}</option>`).join(''));
    if (params.get('pays')) el.country.value = params.get('pays');

    [el.date, el.window, el.country, el.distance].forEach((i) => i.addEventListener('change', applyFilters));
    el.search.addEventListener('input', applyFilters);
    el.moreBtn.addEventListener('click', () => {
      el.more.hidden = !el.more.hidden;
      el.moreBtn.setAttribute('aria-expanded', String(!el.more.hidden));
    });
    el.widenBtn.addEventListener('click', () => { el.window.value = '30'; applyFilters(); });
    el.list.addEventListener('click', (e) => {
      const card = e.target.closest('.event-card');
      if (card) selectEvent(card.dataset.id);
    });

    const trail = params.get('trail');
    if (trail) state.selectedId = trail; // évite de cadrer la carte sur tous les événements
    applyFilters();
    if (trail && state.filtered.some((e) => e.id === trail)) selectEvent(trail);

    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }

  init();
})();
