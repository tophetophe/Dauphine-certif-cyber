# Certificat Conformité numérique, données personnelles & cybersécurité — site statique (promotion 2027)

Site statique sans serveur : `planning-2027.html` (planning 2027, vues programme / intervenants / modules / syllabus), `actions.html` (actions à faire), dossier `syllabus/` (20 syllabus .docx + pages d'édition HTML + `syllabus-data.js` + éditeur), logos Dauphine, note `propositions-intervenants-2026-12.md`.

Toutes les références entre pages sont relatives ; le site fonctionne donc à la racine comme dans un sous-chemin. La synchronisation entre pages (statuts, intervenants, gap analysis, badges syllabus) repose sur le `localStorage` du navigateur, commun à toutes les pages servies sur la même origine.

## Mise à disposition dans le cloud (GitHub Pages)

Dépôt distant : `https://github.com/tophetophe/Dauphine-certif-cyber` (branche `main`, dépôt actuellement privé).

1. Dans GitHub Desktop : commit puis push de toutes les modifications sur `main`.
2. Sur GitHub, ouvrir le dépôt puis `Settings` → `Code and automation` → `Pages`.
3. `Build and deployment` → `Source` : « Deploy from a branch » → branche `main` → dossier « / (root) » → `Save`.
4. Attendre la fin du build (onglet `Actions`, workflow « pages build and deployment »).
5. L'URL publiée apparaît dans `Settings` → `Pages` : `https://tophetophe.github.io/Dauphine-certif-cyber/` — page d'entrée : `https://tophetophe.github.io/Dauphine-certif-cyber/planning-2027.html`.

Accès pour Barbara :
- soit rendre le dépôt public (`Settings` → `General` → `Danger Zone` → `Change visibility` → Public) : le site Pages est alors accessible à toute personne disposant du lien, sans compte GitHub ;
- soit garder le dépôt privé et ajouter Barbara comme collaboratrice (`Settings` → `Collaborators`) : avec un compte/une organisation doté d'un plan payant, activer Pages sur le dépôt privé (l'URL reste la même, l'accès exige une connexion GitHub autorisée). Sans plan payant, Pages n'est pas disponible en privé.

## Variante privée sans GitHub Pages

Si le site ne doit pas être exposé en public et que le plan GitHub est gratuit : compresser le dossier du site (sans `.git`), le déposer dans OneDrive / Google Drive, et partager le lien du zip à Barbara ; après téléchargement et décompression, elle ouvre `planning-2027.html` en local (fonctionnement identique, `localStorage` propre à son navigateur). Alternative : Netlify Drop ou Vercel (déploiement du dossier ou du dépôt) avec mot de passe ou accès restreint.

## Remarques techniques

- L'export .docx des syllabus (File System Access API) exige un contexte sécurisé : il fonctionne sur une URL https (GitHub Pages, Netlify, Vercel), pas sur un simple fichier `file://` selon les navigateurs.
- Les polices (Google Fonts) sont chargées depuis Internet : prévoir une connexion lors de la consultation.
- Les données modifiées dans une page (statuts, intervenants, validations de syllabus) sont enregistrées dans le `localStorage` du navigateur de chaque utilisateur : Barbara voit ses propres modifications ; pour partager un état, exporter/importer les actions (actions.html) ou figer l'état dans les fichiers du dépôt.
