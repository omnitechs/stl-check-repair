import { boundsSize, meshBounds, parseStl, toBinaryStl, type Bounds, type Mesh } from "./mesh";
import type { Dimensions } from "./contracts";
import { CodedError } from "./coded-error";

export const STL_REPAIR_LIMITS = {
  fileBytes: 20 * 1024 * 1024,
  triangles: 250_000,
  nativeTimeoutMs: 60_000,
} as const;
export type StlRepairProblem =
  | "invalid_stl"
  | "limit"
  | "unavailable"
  | "busy"
  | "timeout"
  | "cancelled"
  | "repair_failed"
  | "checks_failed"
  | "cleanup_failed";
export class StlRepairError extends CodedError<StlRepairProblem> {
  constructor(readonly reason: StlRepairProblem) {
    super(reason);
  }
}
export interface StlMeshCheck {
  readonly bounds: Bounds;
  readonly dimensions: Dimensions;
  readonly volumeMm3: number;
  readonly triangles: number;
  readonly components: number;
  readonly openEdges: number;
  readonly nonManifoldEdges: number;
  readonly nonManifoldVertices: number;
  readonly windingErrors: number;
  readonly degenerateFaces: number;
  readonly duplicateFaces: number;
  readonly zeroVolumeComponents: number;
}
export interface StlRepairSummary {
  readonly before: StlMeshCheck;
  readonly after: StlMeshCheck;
  readonly alreadyChecked: boolean;
}
export interface StlRepairEngine {
  repair(bytes: Uint8Array, signal: AbortSignal): Promise<Uint8Array>;
}

function disjointSet(count: number) {
  const parent = Uint32Array.from({ length: count }, (_, i) => i);
  const root = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]!]!;
      i = parent[i]!;
    }
    return i;
  };
  return {
    root,
    join: (a: number, b: number) => {
      parent[root(a)] = root(b);
    },
  };
}

/** Exact float32 coordinates; independent of native repair success messages. */
export function checkStlMesh(mesh: Mesh): StlMeshCheck {
  const bounds = meshBounds([mesh]);
  if (
    !bounds ||
    mesh.positions.length === 0 ||
    mesh.positions.length / 9 > STL_REPAIR_LIMITS.triangles ||
    mesh.positions.some((v) => !Number.isFinite(v))
  )
    throw new StlRepairError("invalid_stl");
  const count = mesh.positions.length / 9;
  const vertices = new Map<string, number>();
  const ids = new Uint32Array(count * 3);
  const faces = new Set<string>();
  const components = disjointSet(count);
  const fans = disjointSet(count * 3);
  const edges = new Map<
    string,
    { a: number; b: number; first: number; second: number; count: number; winding: number }
  >();
  let degenerateFaces = 0,
    duplicateFaces = 0;
  for (let f = 0; f < count; f++) {
    const p = mesh.positions;
    for (let corner = 0; corner < 3; corner++) {
      const offset = f * 9 + corner * 3;
      const key = `${p[offset]},${p[offset + 1]},${p[offset + 2]}`;
      let id = vertices.get(key);
      if (id === undefined) {
        id = vertices.size;
        vertices.set(key, id);
      }
      ids[f * 3 + corner] = id;
    }
    const v = Array.from(ids.subarray(f * 3, f * 3 + 3));
    const key = [...v].sort((a, b) => a - b).join(",");
    if (faces.has(key)) duplicateFaces++;
    else faces.add(key);
    const i = f * 9;
    const ux = p[i + 3]! - p[i]!,
      uy = p[i + 4]! - p[i + 1]!,
      uz = p[i + 5]! - p[i + 2]!;
    const vx = p[i + 6]! - p[i]!,
      vy = p[i + 7]! - p[i + 1]!,
      vz = p[i + 8]! - p[i + 2]!;
    if ((uy * vz - uz * vy) ** 2 + (uz * vx - ux * vz) ** 2 + (ux * vy - uy * vx) ** 2 === 0)
      degenerateFaces++;
    for (let c = 0; c < 3; c++) {
      const from = v[c]!,
        to = v[(c + 1) % 3]!;
      const a = Math.min(from, to),
        b = Math.max(from, to),
        edgeKey = `${a},${b}`;
      const existing = edges.get(edgeKey);
      if (existing) {
        components.join(f, existing.first);
        existing.second = f;
        existing.count++;
        existing.winding += from === a ? 1 : -1;
      } else
        edges.set(edgeKey, { a, b, first: f, second: -1, count: 1, winding: from === a ? 1 : -1 });
    }
  }
  const corner = (f: number, id: number) =>
    f * 3 + (ids[f * 3] === id ? 0 : ids[f * 3 + 1] === id ? 1 : 2);
  let openEdges = 0,
    nonManifoldEdges = 0,
    windingErrors = 0;
  for (const edge of edges.values()) {
    if (edge.count === 1) openEdges++;
    if (edge.count > 2) nonManifoldEdges++;
    if (edge.count === 2) {
      if (edge.winding !== 0) windingErrors++;
      fans.join(corner(edge.first, edge.a), corner(edge.second, edge.a));
      fans.join(corner(edge.first, edge.b), corner(edge.second, edge.b));
    }
  }
  const vertexFan = new Map<number, number>();
  const badVertices = new Set<number>();
  for (let c = 0; c < ids.length; c++) {
    const id = ids[c]!,
      fan = fans.root(c),
      previous = vertexFan.get(id);
    if (previous === undefined) vertexFan.set(id, fan);
    else if (previous !== fan) badVertices.add(id);
  }
  const volumes = new Map<number, number>();
  const p = mesh.positions;
  for (let f = 0; f < count; f++) {
    const i = f * 9,
      r = components.root(f);
    const ax = p[i]! - bounds.min.x,
      ay = p[i + 1]! - bounds.min.y,
      az = p[i + 2]! - bounds.min.z;
    const bx = p[i + 3]! - bounds.min.x,
      by = p[i + 4]! - bounds.min.y,
      bz = p[i + 5]! - bounds.min.z;
    const cx = p[i + 6]! - bounds.min.x,
      cy = p[i + 7]! - bounds.min.y,
      cz = p[i + 8]! - bounds.min.z;
    volumes.set(
      r,
      (volumes.get(r) ?? 0) +
        (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6,
    );
  }
  const componentVolumes = [...volumes.values()];
  return {
    bounds,
    dimensions: boundsSize(bounds),
    volumeMm3: componentVolumes.reduce((sum, volume) => sum + Math.abs(volume), 0),
    triangles: count,
    components: volumes.size,
    openEdges,
    nonManifoldEdges,
    nonManifoldVertices: badVertices.size,
    windingErrors,
    degenerateFaces,
    duplicateFaces,
    zeroVolumeComponents: componentVolumes.filter(
      (v) => !Number.isFinite(v) || Math.abs(v) <= 1e-12,
    ).length,
  };
}

export function stlChecksPassed(check: StlMeshCheck): boolean {
  return (
    check.openEdges +
      check.nonManifoldEdges +
      check.nonManifoldVertices +
      check.windingErrors +
      check.degenerateFaces +
      check.duplicateFaces +
      check.zeroVolumeComponents ===
    0
  );
}

export async function repairStl(bytes: Uint8Array, engine: StlRepairEngine, signal: AbortSignal) {
  if (signal.aborted) throw new StlRepairError("cancelled");
  if (bytes.length > STL_REPAIR_LIMITS.fileBytes) throw new StlRepairError("limit");
  const input = parseStl(bytes);
  if (!input.ok)
    throw new StlRepairError(input.problem === "too_many_triangles" ? "limit" : "invalid_stl");
  if (input.value.positions.length / 9 > STL_REPAIR_LIMITS.triangles)
    throw new StlRepairError("limit");
  const before = checkStlMesh(input.value);
  const alreadyChecked = stlChecksPassed(before);
  const output = alreadyChecked
    ? toBinaryStl(input.value)
    : await engine.repair(toBinaryStl(input.value), signal);
  if (signal.aborted) throw new StlRepairError("cancelled");
  if (output.length > STL_REPAIR_LIMITS.fileBytes) throw new StlRepairError("limit");
  const parsed = parseStl(output);
  if (!parsed.ok) throw new StlRepairError("checks_failed");
  if (parsed.value.positions.length / 9 > STL_REPAIR_LIMITS.triangles)
    throw new StlRepairError("limit");
  const after = checkStlMesh(parsed.value);
  if (!stlChecksPassed(after)) throw new StlRepairError("checks_failed");
  return { bytes: output, summary: { before, after, alreadyChecked } satisfies StlRepairSummary };
}
