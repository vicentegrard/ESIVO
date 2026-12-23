# Verrouillage des pronostics — déploiement Firestore

## Objectif

Un membre peut créer, modifier et supprimer son pronostic avant le coup d'envoi. À partir du coup d'envoi, son document individuel devient immuable pour le membre, y compris sa suppression. Un administrateur conserve la possibilité de le supprimer. Cette protection doit être appliquée par les règles Firestore : le verrouillage de l'interface seule ne suffit pas.

Le site ESIVO reste hébergé sur GitHub Pages et Firebase reste sur le forfait gratuit. Cette évolution n'ajoute aucun service payant, aucune Cloud Function et aucune modification de facturation.

## Règle de suppression à publier dans Firebase Console

Dans le bloc existant :

```javascript
match /pronostics/{matchId} {
  match /participants/{uid} {
    // ...
  }
}
```

Vérifier que les fonctions `matchPronostic()` et `estProprietaire()` sont définies dans le bloc `participants`, puis utiliser cette règle de suppression :

```javascript
allow delete: if isAdmin()
  || (
    estProprietaire()
    && exists(/databases/$(database)/documents/pronostics/$(matchId))
    && matchPronostic().kickoffAt is timestamp
    && matchPronostic().kickoffAt > request.time
  );
```

Cette règle signifie :
- avant le coup d'envoi, le propriétaire peut supprimer son propre pronostic ;
- à partir du coup d'envoi, le propriétaire ne peut plus le supprimer ;
- un administrateur peut supprimer un pronostic même après le coup d'envoi.

Conserver les règles de création et de modification qui imposent également le verrouillage à partir de `kickoffAt`. Ne pas remplacer le fichier complet des règles par cet extrait.

## Suppression de compte

Le navigateur ne peut pas distinguer de manière fiable une suppression de compte d'une suppression opportuniste d'un pronostic après le coup d'envoi. Autoriser une exception déclarée par le client (un simple marqueur Firestore) serait contournable.

Le code du site effectue donc un contrôle préalable :
- il recense les pronostics du membre avant de supprimer ses réactions, commentaires ou documents personnels ;
- si un pronostic est commencé, ou si sa date de coup d'envoi est absente ou invalide, la procédure s'arrête sans supprimer de donnée ;
- l'administration doit supprimer manuellement le ou les pronostics verrouillés ;
- le membre peut ensuite relancer la suppression de son compte.

Les pronostics des rencontres futures restent supprimables pendant la procédure normale. Les documents de points et de classement du membre peuvent également être supprimés par leur propriétaire dans le cadre du nettoyage du compte ; leurs créations et modifications restent réservées aux administrateurs.

## Cohérence documentaire

La politique complète de suppression des données personnelles, y compris les profils, commentaires, réactions, pronostics, points et classement, est décrite dans `docs/suppression-compte-firestore.md`.

L'extrait de règles dédié au jeu des pronostics se trouve dans `pronostics-firestore-rules.txt`. Les trois documents doivent rester cohérents sur les points suivants :
- propriétaire : suppression de son pronostic uniquement avant `kickoffAt` ;
- administrateur : suppression autorisée même après `kickoffAt` ;
- points et classement : création/modification réservées aux administrateurs, suppression du document personnel autorisée à son propriétaire.

## Vérifications à effectuer avant publication

1. Un membre peut créer, modifier et supprimer son pronostic avant le coup d'envoi.
2. À l'heure du coup d'envoi, une suppression directe via le SDK Firestore est refusée par les règles.
3. Une modification directe après le coup d'envoi reste refusée par les règles existantes.
4. L'administration peut supprimer un pronostic verrouillé.
5. Une suppression de compte avec au moins un pronostic verrouillé s'arrête avant toute suppression de réaction, commentaire ou profil.
6. Une suppression de compte sans pronostic verrouillé suit son parcours normal.
7. Le propriétaire peut supprimer uniquement ses propres documents de points et de classement.
8. Le calcul des points et le classement restent inchangés.

## Limites de validation

Cette documentation harmonise la politique attendue. Elle ne publie pas les règles Firestore et ne prouve pas que le projet Firebase réel utilise déjà ces règles. La publication doit être faite séparément dans Firebase Console après comparaison avec les blocs actuellement en production. Aucun changement de forfait ni de facturation n'est requis.
