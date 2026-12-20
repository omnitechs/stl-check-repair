/** Test-only builders for STL and 3MF inputs. */

export function boxTriangles(
  width: number,
  depth: number,
  height: number,
  offset: readonly [number, number, number] = [0, 0, 0],
): number[] {
  const [ox, oy, oz] = offset;
  const v = [
    [0, 0, 0],
    [width, 0, 0],
    [width, depth, 0],
    [0, depth, 0],
    [0, 0, height],
    [width, 0, height],
    [width, depth, height],
    [0, depth, height],
  ].map(([x, y, z]) => [x! + ox, y! + oy, z! + oz] as const);
  const faces = [
    [0, 2, 1],
    [0, 3, 2],
    [4, 5, 6],
    [4, 6, 7],
    [0, 1, 5],
    [0, 5, 4],
    [1, 2, 6],
    [1, 6, 5],
    [2, 3, 7],
    [2, 7, 6],
    [3, 0, 4],
    [3, 4, 7],
  ];
  return faces.flatMap((face) => face.flatMap((index) => [...v[index]!]));
}

export function asciiStl(values: readonly number[]): Uint8Array {
  let text = "solid test\n";
  for (let index = 0; index < values.length; index += 9) {
    text += " facet normal 0 0 0\n  outer loop\n";
    for (let vertex = 0; vertex < 3; vertex += 1) {
      text += `   vertex ${values.slice(index + vertex * 3, index + vertex * 3 + 3).join(" ")}\n`;
    }
    text += "  endloop\n endfacet\n";
  }
  return new TextEncoder().encode(`${text}endsolid test\n`);
}
