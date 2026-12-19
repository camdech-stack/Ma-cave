# Ma Cave 🍷

Application mobile (web-app installable) pour gérer sa cave à vin. **Gratuite, sans API payante.**

- **Ma cave** : bouteilles groupées par emplacement/étagère, millésime, région, couleur ou « à boire ». Recherche, filtres, stats.
- **Ajout** : choix Vin ou Champagne (champagne : maison, cuvée, NV, dosage, style), fiche manuelle, photo d'étiquette facultative (vignette), quantité, emplacement, étagère, fenêtre de garde.
- **Sortie de cave** : bue (note, occasion, commentaires) ou non (offerte, vendue, cassée…). **Bues** : historique par mois.
- **Dégustations** : vins bus ailleurs, avec bouton « J'en achète ».
- **Qu'est-ce qu'on mange ?** : propose 3 bouteilles selon le plat et la maturité, avec des règles locales (aucune IA).
- **Emplacements** configurables, **export/import JSON**, fonctionne **hors-ligne**.
- **Cloud (optionnel, Supabase gratuit)** : même cave sur tous tes appareils, synchro en direct, partage par code d'invitation. Sans cloud, tout reste sur l'appareil.

## 1. Lancer / mettre en ligne

Aucun build : ce sont des fichiers statiques. Pour tester : `python3 -m http.server 8123` puis http://localhost:8123.
Pour l'installer sur un téléphone il faut une adresse `https://` gratuite : **GitHub Pages** (Settings → Pages → branche, dossier `/`), Netlify Drop, Vercel ou Cloudflare Pages.
iPhone : Safari → Partager → *Sur l'écran d'accueil*. Android : Chrome → ⋮ → *Installer l'application*.

## 2. Activer le cloud (facultatif, 5 min)

1. Crée un projet gratuit sur https://supabase.com.
2. **SQL Editor → New query** : colle `supabase.sql`, **Run**.
3. **Project Settings → API** : copie *Project URL* et la clé *anon / publishable*, puis colle-les dans `config.js` (ou dans l'app : Réglages → Cloud).
4. **Authentication → Providers → Email** : désactive *Confirm email* pour éviter l'email de confirmation.
5. **Authentication → URL Configuration** : mets l'adresse de ton app dans *Site URL*.
6. Dans l'app : Réglages → *Créer un compte*, puis *Créer ma cave*. Les bouteilles déjà saisies rejoignent la cave.
7. Partager : Réglages → *Partager*. L'autre personne crée son compte puis saisit le code d'invitation.

La clé « anon » peut être publique : les règles de `supabase.sql` limitent chacun aux caves dont il est membre.

## Fichiers

`index.html`, `style.css` (interface) · `app.js` (écrans) · `store.js` (stockage local + synchro Supabase) · `pairing.js` (accords mets-vin) · `config.js` · `supabase.sql` · `sw.js` + `manifest.webmanifest` (installation et hors-ligne)
