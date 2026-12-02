# Site web — GT Mécanique Auto

Site vitrine sur mesure pour **GT Mécanique Auto** (ZA de l'Espérance — Le Lion d'Or, 14370 Méry-Bissières-en-Auge).

## Structure des fichiers

- `index.html` : page principale (présentation, véhicules pris en charge, prestations filtrables, réalisations d'atelier, achat/vente, carte, formulaire e-mail).
- `mentions-legales.html` : mentions légales et politique de confidentialité (RGPD).
- `assets/css/styles.css` : feuille de style complète (thème mixte contrasté noir/rouge/chrome en en-tête et fond clair pour les prestations).
- `assets/js/main.js` : menu mobile, filtre des prestations, visionneuse photo et envoi du formulaire par e-mail.
- `assets/img/` : logo (`logo-gt-mecanique.jpg`, `logo-gt-compact.jpg`), flyer et photos réelles de l'atelier.
- `contact.php` : alternative optionnelle pour hébergement PHP (OVH, o2switch, Ionos).

## Envoi des e-mails depuis le formulaire

Par défaut, le formulaire envoie les demandes vers `gt.mecaniqueauto@gmail.com` via **FormSubmit** (fonctionne sur n'importe quel hébergeur statique gratuit comme Netlify, Vercel, GitHub Pages, ou sur un hébergement classique).

1. **Première activation obligatoire** : une fois le site mis en ligne sur votre nom de domaine (en `https://`), envoyez un premier message de test depuis le formulaire. FormSubmit enverra un e-mail de confirmation sur `gt.mecaniqueauto@gmail.com` : cliquez une seule fois sur le lien d'activation, et tous les messages suivants arriveront directement dans votre boîte mail.
2. **Option PHP (OVH / o2switch / Ionos)** : si vous préférez envoyer les e-mails directement depuis votre propre serveur sans passer par FormSubmit, ouvrez `assets/js/main.js` et remplacez `CONTACT_ENDPOINT = FORMSUBMIT_ENDPOINT;` par `CONTACT_ENDPOINT = 'contact.php';` (et adaptez l'adresse `From` dans `contact.php` avec votre nom de domaine).

## Mise en ligne sur GitHub Pages

1. Créez un dépôt public sur GitHub (ex. `gt-mecanique-auto`).
2. Importez tous les fichiers du projet à la racine du dépôt (`index.html`, `mentions-legales.html` et le dossier `assets/`).
3. Dans **Settings → Pages**, sélectionnez **Deploy from a branch**, branche `main` et dossier `/ (root)`, puis enregistrez.
4. Une fois le site accessible en `https://...`, envoyez un premier message test depuis le formulaire : FormSubmit enverra un unique e-mail d'activation sur `gt.mecaniqueauto@gmail.com` à confirmer une fois.

## Personnalisation optionnelle

- Dans `index.html` : si vous souhaitez afficher vos **horaires précis** (ex. Lundi – Vendredi 8h30–12h / 14h–18h30), mettez à jour le bloc « Rendez-vous & accueil ».
