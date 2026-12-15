# Procédure France : recensement exhaustif, région par région

Objectif : recenser **le plus possible de trails français** des 12 prochains mois, des grands ultras jusqu'aux petits trails de village. À chaque passage, on traite **une zone** (voir `france` dans `data/update-state.json`). Les zones sont parcourues en boucle, donc chaque zone est revue régulièrement.

Les **règles impératives** de `UPDATE_PROCESS.md` s'appliquent ici aussi : ne rien inventer, citer la source, n'utiliser que les GPX publiés par l'organisateur, respecter les sites. Les adaptations propres à la France sont précisées ci-dessous.

## Ce qu'on recense

- **Inclus :** trails, courses nature, skyraces, ultras, trails nocturnes, trails urbains, kilomètres verticaux, courses en montagne. Toutes les distances de 5 km et plus.
- **Exclus :** courses sur route, randonnées non chronométrées, courses enfants, épreuves de raid multisport (sauf si un parcours de trail à pied est proposé à part).

## Sources acceptées comme source officielle (champ `source`)

Par ordre de préférence :
1. le site officiel de l'organisateur ;
2. la page d'inscription officielle de la course sur une plateforme d'inscription ou de chronométrage, choisie par l'organisateur ;
3. le calendrier officiel de la Fédération française d'athlétisme (FFA), où les organisateurs déclarent leurs courses ;
4. la page officielle de l'organisateur sur un réseau social, si elle est accessible sans compte.

Les calendriers privés et agrégateurs (ITRA, Betrail, sites de calendriers de trail, magazines…) servent uniquement à **découvrir** des courses ; on ne les cite pas comme source.

## Édition 2027 pas encore détaillée

Beaucoup d'organisateurs publient la date de l'édition suivante avant ses distances. Dans ce cas :
- si la **date 2027 est publiée** mais pas les distances, on peut reprendre les parcours de la **dernière édition publiée**, en ajoutant `"distancesEdition": 2026` à l'événement et `"status": "annoncé"` ;
- si **aucune date 2027** n'est publiée, on n'ajoute pas la course ; on la note dans le journal pour la revoir au prochain passage sur cette zone ;
- on ne déduit jamais une date 2027 d'une date 2026 (par exemple « même week-end que l'an dernier »).

## Étapes

1. **Zone du jour :** lire `france.nextZone` dans `data/update-state.json`.
2. **Revérifier** les événements français déjà en base dans cette zone si leur `lastVerified` date de plus de 30 jours : date, annulation, distances 2027 publiées (on retire alors `distancesEdition`), nouveau GPX. Mettre à jour `lastVerified`.
3. **Découvrir**, département par département, les courses des 12 prochains mois. Exemples de recherches : « calendrier trail [département] 2027 », « trail [ville] 2027 », « course nature [département] [mois] 2027 », ainsi que le calendrier FFA filtré sur la zone. Viser **50 à 80 nouveaux événements**, au plus **150 pages** consultées.
4. **Pour chaque course**, renseigner les mêmes champs que dans `UPDATE_PROCESS.md` (dates, distances, D+, départ, GPX via `node tools/fetch-gpx.js`). `region` contient la **région administrative**, par exemple « Auvergne-Rhône-Alpes », et on peut ajouter `"department": "Haute-Savoie"`.
5. **Doublons :** avant d'ajouter une course, vérifier qu'elle n'est pas déjà en base, sous un nom proche ou avec la même ville et la même date.
6. **Valider :** `node tools/validate-data.js --fix` doit passer sans erreur.
7. **État :** passer `france.nextZone` à la zone suivante, en revenant à 0 après la dernière, et renseigner `france.lastRun`.
8. **Journal :** ajouter une entrée « France – [zone] » en haut de `data/update-log.md` : ajouts, mises à jour, annulations, GPX, courses sans date 2027, sites inaccessibles, points à vérifier.
9. **Publier :** commit `Données France : +N événements, M mis à jour ([zone])`, puis `git pull --rebase origin main`, revalidation si nécessaire, et push sur `main`.
