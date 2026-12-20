# STL check and repair

[English](README.md) · [Nederlands](README.nl.md) · [Deutsch](README.de.md) · [Français](README.fr.md)

Inspect ASCII or binary STL topology locally and remove duplicate or collapsed faces with before and after checks.



## Inspect a known model

Run on Node.js 24. Without arguments the CLI builds a 40 × 20 × 10 mm box with 12 triangles. Expect 8,000 cubic millimetres and zero open edges.

```sh
npm ci
npm start
```

## Inspect or clean your own STL

```sh
npm start -- input.stl
npm start -- input.stl cleaned.stl
```

Inspection exits with status 1 when topology checks fail. The second command writes a new binary STL only after rechecking the result and refuses to overwrite an existing file. Limits are 20 MiB and 250,000 triangles. STL contains no unit declaration. Dimensions here assume millimetres.

| Finding | What to do |
|---|---|
| Duplicate triangles or repeated vertices within a triangle | Try the cleanup command |
| Open edges or missing walls | Repair the source geometry and export again |
| Multiple components | Confirm the count against the intended assembly |

**Does a pass prove dimensional accuracy?** No. Compare bounds and volume against the design and inspect critical features in a slicer. This checker cannot rule out every self-intersection. For a different repair algorithm implement [the repair interface](stl-repair.ts).

## Test locally

Run from the repository root after installing the dependencies above.

```sh
npm test
npm start
```

## Source and further reading

Built by [OmniTechs](https://omnitechs.nl/) in the Netherlands. [Read the workshop guide on checking a repair against the original](https://omnitechs.nl/en/knowledge-base/check-an-stl-repair).

[Download a release](https://github.com/omnitechs/stl-check-repair/releases) · [Contribute](CONTRIBUTING.md) · [Cite this software](CITATION.cff) · [MIT license](LICENSE)
