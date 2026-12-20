import { regularPolygonVertices } from '../mathematics/polygons.js';

const labels = {
  box: 'Kubus / Balok', cylinder: 'Tabung', sphere: 'Bola', cone: 'Kerucut',
  prism: 'Prisma Segitiga', pyramid: 'Limas Segiempat', 'polygon-prism': 'Prisma Segi',
  'polygon-pyramid': 'Limas Segi', 'half-cylinder': 'Setengah Tabung',
  'quarter-cylinder': 'Seperempat Tabung', 'elliptic-cylinder': 'Tabung Elips',
  pipe: 'Pipa', frustum: 'Kerucut Terpancung', torus: 'Torus', hemisphere: 'Setengah Bola',
  tetrahedron: 'Tetrahedron', octahedron: 'Octahedron', dodecahedron: 'Dodecahedron',
  icosahedron: 'Icosahedron', wedge: 'Baji'
};

export const PARAMETRIC_MODEL_KINDS = Object.keys(labels);
export const modelLabel = (kind, params = {}) => {
  if (kind === 'polygon-prism') return `${Math.max(3, Math.floor(params.n || 5))}-Prisma`;
  if (kind === 'polygon-pyramid') return `Limas ${Math.max(3, Math.floor(params.n || 5))}`;
  return labels[kind] || kind;
};

export function validateModelParameters(kind, p) {
  const values = ['w', 'h', 'd', 'r', 'n', 'topRadius', 'tube'].filter(key => p[key] !== undefined);
  if (values.some(key => !Number.isFinite(Number(p[key])))) throw new Error('Parameter geometri harus berupa angka.');
  if (['polygon-prism', 'polygon-pyramid'].includes(kind) && (p.n < 3 || p.n > 32)) throw new Error('Jumlah sisi harus antara 3 dan 32.');
  if (['polygon-prism', 'polygon-pyramid'].includes(kind) && p.r <= 0) throw new Error('Radius harus lebih besar dari nol.');
  if (p.h !== undefined && p.h <= 0) throw new Error('Tinggi harus lebih besar dari nol.');
  return true;
}

function extrudeProfile(THREE, points, height) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) shape.lineTo(x, y);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 48 });
  geometry.rotateX(Math.PI / 2);
  geometry.translate(0, height / 2, 0);
  return geometry;
}

function hemisphereGeometry(THREE, radius, segments = 32, rows = 16) {
  const positions = [0, radius, 0], indices = [], ring = [];
  for (let j = 1; j <= rows; j++) {
    const theta = Math.PI * 0.5 * j / rows, current = [];
    for (let i = 0; i < segments; i++) {
      const phi = Math.PI * 2 * i / segments;
      current.push(positions.length / 3);
      positions.push(radius * Math.sin(theta) * Math.cos(phi), radius * Math.cos(theta), radius * Math.sin(theta) * Math.sin(phi));
    }
    ring.push(current);
  }
  for (let i = 0; i < segments; i++) indices.push(0, ring[0][(i + 1) % segments], ring[0][i]);
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < segments; i++) {
    const a = ring[j][i], b = ring[j][(i + 1) % segments], c = ring[j + 1][i], d = ring[j + 1][(i + 1) % segments];
    indices.push(a, b, c, b, d, c);
  }
  const center = positions.length / 3;
  positions.push(0, 0, 0);
  const base = ring[rows - 1];
  for (let i = 0; i < segments; i++) indices.push(center, base[i], base[(i + 1) % segments]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function createParametricGeometry(THREE, kind, p) {
  validateModelParameters(kind, p);
  if (kind === 'box') return new THREE.BoxGeometry(p.w, p.h, p.d);
  if (kind === 'cylinder') return new THREE.CylinderGeometry(p.r, p.r, p.h, p.segments || 48);
  if (kind === 'sphere') return new THREE.SphereGeometry(p.r, p.segments || 32, p.verticalSegments || 20);
  if (kind === 'hemisphere') return hemisphereGeometry(THREE, p.r, p.segments || 32, p.verticalSegments || 16);
  if (kind === 'cone') return new THREE.ConeGeometry(p.r, p.h, p.segments || 48);
  if (kind === 'frustum') return new THREE.CylinderGeometry(p.topRadius ?? p.r * .45, p.r, p.h, p.n || 48);
  if (kind === 'prism' || kind === 'polygon-prism') {
    const n = kind === 'prism' ? 3 : Math.max(3, Math.floor(p.n || 5));
    const points = regularPolygonVertices(n, p.r);
    return extrudeProfile(THREE, points, p.h);
  }
  if (kind === 'pyramid' || kind === 'polygon-pyramid') {
    const n = kind === 'pyramid' ? 4 : Math.max(3, Math.floor(p.n || 5));
    return new THREE.CylinderGeometry(0, p.r, p.h, n, 1, false);
  }
  if (kind === 'half-cylinder' || kind === 'quarter-cylinder' || kind === 'elliptic-cylinder' || kind === 'pipe') {
    const points = [];
    if (kind === 'half-cylinder') {
      points.push([-p.r, 0], [p.r, 0]);
      for (let i = 0; i <= 48; i++) { const a = Math.PI * i / 48; points.push([p.r * Math.cos(a), p.r * Math.sin(a)]); }
    } else if (kind === 'quarter-cylinder') {
      points.push([0, 0], [p.r, 0]);
      for (let i = 0; i <= 32; i++) { const a = Math.PI * .5 * i / 32; points.push([p.r * Math.cos(a), p.r * Math.sin(a)]); }
    } else if (kind === 'elliptic-cylinder') {
      for (let i = 0; i < 64; i++) { const a = 2 * Math.PI * i / 64; points.push([(p.w / 2) * Math.cos(a), (p.d / 2) * Math.sin(a)]); }
    } else {
      const outer = new THREE.Path(); outer.absarc(0, 0, p.r, 0, Math.PI * 2, false);
      const shape = new THREE.Shape(outer.getPoints(64));
      const hole = new THREE.Path(); hole.absarc(0, 0, Math.max(.05, p.r - (p.wall || .35)), 0, Math.PI * 2, true); shape.holes.push(hole);
      const geometry = new THREE.ExtrudeGeometry(shape, { depth: p.h, bevelEnabled: false, curveSegments: 48 });
      geometry.rotateX(Math.PI / 2); geometry.translate(0, p.h / 2, 0); return geometry;
    }
    return extrudeProfile(THREE, points, p.h);
  }
  if (kind === 'torus') return new THREE.TorusGeometry(p.r, p.tube || p.r * .25, p.verticalSegments || 16, p.segments || 48);
  if (kind === 'wedge') return extrudeProfile(THREE, [[-p.w / 2, -p.h / 2], [p.w / 2, -p.h / 2], [p.w / 2, p.h / 2]], p.d);
  if (kind === 'tetrahedron') return new THREE.TetrahedronGeometry(p.r, 0);
  if (kind === 'octahedron') return new THREE.OctahedronGeometry(p.r, 0);
  if (kind === 'dodecahedron') return new THREE.DodecahedronGeometry(p.r, 0);
  if (kind === 'icosahedron') return new THREE.IcosahedronGeometry(p.r, 0);
  throw new Error(`Model geometri belum tersedia: ${kind}`);
}

export class ParametricModel {
  constructor(kind, parameters) { this.kind = kind; this.parameters = { ...parameters }; validateModelParameters(kind, this.parameters); }
  build(THREE) { return createParametricGeometry(THREE, this.kind, this.parameters); }
  label() { return modelLabel(this.kind, this.parameters); }
  serialize() { return { kind: this.kind, parameters: { ...this.parameters } }; }
}
