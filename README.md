# Dukaa — kit de démarrage

Dukaa permet à un commerçant de créer une vitrine, d'ajouter des produits, de recevoir les commandes dans son espace et de les transmettre sur WhatsApp.

## Contenu

- `index.html` : page de présentation.
- `app.html` : inscription, connexion et espace commerçant.
- `boutique.html` : vitrine publique d'un commerce (`?shop=slug`).
- `js/config.js` : URL Supabase et clé publique à compléter après la connexion.
- `supabase/migrations/001_dukaa.sql` : tables, règles RLS, fonction sécurisée de commande et bucket Storage.
- `supabase/functions/notifier/index.ts` : fonction Edge pour les e-mails Resend.
- `supabase/config.toml` : configuration de sécurité de la fonction (`verify_jwt = true`).
- `RESEND_SETUP.md` : guide de configuration, déploiement et test de Resend.
- `assets/` : styles et icône provisoire Dukaa.

## 1. Connexion Supabase — à faire ensemble

1. Créez un projet Supabase nommé `dukaa`.
2. Ouvrez **SQL Editor → New query**.
3. Copiez le contenu de `supabase/migrations/001_dukaa.sql`, puis cliquez sur **Run**.
4. Dans **Project Settings → API**, copiez l'URL du projet et la clé publique `sb_publishable_...`.
5. Collez ces deux valeurs dans `js/config.js`.

Ne partagez jamais le mot de passe PostgreSQL, la clé `service_role` ou une clé secrète. La clé publique est prévue pour le navigateur ; la sécurité repose sur les politiques RLS et les fonctions SQL.

## 2. Authentification

Dans **Authentication → URL Configuration**, après le déploiement :
- Site URL : URL du site Vercel.
- Redirect URLs : ajoutez `https://VOTRE-DOMAINE/app.html` et l'URL de prévisualisation locale si nécessaire.

Pour faciliter le premier test, vous pouvez désactiver temporairement la confirmation d'e-mail dans **Authentication → Providers → Email**. Réactivez-la avant l'ouverture publique.

## 3. Lancement local

Servez le dossier avec un serveur HTTP local (par exemple l'extension Live Server de VS Code). Ouvrir directement les fichiers en `file://` peut empêcher certaines fonctions d'authentification.

## 4. Déploiement

1. Créez un dépôt GitHub privé nommé `dukaa`.
2. Ajoutez tous les fichiers de ce dossier.
3. Importez le dépôt dans Vercel, sans commande de build et avec `.` comme répertoire de sortie.
4. Ajoutez l'URL Vercel dans la configuration d'authentification Supabase.

## 5. Fonction e-mail Resend

L'intégration Resend est préparée dans `supabase/functions/notifier/index.ts`. Elle prévoit un e-mail de bienvenue après création de la boutique et une notification lors d'une nouvelle commande. Les appels sont déjà prévus dans `js/app.js`.

Pour configurer les secrets, vérifier le domaine, déployer et tester la fonction, suivez le guide **`RESEND_SETUP.md`**. Les secrets `RESEND_API_KEY` et `RESEND_FROM` doivent être enregistrés dans Supabase, jamais dans les fichiers HTML/JavaScript du navigateur. La fonction exige un JWT valide et ne récupère que les commandes de la boutique du commerçant connecté. Un échec d'e-mail ne bloque pas les commandes.

## 6. Modèle commercial et limites à finaliser

Le produit prévoit 14 jours d'essai puis 10 000 F par mois. Le bouton de paiement d'abonnement reste volontairement désactivé tant que le prestataire, le compte marchand et le flux de confirmation ne sont pas choisis. Dukaa n'encaisse pas l'argent des clients des boutiques.

## 7. Contrôles de sécurité à effectuer

- Tester avec deux comptes commerçants distincts.
- Vérifier que chaque compte ne voit que ses propres commandes et produits.
- Vérifier l'accès public uniquement aux boutiques et produits actifs.
- Ne jamais committer une clé secrète.
- Activer les conseillers Security Advisor et Performance Advisor dans Supabase après exécution de la migration.

## Notes

- Le logo fourni dans le brief n'était pas présent comme fichier image dans les pièces accessibles. `assets/dukaa-logo.svg` est donc une icône provisoire, à remplacer par le logo officiel lorsqu'il sera fourni.
- Le prix est stocké en entier dans la devise choisie. Les frais et modalités de livraison sont confirmés avec le commerçant sur WhatsApp, car ils varient selon la boutique.
- L'essai est contrôlé par la base au moment de la commande. Le renouvellement et l'activation automatique de l'abonnement nécessitent l'intégration ultérieure d'un prestataire de paiement.
