# Configuration de Resend pour Dukaa

Dukaa utilise une fonction Supabase Edge nommée `notifier` pour envoyer les e-mails. La clé Resend reste exclusivement côté serveur : ne la placez jamais dans `js/config.js`, dans une page HTML ou dans GitHub.

## E-mails prévus

- **Bienvenue** : après la création de la boutique, à l'adresse e-mail du commerçant connecté.
- **Nouvelle commande** : lorsqu'une nouvelle commande est enregistrée, à l'adresse e-mail du commerçant propriétaire de la boutique.

Les notifications sont informatives : un échec d'envoi d'e-mail ne doit pas empêcher la création ou la réception d'une commande.

## 1. Préparer Resend

1. Créez/ouvrez votre compte sur https://resend.com/.
2. Dans **API Keys**, créez une clé dédiée à Dukaa.
3. Dans **Domains**, ajoutez votre domaine d'envoi et configurez les enregistrements DNS affichés par Resend.
4. Attendez que le domaine soit vérifié.
5. Choisissez une adresse d'expédition sur ce domaine, par exemple `Dukaa <notifications@votre-domaine.com>`.

Pour les tests initiaux, respectez les restrictions éventuelles du domaine de test Resend. Pour la production, utilisez un domaine vérifié.

## 2. Enregistrer les secrets dans Supabase

Dans le tableau de bord Supabase :

1. Ouvrez **Project → Edge Functions → Secrets** (le libellé peut varier selon l'interface).
2. Ajoutez ces deux secrets :
   - `RESEND_API_KEY` : votre clé API Resend.
   - `RESEND_FROM` : l'expéditeur vérifié, par exemple `Dukaa <notifications@votre-domaine.com>`.
3. Enregistrez les secrets.

Ne mettez pas ces valeurs dans un fichier du projet et ne les envoyez pas dans une conversation. Supabase fournit déjà à la fonction ses variables système `SUPABASE_URL`, `SUPABASE_ANON_KEY` et `SUPABASE_SERVICE_ROLE_KEY`.

### Variante avec Supabase CLI

Depuis la racine du dossier `dukaa`, après connexion au CLI et association au projet :

```bash
supabase login
supabase link --project-ref VOTRE_PROJECT_REF
supabase secrets set RESEND_API_KEY=VOTRE_NOUVELLE_CLE RESEND_FROM='Dukaa <notifications@votre-domaine.com>'
```

Remplacez les valeurs d'exemple directement dans votre terminal. Ne les inscrivez pas dans un fichier versionné.

## 3. Déployer la fonction

Depuis la racine du projet :

```bash
supabase functions deploy notifier
```

Le fichier `supabase/config.toml` conserve la vérification JWT activée. La fonction vérifie également l'utilisateur connecté et limite la recherche de commande à sa propre boutique.

## 4. Tester

1. Déployez le site Dukaa et configurez `js/config.js` avec l'URL Supabase et la clé publique.
2. Créez un compte commerçant et une boutique avec une adresse e-mail que vous pouvez consulter : un e-mail de bienvenue doit être tenté.
3. Connectez-vous à ce compte et créez une commande test dans sa boutique : un e-mail de nouvelle commande doit être tenté.
4. Vérifiez la rubrique **Emails / Logs** dans Resend si le message n'arrive pas.

## 5. En cas de problème

- `Resend non configuré` : vérifiez que `RESEND_API_KEY` et `RESEND_FROM` existent dans les secrets Supabase.
- Erreur d'expéditeur : vérifiez que le domaine de `RESEND_FROM` est validé dans Resend.
- `401` : reconnectez-vous à Dukaa ; la fonction exige une session utilisateur valide.
- Aucun e-mail de commande : vérifiez que la fonction est déployée et que l'abonnement Realtime sur la table `commandes` est actif.

## Sécurité

- Si une clé API a déjà été copiée dans une conversation, un dépôt ou un fichier partagé, révoquez-la dans Resend et créez-en une nouvelle.
- Ne publiez jamais `RESEND_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY` ou un mot de passe.
- La clé Supabase publique peut être utilisée dans le navigateur ; les clés secrètes restent côté serveur.
