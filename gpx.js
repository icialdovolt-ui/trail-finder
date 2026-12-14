// Lecture de fichiers GPX (traces <trkpt> et routes <rtept>) dans le navigateur.
const GPX = (() => {
  const toRad = (d) => (d * Math.PI) / 180;

  function haversineKm(a, b) {
    const dLat = toRad(b[0] - a[0]), dLng = toRad(b[1] - a[1]);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(h));
  }

  /** Analyse un texte GPX → { name, points: [[lat, lng, ele|null]], distanceKm, elevationGain } */
  function parse(text) {
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('Fichier GPX invalide');
    let nodes = [...doc.getElementsByTagName('trkpt')];
    if (!nodes.length) nodes = [...doc.getElementsByTagName('rtept')];
    if (!nodes.length) throw new Error('Aucun point de tracé dans ce GPX');

    const points = nodes.map((n) => {
      const ele = n.getElementsByTagName('ele')[0];
      return [parseFloat(n.getAttribute('lat')), parseFloat(n.getAttribute('lon')), ele ? parseFloat(ele.textContent) : null];
    }).filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]));

    const nameEl = doc.querySelector('trk > name, rte > name, metadata > name');
    let distanceKm = 0, elevationGain = 0, lastEle = null;
    for (let i = 0; i < points.length; i++) {
      if (i) distanceKm += haversineKm(points[i - 1], points[i]);
      const e = points[i][2];
      if (e != null) {
        // seuil de 3 m pour lisser le bruit GPS
        if (lastEle == null) lastEle = e;
        else if (e - lastEle > 3) { elevationGain += e - lastEle; lastEle = e; }
        else if (lastEle - e > 3) lastEle = e;
      }
    }
    return { name: nameEl ? nameEl.textContent.trim() : null, points, distanceKm, elevationGain: Math.round(elevationGain) };
  }

  const cache = new Map();
  /** Télécharge et analyse un GPX (avec cache mémoire) */
  function load(url) {
    if (!cache.has(url)) {
      cache.set(url, fetch(url).then((r) => {
        if (!r.ok) throw new Error(`GPX introuvable (${r.status})`);
        return r.text();
      }).then(parse).catch((e) => { cache.delete(url); throw e; }));
    }
    return cache.get(url);
  }

  return { parse, load, haversineKm };
})();
