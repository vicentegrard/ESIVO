# Suppression de compte — règles Firestore à publier manuellement

Ce document accompagne le bouton de suppression ajouté à « Mon compte ».

**Important :** ces règles ne sont pas déployées par le code du site ni par cette PR. Les règles Firestore actuelles sont gérées séparément dans Firebase Console. Après vérification, intégrer uniquement les changements ci-dessous aux blocs existants, puis publier l'ensemble des règles.

Le principe est strict : un membre ne peut supprimer que les documents dont il est propriétaire. Les droits administrateur existants sont conservés. Ne pas modifier les règles de validation du statut `licencie-esivo`.

## 1. Profils et demande de statut

Dans chacun des blocs correspondants, remplacer le refus de suppression par la règle propriétaire :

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

Conserver sans changement toutes les règles de lecture, création et modification de ces blocs, notamment les validations de statut et les contrôles de synchronisation des profils.

## 2. Commentaires

Dans `match /commentaires/{commentaireId}`, remplacer :

```javascript
allow delete: if isAdmin();
```

par :

```javascript
allow delete: if isAdmin()
  || (request.auth != null && resource.data.uid == request.auth.uid);
```

Cela autorise un membre à supprimer uniquement ses propres commentaires, tout en conservant le droit des administrateurs.

## 3. Réactions aux commentaires

Dans `match /commentaires/{commentaireId}/reactions/{uid}`, remplacer la règle de suppression par :

```javascript
allow delete: if request.auth != null
  && (
    request.auth.uid == uid
    || get(
      /databases/$(database)/documents/commentaires/$(commentaireId)
    ).data.uid == request.auth.uid
  );
```

Le membre peut ainsi supprimer ses propres réactions partout, ainsi que les réactions attachées à ses propres commentaires. Les règles de lecture, création et modification des réactions restent inchangées.

## 4. Pronostics individuels

Dans `match /pronostics/{matchId}/participants/{uid}`, remplacer :

```javascript
allow delete: if false;
```

par :

```javascript
allow delete: if estProprietaire();
```

Ne pas modifier le bloc parent `match /pronostics/{matchId}` : les fiches des rencontres, les cotes et leurs métadonnées doivent rester intactes.

## 5. Points et classement personnels

Dans `match /pronostics_points/{uid}`, remplacer :

```javascript
allow write: if isAdmin();
```

par :

```javascript
allow create, update: if isAdmin();
allow delete: if isAdmin()
  || (request.auth != null && request.auth.uid == uid);
```

Dans `match /pronostics_classement/{uid}`, remplacer également :

```javascript
allow write: if isAdmin();
```

par :

```javascript
allow create, update: if isAdmin();
allow delete: if isAdmin()
  || (request.auth != null && request.auth.uid == uid);
```

## Ordre du nettoyage effectué par le site

1. Réactions déposées par le membre.
2. Réactions liées à ses commentaires, puis ses commentaires.
3. Ses documents `participants/{uid}` sous chaque fiche de pronostic.
4. Ses documents de points, de classement, de demande de statut et ses profils.
5. Son compte Firebase Authentication, en dernier.

Les documents parents `pronostics/{matchId}`, les rencontres, les résultats, les notifications et les données des autres membres ne sont pas supprimés.

Si une étape Firestore échoue, le compte Firebase Authentication n'est pas supprimé. Le membre peut corriger la cause et relancer le nettoyage. Le processus est conçu pour pouvoir être relancé sans effacer les données d'autres personnes.
