# Espace d’administration PAUME

Le tableau de bord est accessible à `/admin/`. La connexion utilise un cookie signé, HTTP-only, limité à 8 heures. Le navigateur ne conserve plus les informations de session dans `sessionStorage`.

## Préparation de la base de données

Avant d’utiliser la gestion des actualités, projets et médias, exécuter le script [`database/admin-content.sql`](../database/admin-content.sql) dans l’éditeur SQL Neon de la base utilisée par le déploiement. Cette migration crée la table `admin_content`.

## Configuration Vercel

La variable secrète `ADMIN_SESSION_SECRET` est configurée pour Production et Preview. Les routes d’administration utilisent aussi `DATABASE_URL`, déjà requis pour les comptes admin.

## Utilisation

1. Ouvrir `/admin/` et se connecter avec un compte présent dans `admin_users`.
2. Créer une actualité, un projet ou un média ; définir le statut Brouillon ou Publié.
3. Modifier ou supprimer un contenu depuis la liste du tableau de bord.

Les contenus sont stockés dans `admin_content`. La publication ne les ajoute pas encore automatiquement aux pages publiques existantes ; il faudra relier les pages publiques à cette API ou aux mêmes données lors d’une étape suivante.
