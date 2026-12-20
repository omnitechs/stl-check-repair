import { parseStl } from "./mesh";
import { checkStlMesh, stlChecksPassed, STL_REPAIR_LIMITS } from "./stl-repair";

// Summing absolute component volumes can count an enclosed void twice.
export function singleSolidCm3(bytes: Uint8Array) {
  if (bytes.byteLength > STL_REPAIR_LIMITS.fileBytes) return null;
  const parsed = parseStl(bytes);
  if (!parsed.ok || parsed.value.positions.length > STL_REPAIR_LIMITS.triangles * 9) return null;
  const report = checkStlMesh(parsed.value);
  return report.components === 1 &&
    stlChecksPassed(report) &&
    Number.isFinite(report.volumeMm3) &&
    report.volumeMm3 > 0
    ? report.volumeMm3 / 1000
    : null;
}
