# Procédure de mise à jour automatique des données

Ce fichier est la consigne suivie à chaque exécution de la tâche planifiée (une fois par semaine).
Objectif : tenir `data/trails.json` à jour avec les trails (courses de trail running) **à venir dans les 12 prochains mois** en Europe, avec pour chacun ses distances et, quand l'organisateur les publie, ses tracés GPX.

## Règles impératives

1. **Ne rien inventer.** Chaque date, lieu, distance, D+ et GPX doit venir d'une page réellement consultée pendant l'exécution. Si une information est introuvable, mettre `null` plutôt que de la deviner. En cas de doute sur la tenue d'une édition, utiliser `"status": "annoncé"` ; `"confirmé"` est réservé aux éditions dont les dates sont publiées par l'organisateur pour l'année concernée.
2. **La source fait foi.** Les calendriers et agrégateurs (ITRA, Betrail, Finishers, calendriers fédéraux, sites de magazines…) servent uniquement à *découvrir* des noms de courses. Les informations enregistrées doivent être vérifiées sur le **site officiel de l'organisateur** (ou sa page d'inscription officielle), dont l'URL va dans `source`. On ne recopie pas en bloc le contenu d'un calendrier tiers.
3. **GPX : uniquement ceux publiés par l'organisateur**, téléchargeables librement, sans compte. Pas de GPX récupérés sur AllTrails, Strava, Visorando, Komoot, etc. Pas de contournement de connexion, de paywall ou de blocage.
4. **Respect des sites** : pas de pages derrière une connexion, suivre `robots.txt`, au plus une soixantaine de pages consultées par exécution, et pas de rafales de requêtes vers un même site.
5. **Ne rien supprimer à tort** : un événement introuvable lors d'une revérification reste en place ; ajouter une note dans le journal. Seul le statut `"annulé"` le marque comme annulé dans l'appli.

## Étapes

1. **Lire l'état** dans `data/update-state.json` : quel groupe de pays traiter cette semaine (champ `nextGroup`). Les **pays prioritaires** (Suisse, Belgique, Italie) sont traités à chaque passage ; s'ils figurent aussi dans le groupe de la semaine, ne pas les traiter deux fois. **La France n'est pas traitée ici** : elle a sa propre procédure, `UPDATE_FRANCE.md`, région par région.
2. **Premier passage uniquement** : si `trails.json` contient `"demo": true`, supprimer tous les événements `"demo": true` et leurs fichiers `data/gpx/*.gpx`, puis mettre `"demo": false`.
3. **Revérifier** les événements existants hors France (la France est revérifiée par `UPDATE_FRANCE.md`) dont `startDate` tombe dans les 90 prochains jours et dont `lastVerified` date de plus de 30 jours (changement de date, annulation, nouveau GPX). Mettre à jour `lastVerified`.
4. **Découvrir** de nouvelles courses pour les **pays prioritaires : Suisse, Belgique et Italie** (à chaque passage) **et le groupe de pays de la semaine**, sur les 12 prochains mois. Faire des recherches dans la langue locale, région par région ou mois par mois, par exemple :
   - FR : « calendrier trail [région] [année] », « trail [mois] [année] [département] »
   - ES : « carreras por montaña [comunidad] [año] » · IT : « calendario trail [regione] [anno] »
   - BE : « calendrier trail Wallonie [année] », « trailrun kalender Vlaanderen [jaar] » · CH : « calendrier trail Suisse romande [année] », « Traillauf Schweiz [Jahr] »
   - DE/AT/CH : « Traillauf Kalender [Jahr] [Region] » · PT : « calendário trail [ano] »
   - EN : « trail race calendar [year] [country] »
   Viser **30 à 40 nouveaux événements** par exécution, en commençant par les plus proches dans le temps et les plus importants (nombre de participants, notoriété). Répartition indicative : la moitié pour la Suisse, la Belgique et l'Italie, la moitié pour le groupe de la semaine.
5. **Pour chaque course retenue**, sur le site officiel :
   - nom, ville, région, pays (nom français : France, Espagne, Italie, Suisse…), dates de début et de fin ;
   - chaque distance proposée : `distanceKm`, `elevationGain` (D+), `date` du départ si différente ;
   - coordonnées du **départ** : premier point du GPX officiel si disponible ; sinon les coordonnées du village de départ, avec `"coordsApprox": true` ;
   - GPX : `node tools/fetch-gpx.js <url> <race-id>`. Le script affiche la distance mesurée : si elle s'écarte de plus de 15 % de la distance annoncée, vérifier qu'il s'agit du bon fichier ; sinon ne pas l'utiliser.
   - Fichiers KML ou ZIP : ne pas les convertir à la main ; noter `gpx: null` et l'URL dans `gpxSource`.
6. **Valider** : `node tools/validate-data.js --fix`. Ce script trie les événements, retire les doublons et archive ceux terminés depuis plus de 7 jours. Corriger toutes les erreurs signalées avant d'aller plus loin. On ne publie jamais une base qui ne passe pas la validation.
7. **Mettre à jour l'état** : passer `nextGroup` au groupe suivant (en revenant au premier après le dernier), renseigner `lastRun`.
8. **Journal** : ajouter en haut de `data/update-log.md` une entrée datée : groupe traité, nombre d'ajouts, de mises à jour et d'annulations, sites inaccessibles, points à vérifier à la main.
9. **Publier** : un commit (`Données : +N événements, M mis à jour (groupe X)`), puis un push sur `main`. GitHub Pages republie l'appli automatiquement.

## Format d'un événement

```json
{
  "id": "trail-exemple-2027",
  "name": "Trail Exemple",
  "city": "Ville", "region": "Région", "country": "France",
  "lat": 45.0, "lng": 6.0, "coordsApprox": false,
  "startDate": "2027-06-12", "endDate": "2027-06-13",
  "status": "confirmé",
  "distancesEdition": null,
  "website": "https://site-officiel…",
  "source": "https://site-officiel…/page-consultee",
  "lastVerified": "2026-12-14",
  "races": [
    { "id": "trail-exemple-2027-25k", "name": "25 km", "distanceKm": 25, "elevationGain": 1400,
      "date": "2027-06-13", "gpx": "data/gpx/trail-exemple-2027-25k.gpx", "gpxSource": "https://…/25k.gpx" }
  ]
}
```

Les `id` incluent l'année de l'édition (`nom-court-2027`), en minuscules et avec des tirets.

`distancesEdition` : année de l'édition dont proviennent les distances, quand celles de l'édition à venir ne sont pas encore publiées (voir `UPDATE_FRANCE.md`). Sinon, on omet ce champ.
