# Sofno Menu : Phase 1 (extraction IA)

## Fichiers
Créer : `supabase/migrations/001_phase1.sql`, `lib/menu-schema.ts`, `lib/slug.ts`, `lib/ai/extract-menu.ts`,
`lib/supabase/server.ts`, `lib/supabase/client.ts`, `middleware.ts`, `app/api/extract-menu/route.ts`,
`app/api/menus/route.ts`, `app/signup/page.tsx`, `app/onboarding/page.tsx`, `components/OnboardingFlow.tsx`, `.env.example`.
Modifier : `app/globals.css` (variables de couleurs de la plateforme).

## Installation
```bash
npx create-next-app@latest sofnomenu --typescript --tailwind --app --src-dir=false --import-alias "@/*"
cd sofnomenu
npm i @supabase/supabase-js @supabase/ssr @anthropic-ai/sdk zod
# copier les fichiers de ce dossier par-dessus le projet
cp .env.example .env.local   # puis remplir les 3 clés
```
Supabase : exécuter les fichiers de `supabase/migrations/` dans l'ordre (001 à 009) dans l'éditeur SQL, ou `supabase db push`.
En développement, désactiver « Confirm email » dans Authentication > Providers > Email.
Lancer : `npm run dev`, puis ouvrir `/signup`.

## Tests
1. Inscription : vérifier qu'une ligne `subscriptions` est créée avec `status = trialing` et 14 jours.
2. Photo nette d'un vrai menu : les catégories, plats et prix s'affichent, la couleur est proposée.
3. Photo floue ou image sans menu : message « Photo trop floue ou illisible » (422).
4. Fichier de plus de 5 Mo : message de poids (413). Fichier PDF renommé en .png : refusé (415).
5. Corriger quelques plats, publier : le slug s'affiche, les lignes existent dans `restaurants`, `categories`, `items`.
6. Créer un second menu avec le même compte : refusé par la base (« Votre essai inclut un seul menu »).
7. Même nom de restaurant avec un autre compte : le slug reçoit un suffixe.
8. Mettre `trial_ends_at` dans le passé : l'analyse et la publication renvoient 403.
9. 11 analyses en une heure : la 11e renvoie 429.
10. RLS : avec le compte B, `select * from restaurants` ne renvoie pas les menus non publiés du compte A, et un `update` sur le menu de A ne modifie rien.

## Points de sécurité
- Clé Anthropic uniquement côté serveur, jamais exposée au navigateur.
- Réponse de l'IA validée par Zod avant tout enregistrement, texte du menu traité comme donnée.
- Limite d'un menu et essai expiré appliqués par trigger SQL, pas seulement dans l'interface.
- Logos : bucket limité à 1 Mo, images seulement, dossier par utilisateur, URL vérifiée côté serveur.

## Inscription avec Google (Gmail)
Fichiers : `components/GoogleButton.tsx`, `app/auth/callback/route.ts`, `app/signup/page.tsx` (bouton ajouté au-dessus du formulaire).

Réglages à faire une fois :
1. Google Cloud Console : créer un projet, configurer l'écran de consentement OAuth, puis créer un identifiant « ID client OAuth » de type Application Web.
2. Dans cet identifiant, ajouter comme URI de redirection autorisée : `https://<ref-du-projet>.supabase.co/auth/v1/callback` (l'adresse exacte est affichée dans Supabase, page du fournisseur Google).
3. Supabase > Authentication > Providers > Google : activer, coller l'ID client et le secret client.
4. Supabase > Authentication > URL Configuration : mettre l'adresse du site (Site URL) et ajouter `http://localhost:3000/**` et `https://ton-domaine/**` dans les Redirect URLs.

Tests : cliquer sur « Continuer avec Google » ; on revient sur `/onboarding` connecté ; une ligne `subscriptions` (essai de 14 jours) est créée automatiquement par le trigger SQL, comme pour l'inscription par email. Le secret client Google ne va jamais dans le code : il reste dans Supabase.

## 10 modèles de design
Fichiers : `lib/templates.ts` (les 10 modèles) et `supabase/migrations/002_templates.sql` (colonne `restaurants.template_id`, valeurs t1 à t10, `t1` par défaut).
Le client choisit son modèle à la création du menu et peut le changer dans l'admin. La page publique `/{slug}` lit `template_id`, applique les couleurs, les polices et la mise en page du modèle, puis remplace la couleur d'accent par `primary_color` si le restaurateur a choisi « utiliser la couleur détectée sur mon menu ».

## 30 modèles, catégories et promotions
- `lib/templates.ts` : les 30 modèles (10 mises en page : list, grid, compact, hero, mag, polaroid, board, tiles, cover, receipt).
- `supabase/migrations/003_promotions_templates30.sql` : accepte les modèles t1 à t30 et crée la table `promotions` (pourcentage, prix fixe ou bannière ; portée : tout le menu, une catégorie ou des plats ; date de fin facultative ; sécurité par restaurateur).
- Catégories : les tables `categories` et `items` existent déjà. L'admin ajoute, renomme, réordonne et supprime les catégories, et change la catégorie d'un plat.
- Prix affiché = meilleur prix parmi les promotions actives (le prix barré garde l'ancien prix). Le total de la commande utilise le prix promo.

## Activation par code (Gmail) et téléphone unique
1. Exécuter `004_phone_templates54.sql`.
2. Compte Google : activer la validation en 2 étapes, puis créer un « mot de passe d'application ».
3. Supabase > Authentication > SMTP : host `smtp.gmail.com`, port 465, user = votre Gmail, mot de passe d'application.
4. Providers > Email : activer « Confirm email » (aussi en développement), longueur OTP = 6.
5. Email Templates > Confirm signup : `<p>Votre code d'activation : <b>{{ .Token }}</b></p>`.

Le numéro est unique mais non vérifié par SMS. Gmail limite le volume d'envoi : prévoir un service d'email dédié en production.
