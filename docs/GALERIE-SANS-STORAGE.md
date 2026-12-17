# Galerie ESIVO sans Firebase Storage

La galerie utilise uniquement Firestore et reste compatible avec l'offre gratuite Firebase Spark.

## Fonctionnement
- Les documents sont enregistrés dans la collection `galerie_photos`.
- Les champs existants sont conservés : `equipe`, `caption`, `url`, `createdAt`, `createdBy` et `originalName`.
- `url` contient une image JPEG compressée en Data URL.
- L'image est redimensionnée et compressée dans le navigateur, avec une limite de 340 000 caractères pour rester largement sous la limite Firestore de 1 Mio par document.
- Les règles Firestore existantes doivent autoriser la lecture publique et réserver les écritures aux administrateurs via `isAdmin()`.
- La suppression retire le document Firestore, qui contient également l'image.

## Limites à connaître
- Firestore a des quotas gratuits. Le volume de photos et leur consultation consomment le stockage, les lectures et le trafic Firestore.
- Une image compressée est limitée à environ 340 Ko. Une photo très détaillée qui dépasse encore cette limite après compression est refusée.
- Les anciennes photos dont le champ `url` pointe vers Firebase Storage continuent d'être affichées tant que leur URL est valide. Cette version ne tente pas de supprimer les anciens fichiers Storage.
- Aucune modification des règles Firestore n'est requise si le bloc `galerie_photos` publié autorise déjà `read: if true` et `write: if isAdmin()`.

## Contrôles à effectuer après fusion
1. Ouvrir la galerie publique et vérifier les albums existants.
2. Avec le compte administrateur, publier une photo de test dans une équipe.
3. Vérifier son affichage public, puis la supprimer depuis l'administration.
4. Vérifier dans Firestore que le document de test est bien créé puis supprimé.
