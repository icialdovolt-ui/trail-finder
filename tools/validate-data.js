// Vérifie et nettoie data/trails.json avant publication.
// Usage : node tools/validate-data.js [--fix]
//   --fix : trie les événements, retire les doublons et archive ceux terminés depuis plus de 7 jours
// Code de sortie 1 si des erreurs bloquantes sont trouvées.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const FILE = path.join(ROOT, 'data', 'trails.json');
const ARCHIVE = path.join(ROOT, 'data', 'archive.json');
const FIX = process.argv.includes('--fix');

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[a-z0-9][a-z0-9-]*$/;
// Europe au sens large (Açores, Canaries et Islande compris)
const inEurope = (lat, lng) => lat >= 27 && lat <= 72 && lng >= -32 && lng <= 45;
const STATUS = ['confirmé', 'annoncé', 'annulé', 'reporté'];

const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const errors = [], warnings = [];
const err = (id, m) => errors.push(`✗ ${id}: ${m}`);
const warn = (id, m) => warnings.push(`! ${id}: ${m}`);

if (!Array.isArray(data.events)) { console.error('events doit être un tableau'); process.exit(1); }

// Doublons : même id, ou même nom normalisé à la même date de départ
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const seen = new Map();
const kept = [];
for (const ev of data.events) {
  const key = `${norm(ev.name || '')}|${ev.startDate}`;
  if (seen.has(ev.id) || seen.has(key)) {
    (FIX ? warn : err)(ev.id, `doublon de ${seen.get(ev.id) || seen.get(key)}${FIX ? ' (retiré)' : ''}`);
    if (FIX) continue;
  }
  seen.set(ev.id, ev.id); seen.set(key, ev.id);
  kept.push(ev);
}

const today = new Date().toISOString().slice(0, 10);
const cutoff = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
const active = [], past = [];

for (const ev of kept) {
  const id = ev.id || '(sans id)';
  if (!ev.id || !ID.test(ev.id)) err(id, 'id manquant ou invalide (minuscules, chiffres, tirets)');
  for (const f of ['name', 'city', 'country']) if (!ev[f]) err(id, `champ "${f}" manquant`);
  if (!ISO.test(ev.startDate || '')) err(id, 'startDate invalide (AAAA-MM-JJ)');
  if (!ISO.test(ev.endDate || '')) err(id, 'endDate invalide (AAAA-MM-JJ)');
  if (ev.endDate < ev.startDate) err(id, 'endDate avant startDate');
  const okPlace = typeof ev.lat === 'number' && typeof ev.lng === 'number' && Math.abs(ev.lat) <= 90 && Math.abs(ev.lng) <= 180
    && (inEurope(ev.lat, ev.lng) || ev.country === 'France'); // France : Outre-mer accepté
  if (!okPlace) err(id, `coordonnées hors d'Europe ou invalides (${ev.lat}, ${ev.lng})`);
  if (ev.distancesEdition != null && !(Number.isInteger(ev.distancesEdition) && ev.distancesEdition >= 2015 && ev.distancesEdition <= Number(ev.startDate.slice(0, 4)))) err(id, 'distancesEdition doit être une année antérieure ou égale à celle de l’événement');
  if (!data.demo && !ev.demo) {
    if (!/^https?:\/\//.test(ev.source || '')) err(id, 'source manquante : URL de la page où les infos ont été vérifiées');
    if (!ISO.test(ev.lastVerified || '')) err(id, 'lastVerified manquant');
    else if (ev.lastVerified < new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10)) warn(id, `non revérifié depuis le ${ev.lastVerified}`);
  }
  if (ev.status && !STATUS.includes(ev.status)) err(id, `status doit valoir : ${STATUS.join(', ')}`);
  if (!Array.isArray(ev.races) || !ev.races.length) err(id, 'aucun parcours (races)');

  const raceIds = new Set();
  for (const r of ev.races || []) {
    const rid = `${id}/${r.id || '?'}`;
    if (!r.id || raceIds.has(r.id)) err(rid, 'id de parcours manquant ou en double');
    raceIds.add(r.id);
    if (!(r.distanceKm > 0 && r.distanceKm < 500)) err(rid, `distanceKm invalide (${r.distanceKm})`);
    if (r.elevationGain != null && !(r.elevationGain >= 0 && r.elevationGain < 30000)) err(rid, `elevationGain invalide (${r.elevationGain})`);
    if (r.date && (!ISO.test(r.date) || r.date < ev.startDate || r.date > ev.endDate)) err(rid, 'date du parcours hors des dates de l’événement');
    if (r.gpx) {
      const p = path.join(ROOT, r.gpx);
      if (/^https?:/.test(r.gpx)) warn(rid, 'GPX distant : il risque d’être bloqué par le navigateur (CORS), préférer une copie locale');
      else if (!fs.existsSync(p)) err(rid, `fichier GPX introuvable : ${r.gpx}`);
      else {
        const txt = fs.readFileSync(p, 'utf8');
        if (!/<(trkpt|rtept)\b/.test(txt)) err(rid, 'le fichier GPX ne contient aucun point');
      }
    }
  }
  (ev.endDate < cutoff ? past : active).push(ev);
}

if (FIX) {
  active.sort((a, b) => a.startDate.localeCompare(b.startDate) || a.name.localeCompare(b.name));
  data.events = active;
  data.updated = today;
  fs.writeFileSync(FILE, JSON.stringify(data, null, 2) + '\n');
  if (past.length) {
    const arch = fs.existsSync(ARCHIVE) ? JSON.parse(fs.readFileSync(ARCHIVE, 'utf8')) : { events: [] };
    const ids = new Set(arch.events.map((e) => e.id));
    arch.events.push(...past.filter((e) => !ids.has(e.id)));
    fs.writeFileSync(ARCHIVE, JSON.stringify(arch, null, 2) + '\n');
  }
}

const nRaces = active.reduce((s, e) => s + (e.races?.length || 0), 0);
const nGpx = active.reduce((s, e) => s + (e.races || []).filter((r) => r.gpx).length, 0);
const byCountry = {};
active.forEach((e) => { byCountry[e.country] = (byCountry[e.country] || 0) + 1; });
console.log(`${active.length} événements à venir · ${nRaces} parcours · ${nGpx} avec GPX${past.length ? ` · ${past.length} passés${FIX ? ' archivés' : ''}` : ''}`);
console.log(Object.entries(byCountry).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c} ${n}`).join(' · '));
warnings.forEach((w) => console.log(w));
errors.forEach((e) => console.error(e));
if (errors.length) { console.error(`\n${errors.length} erreur(s) bloquante(s).`); process.exit(1); }
console.log('OK');
