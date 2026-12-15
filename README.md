# Trail Finder

Web app (PWA) installable sur iPhone et Android : pour une **date donnée**, elle affiche les **trails en France et en Europe**
- en **liste** (triés par proximité de date, avec distances et D+),
- sur une **carte** (OpenTopoMap / OpenStreetMap) avec **les tracés GPX de chaque distance** d'un même événement, chacun dans sa couleur et masquable.

Autres fonctions : fenêtre de dates (± 1 à 30 jours), filtres pays / distance / texte, téléchargement des GPX, bouton itinéraire, import de vos propres fichiers GPX, URL partageable (`?date=2027-06-14&w=7&trail=vercors`) et fonctionnement hors ligne.

> ⚠️ Les données fournies (`data/trails.json` et `data/gpx/`) sont **fictives**, générées par `tools/generate-demo-data.js` pour démontrer l'appli. Voir « Brancher de vraies données ».

## Lancer en local

Aucune dépendance ni étape de compilation : c'est du HTML, du CSS et du JavaScript statiques.

```bash
cd trail-finder
python3 -m http.server 8000      # ou : npx serve .
# puis ouvrir http://localhost:8000
```

(Il faut passer par un serveur : en ouvrant `index.html` directement, le navigateur bloque le chargement des données.)

## Mettre en ligne (gratuit)

Il faut une adresse **HTTPS** pour que l'appli soit installable et marche hors ligne.

- **GitHub Pages** : poussez le dossier dans un dépôt, puis Settings → Pages → Deploy from branch `main` / root.
- **Netlify** ou **Cloudflare Pages** : glissez-déposez le dossier sur app.netlify.com/drop, ou reliez le dépôt (pas de commande de build, dossier de publication `.`).

## Installer sur le téléphone

- **iPhone** : ouvrir l'URL dans **Safari**, bouton Partager → « Sur l'écran d'accueil ». L'appli s'ouvre ensuite en plein écran, comme une appli native.
- **Android** : ouvrir l'URL dans Chrome, menu ⋮ → « Installer l'application ».

## Format des données

`data/trails.json` :

```json
{
  "updated": "2026-12-14",
  "demo": false,
  "events": [
    {
      "id": "mon-trail-2027",
      "name": "Mon Trail",
      "city": "Annecy", "region": "Auvergne-Rhône-Alpes", "country": "France",
      "lat": 45.899, "lng": 6.129,
      "startDate": "2027-05-15", "endDate": "2027-05-16",
      "website": "https://…",
      "races": [
        { "id": "mon-trail-2027-22k", "name": "22 km", "distanceKm": 22, "elevationGain": 1300,
          "date": "2027-05-15", "gpx": "data/gpx/mon-trail-2027-22k.gpx" },
        { "id": "mon-trail-2027-55k", "name": "Ultra 55 km", "distanceKm": 55, "elevationGain": 3500,
          "date": "2027-05-16", "gpx": "data/gpx/mon-trail-2027-55k.gpx" }
      ]
    }
  ]
}
```

- `lat` / `lng` : lieu de départ (position du marqueur).
- `gpx` : chemin ou URL d'un fichier GPX (traces `<trkpt>` ou routes `<rtept>`). Peut être `null` si le tracé n'est pas publié. Une URL externe doit autoriser le CORS.
- Mettre `"demo": false` fait disparaître le bandeau « données de démonstration ».

## Brancher de vraies données

Il n'existe pas d'API ouverte et gratuite qui couvre tous les trails d'Europe avec leurs tracés. Voici les options, de la plus simple à la plus complète :

1. **Saisie manuelle / tableur** : remplir `trails.json` (ou un Google Sheet converti en JSON par un petit script) avec les trails qui vous intéressent, et déposer les GPX publiés par les organisateurs (presque tous en proposent sur leur site).
2. **Calendriers en ligne** (ITRA, calendriers fédéraux FFA, agrégateurs de courses…) : vérifiez leurs conditions d'utilisation avant toute extraction automatique. Le mieux est de demander un accès ou une API aux éditeurs.
3. **Backend** : quand le volume grandit, remplacez le fichier JSON par une petite API (Supabase, Firebase ou un serveur Node) qui renvoie le même format. Il suffit de changer `DATA_URL` dans `app.js`.

## Mise à jour automatique

Une tâche planifiée lance une session Claude qui :
- **chaque jour** (jusqu'au 15 janvier 2027, puis chaque lundi) : recense les trails français d'une zone (17 zones en rotation, Outre-mer compris) en suivant `UPDATE_FRANCE.md` ;
- **chaque lundi** : recherche aussi les courses à venir en Suisse, en Belgique et en Italie, plus un groupe de pays européens en rotation, en suivant `UPDATE_PROCESS.md` ;
- vérifie chaque course sur le site de l'organisateur ;
- télécharge les GPX officiels avec `tools/fetch-gpx.js` ;
- contrôle la base avec `tools/validate-data.js --fix` ;
- publie les changements sur GitHub.

Le suivi se trouve dans `data/update-state.json` (rotation des pays) et dans `data/update-log.md` (journal de chaque passage).

## Structure

```
index.html            page unique (liste, carte, fiche détail, barre d'onglets mobile)
styles.css            styles adaptés au mobile (version ordinateur à partir de 900 px)
app.js                logique : filtres par date, liste, marqueurs, tracés, URL
gpx.js                lecture des GPX + calcul de la distance et du D+
sw.js                 service worker (hors ligne, cache des tuiles déjà vues)
manifest.webmanifest  manifest PWA (nom, icônes, couleurs)
vendor/leaflet/       bibliothèque de carte Leaflet 1.9.4 (incluse localement)
data/                 trails.json + gpx/
tools/                données de démo, validation de la base, téléchargement des GPX
UPDATE_PROCESS.md     consigne de mise à jour (Europe hors France)
UPDATE_FRANCE.md      consigne de recensement des trails français, zone par zone
```

## Pistes d'évolution

- Profil altimétrique de chaque parcours (les GPX contiennent déjà l'altitude).
- Regroupement des marqueurs quand il y a beaucoup d'événements (plugin Leaflet.markercluster).
- Géolocalisation et tri « autour de moi ».
- Favoris et rappels d'ouverture des inscriptions.
- Si besoin d'une vraie appli sur les stores : l'emballer avec **Capacitor** sans réécrire le code.
