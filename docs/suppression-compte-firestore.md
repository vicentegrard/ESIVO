# Suppression de compte — règles Firestore à publier manuellement

Ce document décrit les autorisations nécessaires au nettoyage des données personnelles avant la suppression du compte Firebase Authentication.

**Important :** ces règles ne sont pas déployées par le code du site ni par cette documentation. Elles doivent être intégrées aux blocs existants dans Firebase Console, puis publiées manuellement. Ne remplace pas l'ensemble des règles du projet par les seuls extraits ci-dessous. Firestore cumule les autorisations : il faut remplacer les anciennes permissions correspondantes et vérifier qu'aucune règle plus large ne permet de contourner ces restrictions.

## Principes

- Un membre peut supprimer uniquement ses propres données personnelles.
- Les droits administrateur existants sont conservés.
- Un membre peut supprimer son pronostic uniquement avant le coup d'envoi officiel.
- Après le coup d'envoi, le pronostic est verrouillé : seul un administrateur peut le supprimer.
- Les documents parents `pronostics/{matchId}`, les rencontres, les résultats, les notifications et les données des autres membres ne sont pas supprimés.
- Ne pas modifier les règles de validation du statut `licencie-esivo`.

## 1. Profils et demande de statut

Dans chacun des blocs correspondants, autoriser la suppression par le propriétaire :

```javascript
// match /membres/{uid}
allow delete: if request.auth != null && request.auth.uid == uid;

// match /profils_publics/{uid}
allow delete: if request.auth != null && request.auth.uid == uid;

// match /annuaire_public/{uid}
allow delete: if request.auth != null && request.auth.uid == uid;

// match /demandes_statut_membres/{uid}
allow delete: if request.auth != null && request.auth.uid == uid;
```

Conserver sans changement les règles de lecture, création et modification de ces blocs, notamment les validations de statut et les contrôles de synchronisation des profils.

## 2. Commentaires

Dans `match /commentaires/{commentaireId}`, autoriser l'administrateur ou l'auteur du commentaire :

```javascript
allow delete: if isAdmin()
  || (request.auth != null && resource.data.uid == request.auth.uid);
```

## 3. Réactions aux commentaires

Dans `match /commentaires/{commentaireId}/reactions/{uid}`, autoriser le membre à supprimer sa propre réaction ou une réaction attachée à son propre commentaire :

```javascript
allow delete: if request.auth != null
  && (
    request.auth.uid == uid
    || get(
      /databases/$(database)/documents/commentaires/$(commentaireId)
    ).data.uid == request.auth.uid
  );
```

Conserver les autres règles de lecture, création et modification des réactions.

## 4. Pronostics individuels

Dans `match /pronostics/{matchId}/participants/{uid}`, utiliser les fonctions `matchPronostic()` et `estProprietaire()` définies dans ce bloc, puis appliquer exactement cette règle :

```javascript
allow delete: if isAdmin()
  || (
    estProprietaire()
    && exists(/databases/$(database)/documents/pronostics/$(matchId))
    && matchPronostic().kickoffAt is timestamp
    && matchPronostic().kickoffAt > request.time
  );
```

Le propriétaire ne peut donc supprimer son pronostic que si la fiche parent existe, contient une date `kickoffAt` valide et que le coup d'envoi est encore dans le futur. Après le coup d'envoi, seul un administrateur peut effectuer la suppression. Les règles de création et de modification doivent également continuer à interdire les changements après le coup d'envoi.

## 5. Points et classement personnels

Dans `match /pronostics_points/{uid}`, séparer les écritures administrateur de la suppression du document personnel :

```javascript
allow create, update: if isAdmin();
allow delete: if isAdmin()
  || (request.auth != null && request.auth.uid == uid);
```

Dans `match /pronostics_classement/{uid}`, appliquer la même séparation :

```javascript
allow create, update: if isAdmin();
allow delete: if isAdmin()
  || (request.auth != null && request.auth.uid == uid);
```

La lecture reste privée au propriétaire et aux administrateurs pour `pronostics_points`, et publique pour `pronostics_classement`, conformément aux règles déjà en place.

## Ordre du nettoyage effectué par le site

1. Vérification préalable de tous les pronostics du membre.
2. Si un pronostic est commencé, ou si son coup d'envoi est absent/invalide, arrêt de la procédure avant toute suppression.
3. Suppression des réactions déposées par le membre et des réactions liées à ses commentaires, puis de ses commentaires.
4. Suppression de ses pronostics encore modifiables, puis de ses documents de points, de classement, de demande de statut et de ses profils.
5. Suppression du compte Firebase Authentication en dernier.

Si une étape Firestore échoue, le compte Firebase Authentication n'est pas supprimé. Le membre peut corriger la cause et relancer le nettoyage. Le contrôle préalable évite de commencer le nettoyage lorsqu'un pronostic verrouillé nécessite d'abord une intervention administrative.

## Vérifications avant publication

- Un membre peut supprimer uniquement ses propres profils, commentaires et réactions.
- Un membre peut supprimer son propre pronostic avant le coup d'envoi.
- Un membre ne peut pas supprimer son pronostic à partir du coup d'envoi.
- Un administrateur peut supprimer un pronostic verrouillé.
- Le membre peut supprimer ses propres documents de points et de classement, mais pas ceux d'un autre membre.
- Les écritures de points et de classement restent réservées aux administrateurs.
- Une suppression de compte avec au moins un pronostic verrouillé s'arrête avant toute suppression de réaction, commentaire ou profil.
- Une suppression de compte sans pronostic verrouillé suit son parcours normal.

**Limite de validation :** ces extraits décrivent la politique attendue, mais ils ne remplacent pas une vérification des règles actuellement publiées ni un test avec l'émulateur Firestore ou le projet Firebase réel.