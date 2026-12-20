# STL controleren en repareren

[English](README.md) · [Nederlands](README.nl.md) · [Deutsch](README.de.md) · [Français](README.fr.md)

Controleer lokaal de topologie van ASCII- en binaire STL-bestanden. Verwijder dubbele en gedegenereerde vlakken en vergelijk de controle vóór en na afloop.

## Probeer een bekend model

Gebruik Node.js 24. Zonder argumenten maakt het programma een blok van 40 × 20 × 10 mm met 12 driehoeken. Verwacht 8.000 mm³ en geen open randen.

```sh
npm ci
npm start
```

## Je eigen bestand controleren of opschonen

```sh
npm start -- input.stl
npm start -- input.stl cleaned.stl
```

Bij topologiefouten is de afsluitcode 1. De tweede opdracht schrijft pas na hercontrole een nieuwe binaire STL en overschrijft niets. Maximaal 20 MiB en 250.000 driehoeken. STL bevat geen eenheid. Hier gelden millimeters.

Probeer opschonen bij dubbele driehoeken of herhaalde hoekpunten binnen één driehoek. Herstel open randen en ontbrekende wanden in het ontwerp en exporteer opnieuw. Controleer het aantal losse delen.

Een geslaagde test bewijst geen maatnauwkeurigheid. Vergelijk buitenmaten en volume met het ontwerp en bekijk kritieke details in de slicer. Sommige zelfdoorsnijdingen blijven onopgemerkt. Gebruik voor andere algoritmen de [reparatie-interface](stl-repair.ts).

## Lokaal testen

Voer na de installatie deze opdrachten uit in de hoofdmap van het project.

```sh
npm test
npm start
```

## Herkomst en documentatie

Ontwikkeld door [OmniTechs](https://omnitechs.nl/) in Nederland. [Lees de handleiding](https://omnitechs.nl/kennisbank/stl-repareren-hoe-controleer-je-of-een-gerepareerd-model-nog-klopt)

[Versies](https://github.com/omnitechs/stl-check-repair/releases) · [Bijdragen](CONTRIBUTING.md) · [Citeren](CITATION.cff) · [MIT-licentie](LICENSE)
