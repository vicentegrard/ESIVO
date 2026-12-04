# Feuille de route — Améliorations du site ESIVO

Suivi des modifications : branche principale `main` après validation.

Cette liste sert de suivi des corrections. Une tâche est cochée uniquement après modification et vérification. Les changements restent sur la branche de travail tant qu'ils ne sont pas explicitement validés pour publication.

## 1. Corriger les bugs et anomalies

- [x] Corriger la double boucle de mise à jour des badges de notification dans `index.html`.
- [x] Corriger la lecture des horaires dans les pronostics : accepter `HH:MM`, `HHhMM` et les espaces autour du séparateur, avec validation des heures/minutes.
- [x] Renforcer la validation des résultats de type plateau.
- [x] Nettoyer les déclarations de fonctions redondantes : suppression de l'ancienne déclaration `enregistrerNotificationAdmin()` dans `index.html`.

## 2. Améliorer les performances

- [ ] Ajouter une pagination réelle aux commentaires : chargement par lots de 10 avec curseur Firestore et bouton « Charger plus » (validation en conditions réelles à effectuer).
- [ ] Optimiser le chargement de l'annuaire.
- [ ] Éviter de charger inutilement toutes les rencontres et tous les pronostics à l'ouverture d'un profil public.
- [ ] Optimiser le chargement du calendrier.
- [ ] Prévoir le dépassement de la limite des lots d'écritures Firestore pour les pronostics.

## 3. Améliorer la structure technique

- [ ] Réduire les répétitions CSS des championnats.
- [ ] Alléger progressivement le fichier `index.html`.
- [ ] Améliorer la gestion des photos de profil.
- [ ] Renforcer la robustesse des notifications et du stockage local.

## 4. Vérifications finales

- [ ] Vérifier l'affichage sur ordinateur, tablette et mobile.
- [ ] Tester les formulaires d'administration.
- [ ] Vérifier les interactions et les profils publics.
- [ ] Effectuer une dernière vérification des fonctionnalités.

## Règles de travail

- Avancer une tâche à la fois, dans l'ordre de la liste.
- Pour chaque tâche : identifier le problème, effectuer la correction, vérifier le résultat, puis cocher la tâche.
- Ne pas modifier ni publier sur `main` sans validation explicite.
