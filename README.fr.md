# Vérifier et réparer un STL

[English](README.md) · [Nederlands](README.nl.md) · [Deutsch](README.de.md) · [Français](README.fr.md)

Examinez localement la topologie d’un STL ASCII ou binaire. Supprimez les faces en double ou dégénérées et comparez les résultats avant et après correction.

## Tester un modèle connu

Utilisez Node.js 24. Sans argument, le programme crée un bloc de 40 × 20 × 10 mm en 12 triangles. Le volume attendu est de 8 000 mm³, sans arête libre.

```sh
npm ci
npm start
```

## Examiner ou nettoyer votre fichier

```sh
npm start -- input.stl
npm start -- input.stl cleaned.stl
```

Une erreur topologique donne le code de sortie 1. La deuxième commande revérifie le résultat avant de créer un STL binaire sans écraser un fichier existant. Limites de 20 Mio et 250 000 triangles. Le STL ne précise pas l’unité. Le programme suppose des millimètres.

Essayez le nettoyage pour les triangles en double ou les sommets répétés dans un triangle. Corrigez les arêtes libres et les parois manquantes dans la conception, puis réexportez. Vérifiez le nombre de composants.

Un résultat positif ne garantit pas les cotes. Comparez les dimensions et le volume au plan et vérifiez les détails critiques dans le trancheur. Certaines auto-intersections peuvent subsister. Pour un autre algorithme, utilisez [l’interface de réparation](stl-repair.ts).

## Tests en local

Après installation, lancez les tests à la racine du projet.

```sh
npm test
npm start
```

## Origine et documentation

Développé par [OmniTechs](https://omnitechs.nl/fr) aux Pays-Bas. [Consulter le guide](https://omnitechs.nl/fr/reparer-un-fichier-stl-le-modele-repare-correspond-il-toujours)

[Versions](https://github.com/omnitechs/stl-check-repair/releases) · [Contribuer](CONTRIBUTING.md) · [Citer ce logiciel](CITATION.cff) · [Licence MIT](LICENSE)
