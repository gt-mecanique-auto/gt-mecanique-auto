# Site web — GT Mécanique Auto

Site vitrine de GT Mécanique Auto (ZA de l'Espérance — Le Lion d'Or, 14370 Méry-Bissières-en-Auge).

## Fichiers principaux

- `index.html` : pages et formulaire de demande de devis.
- `assets/css/styles.css` : styles du site.
- `assets/js/main.js` : interactions et envoi du formulaire.
- `supabase/functions/nouvelle-demande/index.ts` : source suivie de la fonction Edge qui enregistre les demandes et déclenche les notifications.
- `contact.php` : ancienne alternative d'envoi par e-mail ; le formulaire actuel ne l'appelle pas.
- `mentions-legales.html` : mentions légales et politique de confidentialité.
- `assets/img/` : logo, flyer et photos de l'atelier.

## Demandes et notifications

Le formulaire envoie les demandes à la fonction Supabase `nouvelle-demande`. Celle-ci enregistre la demande dans `public.demandes`, puis transmet une notification Firebase Cloud Messaging aux appareils enregistrés dans `public.appareils_notifications`.

Les notifications Web utilisent le lien vers le tableau de bord admin et une notification Web Push affichable lorsque l'onglet est fermé. Les notifications Android utilisent un payload de notification système pour rester visibles lorsque l'application est en arrière-plan. Les utilisateurs doivent avoir accordé l'autorisation sur leur appareil.

La fonction est hébergée dans le projet Supabase existant de GT Mécanique Auto. Les identifiants de service Firebase et les clés privilégiées Supabase doivent rester dans les secrets de la fonction ; ne jamais les ajouter à ce dépôt.

## Mise en ligne du site

Le site principal est publié depuis la branche `main` via GitHub Pages. La fonction Supabase est déployée séparément dans le projet existant ; une modification du fichier source dans ce dépôt ne la déploie pas automatiquement.

