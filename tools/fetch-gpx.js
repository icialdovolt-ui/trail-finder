// Télécharge un GPX publié par un organisateur, vérifie qu'il est valide et l'enregistre dans data/gpx/.
// Usage : node tools/fetch-gpx.js <url> <race-id>
// Affiche la distance et le D+ mesurés pour les comparer aux chiffres annoncés.
const fs = require('fs');
const path = require('path');

const [url, raceId] = process.argv.slice(2);
if (!url || !raceId || !/^[a-z0-9-]+$/.test(raceId)) {
  console.error('Usage : node tools/fetch-gpx.js <url> <race-id>  (race-id en minuscules et tirets)');
  process.exit(2);
}

const toRad = (d) => (d * Math.PI) / 180;
const hav = (a, b) => {
  const dLat = toRad(b[0] - a[0]), dLng = toRad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
};

(async () => {
  const res = await fetch(url, { headers: { 'User-Agent': 'trail-finder (usage personnel)' }, redirect: 'follow' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  if (text.length > 15e6) throw new Error('fichier trop volumineux');
  if (!/<gpx[\s>]/i.test(text)) throw new Error("ce n'est pas un fichier GPX (peut-être une page HTML ou un fichier KML/ZIP)");

  const pts = [...text.matchAll(/<(?:trkpt|rtept)\b[^>]*?lat="([-\d.]+)"[^>]*?lon="([-\d.]+)"[^>]*?(?:\/>|>([\s\S]*?)<\/(?:trkpt|rtept)>)/g)]
    .map((m) => [+m[1], +m[2], m[3] && /<ele>([-\d.]+)<\/ele>/.exec(m[3]) ? +/<ele>([-\d.]+)<\/ele>/.exec(m[3])[1] : null]);
  // ordre lon/lat possible dans l'attribut
  if (!pts.length) {
    pts.push(...[...text.matchAll(/<(?:trkpt|rtept)\b[^>]*?lon="([-\d.]+)"[^>]*?lat="([-\d.]+)"/g)].map((m) => [+m[2], +m[1], null]));
  }
  if (pts.length < 10) throw new Error(`trop peu de points (${pts.length})`);

  let km = 0, dplus = 0, last = null;
  pts.forEach((p, i) => {
    if (i) km += hav(pts[i - 1], p);
    if (p[2] != null) {
      if (last == null) last = p[2];
      else if (p[2] - last > 3) { dplus += p[2] - last; last = p[2]; }
      else if (last - p[2] > 3) last = p[2];
    }
  });

  const out = path.join(__dirname, '..', 'data', 'gpx', `${raceId}.gpx`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, text);
  console.log(JSON.stringify({ file: `data/gpx/${raceId}.gpx`, points: pts.length, distanceKm: +km.toFixed(1), elevationGain: Math.round(dplus), start: pts[0].slice(0, 2) }));
})().catch((e) => { console.error(`Échec ${url} : ${e.message}`); process.exit(1); });
