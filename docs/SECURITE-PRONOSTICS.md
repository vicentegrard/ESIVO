# Verrouillage des pronostics — déploiement Firestore

## Objectif

Un membre peut modifier ou supprimer son pronostic avant le coup d'envoi. À partir du coup d'envoi, son document individuel devient immuable, y compris sa suppression. Cette protection doit être appliquée par les règles Firestore : le verrouillage de l'interface seule ne suffit pas.

Le site ESIVO reste hébergé sur GitHub Pages et Firebase reste sur le forfait gratuit. Cette évolution n'ajoute aucun service payant, aucune Cloud Function et aucune modification de facturation.

## Modification à effectuer dans la console Firebase

Dans le bloc existant :

```javascript
match /pronostics/{matchId} {
  match /participants/{uid} {
    // ...
  }
}
```

Remplacer la règle de suppression propriétaire actuelle :

```javascript
allow delete: if estProprietaire();
```

par :

```javascript
allow delete: if isAdmin()
  || (
    estProprietaire()
    && get(/databases/$(database)/documents/pronostics/$(matchId)).data.kickoffAt is timestamp
    && get(/databases/$(database)/documents/pronostics/$(matchId)).data.kickoffAt > request.time
  );
```

Conserver les autres règles du bloc sans modification. La branche administrateur permet à l'administration de nettoyer un pronostic verrouillé à la demande d'un membre ou lors d'une opération de gestion déjà autorisée. La branche propriétaire n'autorise la suppression que si le document parent contient une date de coup d'envoi valide encore dans le futur.

Avant publication, vérifier que les noms du bloc correspondent bien à ceux du fichier de règles actuellement publié. Ne pas remplacer le fichier complet à partir de cet extrait.

## Suppression de compte

Le navigateur ne peut pas distinguer de manière fiable une suppression de compte d'une suppression opportuniste d'un pronostic après le coup d'envoi. Autoriser une exception déclarée par le client (un simple marqueur Firestore) serait contournable.

La PR ajoute donc un contrôle préalable dans `index.html` :
- il recense les pronostics du membre avant de supprimer ses réactions, commentaires ou documents personnels ;
- si un pronostic est commencé, ou si sa date de coup d'envoi est absente/invalide, la procédure s'arrête sans supprimer de donnée ;
- l'administration doit supprimer manuellement le ou les pronostics verrouillés ;
- le membre peut ensuite relancer la suppression de son compte.

Les pronostics des rencontres futures restent supprimables pendant la procédure normale.

## Vérifications à effectuer

1. Un membre peut créer, modifier et supprimer son pronostic avant le coup d'envoi.
2. À l'heure du coup d'envoi, une suppression directe via le SDK Firestore est refusée par les règles.
3. Une modification directe après le coup d'envoi reste refusée par les règles existantes.
4. L'administration peut supprimer un pronostic verrouillé.
5. Une suppression de compte avec au moins un pronostic verrouillé s'arrête avant toute suppression de réaction, commentaire ou profil.
6. Une suppression de compte sans pronostic verrouillé suit son parcours normal.
7. Le calcul des points et le classement restent inchangés.

## Limites de validation

La PR modifie le code du site et documente le changement de règles à publier séparément dans Firebase Console. Elle ne publie pas les règles Firestore et ne peut pas les tester contre le projet Firebase réel depuis GitHub. Aucun changement de forfait ni de facturation n'est requis.
