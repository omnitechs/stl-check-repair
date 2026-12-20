import {
  PRINT_ESTIMATE_LIMITS,
  type Dimensions,
  type Result,
  type UploadProblem,
} from "./contracts";

/**
 * A triangle soup in millimetre-free file units: nine floats per triangle.
 * Parsing only keeps geometry, so nothing else from a customer file reaches
 * the slicer.
 */
export interface Mesh {
  readonly positions: Float32Array;
}

export interface Bounds {
  readonly min: Dimensions;
  readonly max: Dimensions;
}

export function triangleCount(mesh: Mesh): number {
  return mesh.positions.length / 9;
}

export function meshBounds(meshes: readonly Mesh[]): Bounds | undefined {
  let minX = Infinity,
    minY = Infinity,
    minZ = Infinity;
  let maxX = -Infinity,
    maxY = -Infinity,
    maxZ = -Infinity;
  for (const { positions } of meshes) {
    for (let index = 0; index < positions.length; index += 3) {
      const x = positions[index]!,
        y = positions[index + 1]!,
        z = positions[index + 2]!;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
  }
  if (!Number.isFinite(minX)) return undefined;
  return { min: { x: minX, y: minY, z: minZ }, max: { x: maxX, y: maxY, z: maxZ } };
}

export function boundsSize(bounds: Bounds): Dimensions {
  return {
    x: bounds.max.x - bounds.min.x,
    y: bounds.max.y - bounds.min.y,
    z: bounds.max.z - bounds.min.z,
  };
}

/** Row-major 3x4 affine transform as used by 3MF: m00 m01 m02 m10 m11 m12 m20 m21 m22 m30 m31 m32. */
export type Transform = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

export const IDENTITY_TRANSFORM: Transform = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];

/** Compose so that `inner` is applied first, then `outer` (3MF row-vector convention). */
export function composeTransforms(inner: Transform, outer: Transform): Transform {
  const [a00, a01, a02, a10, a11, a12, a20, a21, a22, a30, a31, a32] = inner;
  const [b00, b01, b02, b10, b11, b12, b20, b21, b22, b30, b31, b32] = outer;
  return [
    a00 * b00 + a01 * b10 + a02 * b20,
    a00 * b01 + a01 * b11 + a02 * b21,
    a00 * b02 + a01 * b12 + a02 * b22,
    a10 * b00 + a11 * b10 + a12 * b20,
    a10 * b01 + a11 * b11 + a12 * b21,
    a10 * b02 + a11 * b12 + a12 * b22,
    a20 * b00 + a21 * b10 + a22 * b20,
    a20 * b01 + a21 * b11 + a22 * b21,
    a20 * b02 + a21 * b12 + a22 * b22,
    a30 * b00 + a31 * b10 + a32 * b20 + b30,
    a30 * b01 + a31 * b11 + a32 * b21 + b31,
    a30 * b02 + a31 * b12 + a32 * b22 + b32,
  ];
}

export function transformMesh(mesh: Mesh, transform: Transform): Mesh {
  const [m00, m01, m02, m10, m11, m12, m20, m21, m22, m30, m31, m32] = transform;
  const source = mesh.positions;
  const positions = new Float32Array(source.length);
  for (let index = 0; index < source.length; index += 3) {
    const x = source[index]!,
      y = source[index + 1]!,
      z = source[index + 2]!;
    positions[index] = x * m00 + y * m10 + z * m20 + m30;
    positions[index + 1] = x * m01 + y * m11 + z * m21 + m31;
    positions[index + 2] = x * m02 + y * m12 + z * m22 + m32;
  }
  return { positions };
}

export function scaleMesh(mesh: Mesh, factor: number): Mesh {
  return transformMesh(mesh, [factor, 0, 0, 0, factor, 0, 0, 0, factor, 0, 0, 0]);
}

/** Merge meshes into one object, keeping their relative placement. */
export function mergeMeshes(meshes: readonly Mesh[]): Mesh {
  const total = meshes.reduce((sum, mesh) => sum + mesh.positions.length, 0);
  const positions = new Float32Array(total);
  let offset = 0;
  for (const mesh of meshes) {
    positions.set(mesh.positions, offset);
    offset += mesh.positions.length;
  }
  return { positions };
}

function asciiPrefix(bytes: Uint8Array, length: number): string {
  let text = "";
  for (let index = 0; index < Math.min(length, bytes.byteLength); index += 1)
    text += String.fromCharCode(bytes[index]!);
  return text;
}

function binaryStlCount(bytes: Uint8Array, recoverFacetCount: boolean): number | undefined {
  if (bytes.byteLength < 84) return undefined;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = view.getUint32(80, true);
  if (bytes.byteLength === 84 + count * 50) return count;
  if (!recoverFacetCount) return undefined;
  // Recover a damaged count only from a payload of complete facet records.
  if (/^\s*solid[\s\S]*?\bfacet\b/iu.test(asciiPrefix(bytes, 1024))) return undefined;
  const payload = bytes.byteLength - 84;
  return payload > 0 && payload % 50 === 0 ? payload / 50 : undefined;
}

/** Parse ASCII or binary STL. Binary is decided by the exact size contract, since many binary headers start with "solid". */
export function parseStl(
  bytes: Uint8Array,
  options: { readonly recoverFacetCount?: boolean } = {},
): Result<Mesh, UploadProblem> {
  if (bytes.byteLength === 0) return { ok: false, problem: "empty" };
  const binaryCount = binaryStlCount(bytes, options.recoverFacetCount === true);
  if (binaryCount !== undefined) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const count = binaryCount;
    if (count === 0) return { ok: false, problem: "no_geometry" };
    if (count > PRINT_ESTIMATE_LIMITS.maxTriangles)
      return { ok: false, problem: "too_many_triangles" };
    const positions = new Float32Array(count * 9);
    for (let triangle = 0; triangle < count; triangle += 1) {
      const base = 84 + triangle * 50 + 12;
      for (let value = 0; value < 9; value += 1) {
        const number = view.getFloat32(base + value * 4, true);
        if (!Number.isFinite(number)) return { ok: false, problem: "malformed" };
        positions[triangle * 9 + value] = number;
      }
    }
    return { ok: true, value: { positions } };
  }
  if (!/^\s*solid/iu.test(asciiPrefix(bytes, 256)))
    return { ok: false, problem: "content_mismatch" };
  const text = new TextDecoder("latin1").decode(bytes);
  const numbers: number[] = [];
  const pattern = /vertex\s+(\S+)\s+(\S+)\s+(\S+)/giu;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    const values = [Number(match[1]), Number(match[2]), Number(match[3])];
    if (!values.every(Number.isFinite)) return { ok: false, problem: "malformed" };
    numbers.push(...values);
    if (numbers.length > PRINT_ESTIMATE_LIMITS.maxTriangles * 9)
      return { ok: false, problem: "too_many_triangles" };
  }
  if (numbers.length === 0) return { ok: false, problem: "no_geometry" };
  if (numbers.length % 9 !== 0) return { ok: false, problem: "malformed" };
  const positions = Float32Array.from(numbers);
  if (positions.some((value) => !Number.isFinite(value)))
    return { ok: false, problem: "malformed" };
  return { ok: true, value: { positions } };
}

/**
 * Serialize to binary STL with facet normals. Bambu Studio 02.08 refuses some
 * binary files whose normals are all zero ("can not be parsed"), so normals are
 * computed from the winding rather than left for the slicer.
 */
export function toBinaryStl(mesh: Mesh): Uint8Array {
  const count = triangleCount(mesh);
  const bytes = new Uint8Array(84 + count * 50);
  const view = new DataView(bytes.buffer);
  const header = "OmniTechs print estimate"; // not-website-text
  for (let index = 0; index < header.length; index += 1) bytes[index] = header.charCodeAt(index);
  // Keep the header unmistakably binary for readers that sniff the first bytes.
  bytes.fill(0xff, header.length, 80);
  view.setUint32(80, count, true);
  const p = mesh.positions;
  for (let triangle = 0; triangle < count; triangle += 1) {
    const offset = 84 + triangle * 50;
    const i = triangle * 9;
    const ux = p[i + 3]! - p[i]!,
      uy = p[i + 4]! - p[i + 1]!,
      uz = p[i + 5]! - p[i + 2]!;
    const vx = p[i + 6]! - p[i]!,
      vy = p[i + 7]! - p[i + 1]!,
      vz = p[i + 8]! - p[i + 2]!;
    const nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz);
    if (length > 0) {
      view.setFloat32(offset, nx / length, true);
      view.setFloat32(offset + 4, ny / length, true);
      view.setFloat32(offset + 8, nz / length, true);
    }
    for (let value = 0; value < 9; value += 1) {
      view.setFloat32(offset + 12 + value * 4, p[i + value]!, true);
    }
  }
  return bytes;
}
