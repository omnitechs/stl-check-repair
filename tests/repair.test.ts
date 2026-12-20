import { describe, expect, it } from "vitest";
import { checkStlMesh, repairStl, stlChecksPassed, StlRepairError } from "../stl-repair";
import { toBinaryStl } from "../mesh";
import { asciiStl, boxTriangles } from "./fixtures";

const box = boxTriangles(40, 20, 10);
const engine = { repair: async () => toBinaryStl({ positions: Float32Array.from(box) }) };
const signal = () => new AbortController().signal;
describe("STL repair independent checks", () => {
  it("checks a closed solid and retains two separate solids", () => {
    const solid = checkStlMesh({ positions: Float32Array.from(box) });
    expect(solid).toMatchObject({
      openEdges: 0,
      nonManifoldEdges: 0,
      nonManifoldVertices: 0,
      windingErrors: 0,
      components: 1,
      bounds: { min: { x: 0, y: 0, z: 0 }, max: { x: 40, y: 20, z: 10 } },
      dimensions: { x: 40, y: 20, z: 10 },
    });
    expect(solid.volumeMm3).toBeCloseTo(8_000);
    expect(stlChecksPassed(solid)).toBe(true);
    expect(
      checkStlMesh({ positions: Float32Array.from([...box, ...boxTriangles(5, 5, 5, [50, 0, 0])]) })
        .components,
    ).toBe(2);
  });
  it("detects an actual hole and verifies the returned bytes without mutating the original", async () => {
    const bytes = asciiStl(box.slice(9));
    const copy = bytes.slice();
    const result = await repairStl(bytes, engine, signal());
    expect(result.summary.before.openEdges).toBe(3);
    expect(stlChecksPassed(result.summary.after)).toBe(true);
    expect(bytes).toEqual(copy);
    expect(result.summary.alreadyChecked).toBe(false);
  });
  it("refuses a successful native reply that still contains the hole", async () => {
    await expect(
      repairStl(asciiStl(box.slice(9)), { repair: async (b) => b }, signal()),
    ).rejects.toMatchObject({ reason: "checks_failed" });
  });
  it("reports excessive repaired triangle counts as a limit, before topology scanning", async () => {
    const output = new Uint8Array(84 + 250_001 * 50);
    new DataView(output.buffer).setUint32(80, 250_001, true);
    await expect(
      repairStl(asciiStl(box.slice(9)), { repair: async () => output }, signal()),
    ).rejects.toMatchObject({ reason: "limit" });
  });
  it("detects inconsistent winding, duplicate faces and degenerate faces", () => {
    const flipped = [...box];
    flipped.splice(0, 9, ...box.slice(0, 3), ...box.slice(6, 9), ...box.slice(3, 6));
    expect(checkStlMesh({ positions: Float32Array.from(flipped) }).windingErrors).toBe(3);
    const duplicate = checkStlMesh({ positions: Float32Array.from([...box, ...box.slice(0, 9)]) });
    expect(duplicate.duplicateFaces).toBe(1);
    expect(duplicate.nonManifoldEdges).toBe(3);
    expect(
      checkStlMesh({ positions: Float32Array.from([...box, 0, 0, 0, 0, 0, 0, 1, 0, 0]) })
        .degenerateFaces,
    ).toBe(1);
  });
  it("detects two otherwise closed shells joined at a bow-tie vertex", () => {
    const check = checkStlMesh({
      positions: Float32Array.from([...boxTriangles(1, 1, 1), ...boxTriangles(1, 1, 1, [1, 1, 1])]),
    });
    expect(check.openEdges).toBe(0);
    expect(check.nonManifoldEdges).toBe(0);
    expect(check.nonManifoldVertices).toBe(1);
    expect(stlChecksPassed(check)).toBe(false);
  });
  it("rejects malformed, nonfinite, excessive and cancelled inputs", async () => {
    await expect(repairStl(new Uint8Array([1]), engine, signal())).rejects.toBeInstanceOf(
      StlRepairError,
    );
    await expect(
      repairStl(asciiStl([NaN, ...box.slice(1)]), engine, signal()),
    ).rejects.toMatchObject({ reason: "invalid_stl" });
    const controller = new AbortController();
    controller.abort();
    await expect(repairStl(asciiStl(box), engine, controller.signal)).rejects.toMatchObject({
      reason: "cancelled",
    });
    await expect(
      repairStl(new Uint8Array(20 * 1024 * 1024 + 1), engine, signal()),
    ).rejects.toMatchObject({ reason: "limit" });
  });
});
