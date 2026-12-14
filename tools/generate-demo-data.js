// Génère des données de DÉMONSTRATION (événements fictifs + tracés GPX synthétiques).
// Usage : node tools/generate-demo-data.js
// À remplacer par de vraies données (voir README.md).
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', 'data');
const GPX_DIR = path.join(OUT, 'gpx');

const events = [
  { id: 'nocturne-lyon', name: 'Trail Nocturne des Traboules', city: 'Lyon', region: 'Auvergne-Rhône-Alpes', country: 'France', lat: 45.762, lng: 4.822, start: '2026-12-19', end: '2026-12-19', races: [[9, 250], [18, 600]] },
  { id: 'foret-bleau', name: 'Trail de la Forêt des Rochers', city: 'Fontainebleau', region: 'Île-de-France', country: 'France', lat: 48.404, lng: 2.701, start: '2026-12-20', end: '2026-12-20', races: [[10, 200], [20, 450], [40, 900]] },
  { id: 'jura-blanc', name: 'Trail Blanc du Haut-Jura', city: 'Les Rousses', region: 'Bourgogne-Franche-Comté', country: 'France', lat: 46.484, lng: 6.064, start: '2027-01-16', end: '2027-01-16', races: [[12, 400], [24, 850]] },
  { id: 'monts-arree', name: 'Trail des Monts d’Arrée', city: 'Huelgoat', region: 'Bretagne', country: 'France', lat: 48.364, lng: -3.746, start: '2027-02-20', end: '2027-02-21', races: [[13, 350], [28, 800], [58, 1700]] },
  { id: 'calanques', name: 'Ultra des Calanques', city: 'Marseille', region: 'Provence-Alpes-Côte d’Azur', country: 'France', lat: 43.214, lng: 5.448, start: '2027-03-06', end: '2027-03-07', races: [[15, 700], [32, 1600], [60, 3100]] },
  { id: 'cote-basque', name: 'Trail de la Côte Basque', city: 'Hendaye', region: 'Nouvelle-Aquitaine', country: 'France', lat: 43.373, lng: -1.774, start: '2027-04-17', end: '2027-04-17', races: [[14, 600], [30, 1500]] },
  { id: 'volcans', name: 'Trail des Volcans', city: 'Le Mont-Dore', region: 'Auvergne-Rhône-Alpes', country: 'France', lat: 45.575, lng: 2.809, start: '2027-05-22', end: '2027-05-23', races: [[10, 450], [27, 1400], [55, 3000]] },
  { id: 'vercors', name: 'Trail des Crêtes du Vercors', city: 'Villard-de-Lans', region: 'Auvergne-Rhône-Alpes', country: 'France', lat: 45.071, lng: 5.553, start: '2027-06-12', end: '2027-06-13', races: [[12, 600], [25, 1350], [48, 2700]] },
  { id: 'canigo', name: 'Trail du Massif du Canigó', city: 'Vernet-les-Bains', region: 'Occitanie', country: 'France', lat: 42.548, lng: 2.388, start: '2027-06-12', end: '2027-06-12', races: [[21, 1300], [42, 2800]] },
  { id: 'picos', name: 'Trail Picos de Europa', city: 'Cangas de Onís', region: 'Asturies', country: 'Espagne', lat: 43.351, lng: -5.129, start: '2027-06-19', end: '2027-06-20', races: [[16, 900], [35, 2200], [70, 4500]] },
  { id: 'dolomiti', name: 'Dolomiti Sky Trail', city: 'Corvara', region: 'Trentin-Haut-Adige', country: 'Italie', lat: 46.550, lng: 11.873, start: '2027-06-26', end: '2027-06-27', races: [[20, 1500], [50, 3600]] },
  { id: 'mont-blanc', name: 'Trail des Aiguilles', city: 'Chamonix', region: 'Auvergne-Rhône-Alpes', country: 'France', lat: 45.923, lng: 6.869, start: '2027-07-03', end: '2027-07-04', races: [[18, 1200], [42, 2900], [85, 5600]] },
  { id: 'valais', name: 'Trail des 4000 du Valais', city: 'Zermatt', region: 'Valais', country: 'Suisse', lat: 46.020, lng: 7.749, start: '2027-07-10', end: '2027-07-10', races: [[22, 1500], [45, 3200]] },
];

// Générateur pseudo-aléatoire déterministe
function rng(seed) {
  let s = 0;
  for (const c of seed) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

const R = 6371; // km
function haversine(a, b) {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]), dLng = toRad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Boucle irrégulière qui part et revient au point de départ, de longueur ≈ distKm
function loop(ev, distKm, dplus, seed) {
  const rand = rng(seed);
  const p1 = rand() * 6.28, p2 = rand() * 6.28, p3 = rand() * 6.28, rot = rand() * 6.28;
  const N = Math.max(120, Math.round(distKm * 12));
  const shape = (t) => 1 + 0.28 * Math.sin(3 * t + p1) + 0.12 * Math.sin(5 * t + p2) + 0.06 * Math.sin(11 * t + p3);
  // points en km relatifs, boucle passant par l'origine
  const raw = [];
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * 2 * Math.PI;
    const r = shape(t);
    raw.push([r * Math.cos(t + rot), r * Math.sin(t + rot)]);
  }
  const o = raw[0];
  const rel = raw.map(([x, y]) => [x - o[0], y - o[1]]);
  let per = 0;
  for (let i = 1; i < rel.length; i++) per += Math.hypot(rel[i][0] - rel[i - 1][0], rel[i][1] - rel[i - 1][1]);
  const k = distKm / per;
  const kmPerDegLat = 111.32, kmPerDegLng = 111.32 * Math.cos((ev.lat * Math.PI) / 180);
  const pts = rel.map(([x, y], i) => {
    const wiggle = 0.25 * Math.sin(i * 0.35 + p2); // petites sinuosités (~250 m)
    return [ev.lat + (y * k + wiggle) / kmPerDegLat, ev.lng + (x * k) / kmPerDegLng];
  });
  // altitude : montées/descentes totalisant ≈ dplus
  const hills = 2 + Math.round(distKm / 12);
  const amp = dplus / (2 * hills);
  const base = 200 + rand() * 800;
  return pts.map((p, i) => [...p, Math.round(base + amp * (1 - Math.cos((i / N) * hills * 2 * Math.PI)) + rand() * 5)]);
}

function toGpx(name, pts) {
  const trkpts = pts.map(([la, ln, el]) => `      <trkpt lat="${la.toFixed(6)}" lon="${ln.toFixed(6)}"><ele>${el}</ele></trkpt>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="trail-finder demo" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><name>${name}</name><desc>Tracé de démonstration fictif</desc></metadata>
  <trk><name>${name}</name><trkseg>
${trkpts}
  </trkseg></trk>
</gpx>
`;
}

fs.mkdirSync(GPX_DIR, { recursive: true });
const out = events.map((ev) => {
  const races = ev.races.map(([km, dplus]) => {
    const id = `${ev.id}-${km}k`;
    let pts = loop(ev, km, dplus, id);
    for (let it = 0; it < 4; it++) { // calibrage : longueur mesurée = distance annoncée
      let m = 0;
      for (let i = 1; i < pts.length; i++) m += haversine(pts[i - 1], pts[i]);
      const f = km / m;
      pts = pts.map(([la, ln, el]) => [ev.lat + (la - ev.lat) * f, ev.lng + (ln - ev.lng) * f, el]);
    }
    fs.writeFileSync(path.join(GPX_DIR, `${id}.gpx`), toGpx(`${ev.name} – ${km} km`, pts));
    let d = 0;
    for (let i = 1; i < pts.length; i++) d += haversine(pts[i - 1], pts[i]);
    return { id, name: `${km} km`, distanceKm: km, elevationGain: dplus, date: ev.start, gpx: `data/gpx/${id}.gpx`, _measuredKm: +d.toFixed(1) };
  });
  return {
    id: ev.id, name: ev.name, city: ev.city, region: ev.region, country: ev.country,
    lat: ev.lat, lng: ev.lng, startDate: ev.start, endDate: ev.end,
    website: null, demo: true, races,
  };
});

fs.writeFileSync(path.join(OUT, 'trails.json'), JSON.stringify({ updated: new Date().toISOString().slice(0, 10), demo: true, events: out }, null, 2));
console.log(out.map((e) => `${e.name}: ${e.races.map((r) => `${r.distanceKm}→${r._measuredKm}`).join(', ')}`).join('\n'));
