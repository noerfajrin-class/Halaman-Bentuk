import { createCurvedSolid } from './curved-solids.js?v=bbf9a35';
import { createPolygonalSolid } from './polygonal-solids.js?v=bbf9a35';
import { createRegularPolyhedron } from './regular-polyhedra.js?v=bbf9a35';

const labels = {
  box: 'Kubus / Balok', cylinder: 'Tabung', sphere: 'Bola', cone: 'Kerucut',
  prism: 'Prisma Segitiga', pyramid: 'Limas Segiempat', 'polygon-prism': 'Prisma Segi',
  'polygon-pyramid': 'Limas Segi', 'half-cylinder': 'Setengah Tabung',
  'quarter-cylinder': 'Seperempat Tabung', 'elliptic-cylinder': 'Tabung Elips',
  pipe: 'Pipa', frustum: 'Kerucut Terpancung', torus: 'Torus', hemisphere: 'Setengah Bola', 'elliptical-dome': 'Kubah Elips',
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
  const values = ['w', 'h', 'd', 'r', 'n', 'topRadius', 'tube', 'rx', 'ry', 'horizontalSegments', 'verticalSegments', 'domeVerticalSegments'].filter(key => p[key] !== undefined);
  if (values.some(key => !Number.isFinite(Number(p[key])))) throw new Error('Parameter geometri harus berupa angka.');
  if (['polygon-prism', 'polygon-pyramid'].includes(kind) && (p.n < 3 || p.n > 32)) throw new Error('Jumlah sisi harus antara 3 dan 32.');
  if (['polygon-prism', 'polygon-pyramid'].includes(kind) && p.r <= 0) throw new Error('Radius harus lebih besar dari nol.');
  if (kind === 'elliptical-dome' && (p.rx <= 0 || p.ry <= 0)) throw new Error('Radius alas kubah harus lebih besar dari nol.');
  if (kind === 'elliptical-dome' && (p.horizontalSegments < 6 || p.domeVerticalSegments < 2)) throw new Error('Segmen kubah terlalu sedikit.');
  if (p.h !== undefined && p.h <= 0) throw new Error('Tinggi harus lebih besar dari nol.');
  return true;
}

export function createParametricGeometry(THREE, kind, parameters) {
  const p = parameters;
  validateModelParameters(kind, p);
  if (kind === 'box') return new THREE.BoxGeometry(p.w, p.h, p.d);
  const curved = createCurvedSolid(THREE, kind, p);
  if (curved) return curved;
  const polygonal = createPolygonalSolid(THREE, kind, p);
  if (polygonal) return polygonal;
  const polyhedron = createRegularPolyhedron(THREE, kind, p.r);
  if (polyhedron) return polyhedron;
  throw new Error(`Model geometri belum tersedia: ${kind}`);
}

export class ParametricModel {
  constructor(kind, parameters) {
    if (!PARAMETRIC_MODEL_KINDS.includes(kind)) throw new Error(`Jenis model tidak dikenal: ${kind}`);
    this.kind = kind;
    this.parameters = { ...parameters };
    validateModelParameters(kind, this.parameters);
  }
  build(THREE) { return createParametricGeometry(THREE, this.kind, this.parameters); }
  label() { return modelLabel(this.kind, this.parameters); }
  serialize() { return { kind: this.kind, parameters: { ...this.parameters } }; }
}
