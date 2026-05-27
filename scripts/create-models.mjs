import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'assets/models');
mkdirSync(outDir, { recursive: true });

const colors = {
  ice: [0.74, 0.94, 1.0, 1],
  iceBlue: [0.36, 0.72, 0.95, 1],
  water: [0.05, 0.32, 0.48, 0.86],
  deep: [0.02, 0.08, 0.18, 1],
  cyan: [0.0, 0.92, 1.0, 1],
  violet: [0.42, 0.32, 1.0, 1],
};

writeGlb('ocean-surface.glb', [
  waveGrid('ocean-surface', 12, 12, 26, 11, 0.42, colors.water),
  ring('horizon-ring', 9.5, 0.055, 96, colors.cyan, [0, 0.15, -1.4]),
]);

writeGlb('iceberg-tip.glb', [
  facetedCone('iceberg-tip', 2.9, 4.8, 7, colors.ice, [0, 0, 0]),
  facetedCone('submerged-ice', 4.2, 3.4, 8, colors.iceBlue, [0.1, -3.15, 0.1], Math.PI),
]);

writeGlb('deep-dive.glb', [
  ring('pressure-gate-a', 3.4, 0.07, 80, colors.cyan, [0, 0, 0]),
  ring('pressure-gate-b', 2.4, 0.05, 80, colors.iceBlue, [0, -1.5, -1.8]),
  helix('data-current', 1.6, 5.8, 96, colors.violet, [0, -0.8, -0.4]),
]);

writeGlb('ai-structures.glb', [
  tower('training-tower-a', 0.9, 4.2, colors.deep, [-2.8, 0, -0.7]),
  tower('training-tower-b', 0.72, 5.4, colors.deep, [0, 0.6, -1.8]),
  tower('training-tower-c', 1.0, 3.6, colors.deep, [2.7, -0.15, -0.2]),
  cable('neural-cable-a', [-3.3, -1.4, 0], [3.4, -0.6, -0.4], colors.cyan),
  cable('neural-cable-b', [-1.4, -0.9, -2.2], [1.8, 1.7, -1.3], colors.violet),
]);

writeGlb('digital-core.glb', [
  icoSphere('core-shell', 2.1, colors.violet),
  ring('core-equator', 3.1, 0.06, 120, colors.cyan, [0, 0, 0]),
  ring('core-meridian-a', 2.7, 0.045, 120, colors.iceBlue, [0, 0, 0], [Math.PI / 2, 0, 0]),
  ring('core-meridian-b', 2.35, 0.035, 120, colors.cyan, [0, 0, 0], [0, Math.PI / 2, 0]),
]);

function writeGlb(fileName, meshes) {
  const materials = [];
  const bufferParts = [];
  const accessors = [];
  const bufferViews = [];
  const gltfMeshes = [];
  const nodes = [];

  for (const mesh of meshes) {
    const materialIndex = materials.push({
      name: `${mesh.name}-material`,
      pbrMetallicRoughness: {
        baseColorFactor: mesh.color,
        metallicFactor: 0.08,
        roughnessFactor: 0.42,
      },
      alphaMode: mesh.color[3] < 1 ? 'BLEND' : 'OPAQUE',
      emissiveFactor: mesh.emissive ?? [0, 0, 0],
    }) - 1;

    const positionAccessor = pushAccessor(mesh.positions, 5126, 'VEC3', bufferParts, bufferViews, accessors);
    const normalAccessor = pushAccessor(mesh.normals, 5126, 'VEC3', bufferParts, bufferViews, accessors);
    const indexAccessor = pushAccessor(mesh.indices, 5123, 'SCALAR', bufferParts, bufferViews, accessors);

    const meshIndex = gltfMeshes.push({
      name: mesh.name,
      primitives: [{
        attributes: { POSITION: positionAccessor, NORMAL: normalAccessor },
        indices: indexAccessor,
        material: materialIndex,
      }],
    }) - 1;

    nodes.push({
      name: mesh.name,
      mesh: meshIndex,
      translation: mesh.translation ?? [0, 0, 0],
      rotation: eulerToQuat(mesh.rotation ?? [0, 0, 0]),
    });
  }

  const bin = concatBuffers(bufferParts);
  const json = {
    asset: { version: '2.0', generator: 'local-cinematic-generator' },
    scene: 0,
    scenes: [{ nodes: nodes.map((_, index) => index) }],
    nodes,
    meshes: gltfMeshes,
    materials,
    buffers: [{ byteLength: bin.byteLength }],
    bufferViews,
    accessors,
  };

  const jsonBuffer = padBuffer(Buffer.from(JSON.stringify(json)), 0x20);
  const binBuffer = padBuffer(bin, 0x00);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + 8 + jsonBuffer.length + 8 + binBuffer.length, 8);

  const jsonChunkHeader = Buffer.alloc(8);
  jsonChunkHeader.writeUInt32LE(jsonBuffer.length, 0);
  jsonChunkHeader.writeUInt32LE(0x4e4f534a, 4);

  const binChunkHeader = Buffer.alloc(8);
  binChunkHeader.writeUInt32LE(binBuffer.length, 0);
  binChunkHeader.writeUInt32LE(0x004e4942, 4);

  writeFileSync(resolve(outDir, fileName), Buffer.concat([header, jsonChunkHeader, jsonBuffer, binChunkHeader, binBuffer]));
}

function pushAccessor(values, componentType, type, bufferParts, bufferViews, accessors) {
  const array = componentType === 5123 ? new Uint16Array(values) : new Float32Array(values);
  const bytes = Buffer.from(array.buffer);
  const byteOffset = bufferParts.reduce((total, part) => total + part.length, 0);
  bufferParts.push(bytes);
  while (bufferParts.reduce((total, part) => total + part.length, 0) % 4 !== 0) {
    bufferParts.push(Buffer.from([0]));
  }

  const bufferView = bufferViews.push({
    buffer: 0,
    byteOffset,
    byteLength: bytes.byteLength,
    target: componentType === 5123 ? 34963 : 34962,
  }) - 1;

  const count = type === 'SCALAR' ? values.length : values.length / 3;
  const accessor = { bufferView, componentType, count, type };
  if (type === 'VEC3') {
    accessor.min = vectorMin(values);
    accessor.max = vectorMax(values);
  }
  return accessors.push(accessor) - 1;
}

function waveGrid(name, rows, cols, width, depth, amp, color) {
  const positions = [];
  const indices = [];
  for (let z = 0; z <= rows; z += 1) {
    for (let x = 0; x <= cols; x += 1) {
      const px = (x / cols - 0.5) * width;
      const pz = (z / rows - 0.5) * depth;
      const py = Math.sin(x * 0.9) * amp + Math.cos(z * 0.8) * amp * 0.45;
      positions.push(px, py, pz);
    }
  }
  for (let z = 0; z < rows; z += 1) {
    for (let x = 0; x < cols; x += 1) {
      const a = z * (cols + 1) + x;
      const b = a + 1;
      const c = a + cols + 1;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  return withNormals({ name, positions, indices, color });
}

function facetedCone(name, radius, height, segments, color, translation, flip = 0) {
  const positions = [0, height / 2, 0, 0, -height / 2, 0];
  const indices = [];
  for (let i = 0; i < segments; i += 1) {
    const a = (i / segments) * Math.PI * 2;
    positions.push(Math.cos(a) * radius, -height / 2, Math.sin(a) * radius);
  }
  for (let i = 0; i < segments; i += 1) {
    const p = 2 + i;
    const n = 2 + ((i + 1) % segments);
    indices.push(0, p, n, 1, n, p);
  }
  return withNormals({ name, positions, indices, color, translation, rotation: [0, flip, 0] });
}

function tower(name, radius, height, color, translation) {
  const mesh = facetedCone(name, radius, height, 6, color, translation);
  mesh.emissive = [0, 0.08, 0.11];
  return mesh;
}

function ring(name, radius, tube, segments, color, translation = [0, 0, 0], rotation = [0, 0, 0]) {
  const positions = [];
  const indices = [];
  for (let i = 0; i < segments; i += 1) {
    const a = (i / segments) * Math.PI * 2;
    const r1 = radius - tube;
    const r2 = radius + tube;
    positions.push(Math.cos(a) * r1, Math.sin(a) * r1, 0);
    positions.push(Math.cos(a) * r2, Math.sin(a) * r2, 0);
  }
  for (let i = 0; i < segments; i += 1) {
    const a = i * 2;
    const b = ((i + 1) % segments) * 2;
    indices.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const mesh = withNormals({ name, positions, indices, color, translation, rotation });
  mesh.emissive = [0, 0.18, 0.24];
  return mesh;
}

function helix(name, radius, height, segments, color, translation) {
  const positions = [];
  const indices = [];
  for (let i = 0; i < segments; i += 1) {
    const t = i / (segments - 1);
    const a = t * Math.PI * 7;
    const y = (t - 0.5) * height;
    positions.push(Math.cos(a) * radius, y, Math.sin(a) * radius);
    positions.push(Math.cos(a) * (radius + 0.08), y + 0.04, Math.sin(a) * (radius + 0.08));
  }
  for (let i = 0; i < segments - 1; i += 1) {
    const a = i * 2;
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const mesh = withNormals({ name, positions, indices, color, translation });
  mesh.emissive = [0.12, 0.08, 0.32];
  return mesh;
}

function cable(name, start, end, color) {
  const positions = [
    start[0], start[1], start[2],
    end[0], end[1], end[2],
    end[0], end[1] + 0.08, end[2],
    start[0], start[1] + 0.08, start[2],
  ];
  const mesh = withNormals({ name, positions, indices: [0, 1, 2, 0, 2, 3], color });
  mesh.emissive = [0, 0.16, 0.22];
  return mesh;
}

function icoSphere(name, radius, color) {
  const t = (1 + Math.sqrt(5)) / 2;
  const raw = [
    -1, t, 0, 1, t, 0, -1, -t, 0, 1, -t, 0,
    0, -1, t, 0, 1, t, 0, -1, -t, 0, 1, -t,
    t, 0, -1, t, 0, 1, -t, 0, -1, -t, 0, 1,
  ];
  const positions = [];
  for (let i = 0; i < raw.length; i += 3) {
    const v = normalize([raw[i], raw[i + 1], raw[i + 2]]);
    positions.push(v[0] * radius, v[1] * radius, v[2] * radius);
  }
  const indices = [
    0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11,
    1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
    3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9,
    4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1,
  ];
  const mesh = withNormals({ name, positions, indices, color });
  mesh.emissive = [0.18, 0.08, 0.34];
  return mesh;
}

function withNormals(mesh) {
  const normals = new Array(mesh.positions.length).fill(0);
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const ia = mesh.indices[i] * 3;
    const ib = mesh.indices[i + 1] * 3;
    const ic = mesh.indices[i + 2] * 3;
    const a = mesh.positions.slice(ia, ia + 3);
    const b = mesh.positions.slice(ib, ib + 3);
    const c = mesh.positions.slice(ic, ic + 3);
    const n = normalize(cross(sub(b, a), sub(c, a)));
    [ia, ib, ic].forEach((index) => {
      normals[index] += n[0];
      normals[index + 1] += n[1];
      normals[index + 2] += n[2];
    });
  }
  for (let i = 0; i < normals.length; i += 3) {
    const n = normalize(normals.slice(i, i + 3));
    normals[i] = n[0];
    normals[i + 1] = n[1];
    normals[i + 2] = n[2];
  }
  return { ...mesh, normals };
}

function concatBuffers(parts) {
  return Buffer.concat(parts.map((part) => Buffer.isBuffer(part) ? part : Buffer.from(part)));
}

function padBuffer(buffer, byte) {
  const extra = (4 - (buffer.length % 4)) % 4;
  return extra ? Buffer.concat([buffer, Buffer.alloc(extra, byte)]) : buffer;
}

function vectorMin(values) {
  const min = [Infinity, Infinity, Infinity];
  for (let i = 0; i < values.length; i += 3) {
    min[0] = Math.min(min[0], values[i]);
    min[1] = Math.min(min[1], values[i + 1]);
    min[2] = Math.min(min[2], values[i + 2]);
  }
  return min;
}

function vectorMax(values) {
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < values.length; i += 3) {
    max[0] = Math.max(max[0], values[i]);
    max[1] = Math.max(max[1], values[i + 1]);
    max[2] = Math.max(max[2], values[i + 2]);
  }
  return max;
}

function eulerToQuat([x, y, z]) {
  const c1 = Math.cos(x / 2);
  const c2 = Math.cos(y / 2);
  const c3 = Math.cos(z / 2);
  const s1 = Math.sin(x / 2);
  const s2 = Math.sin(y / 2);
  const s3 = Math.sin(z / 2);
  return [
    s1 * c2 * c3 + c1 * s2 * s3,
    c1 * s2 * c3 - s1 * c2 * s3,
    c1 * c2 * s3 + s1 * s2 * c3,
    c1 * c2 * c3 - s1 * s2 * s3,
  ];
}

function normalize(v) {
  const length = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / length, v[1] / length, v[2] / length];
}

function sub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}
