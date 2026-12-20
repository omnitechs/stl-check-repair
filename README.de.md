# STL prüfen und reparieren

[English](README.md) · [Nederlands](README.nl.md) · [Deutsch](README.de.md) · [Français](README.fr.md)

Prüfe die Topologie von ASCII- und Binär-STL lokal. Entferne doppelte oder entartete Flächen und vergleiche die Befunde vor und nach der Bereinigung.

## Ein bekanntes Modell prüfen

Nutze Node.js 24. Ohne Argumente entsteht ein Quader mit 40 × 20 × 10 mm und 12 Dreiecken. Erwarte 8.000 mm³ und keine offenen Kanten.

```sh
npm ci
npm start
```

## Eigene Datei prüfen oder bereinigen

```sh
npm start -- input.stl
npm start -- input.stl cleaned.stl
```

Bei Topologiefehlern ist der Rückgabewert 1. Der zweite Befehl schreibt erst nach erneuter Prüfung eine neue binäre STL und überschreibt keine Datei. Höchstens 20 MiB und 250.000 Dreiecke. STL enthält keine Einheit. Hier gelten Millimeter.

Bei doppelten Dreiecken oder wiederholten Eckpunkten im selben Dreieck hilft oft die Bereinigung. Korrigiere offene Kanten und fehlende Wände im Entwurf und exportiere erneut. Prüfe die Anzahl der Einzelteile.

Eine bestandene Prüfung garantiert keine Maßhaltigkeit. Vergleiche Außenmaße und Volumen mit dem Entwurf und prüfe kritische Details im Slicer. Manche Selbstüberschneidungen bleiben unerkannt. Andere Verfahren können die [Reparaturschnittstelle](stl-repair.ts) nutzen.

## Lokal testen

Führe die Tests nach der Installation im Projektverzeichnis aus.

```sh
npm test
npm start
```

## Herkunft und Dokumentation

Entwickelt von [OmniTechs](https://omnitechs.nl/de) in den Niederlanden. [Zum Leitfaden](https://omnitechs.nl/de/stl-reparatur-pruefen-entspricht-das-reparierte-modell-noch-dem)

[Versionen](https://github.com/omnitechs/stl-check-repair/releases) · [Mitmachen](CONTRIBUTING.md) · [Zitieren](CITATION.cff) · [MIT-Lizenz](LICENSE)
