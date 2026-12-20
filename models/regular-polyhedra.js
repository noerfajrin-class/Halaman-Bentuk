export function createRegularPolyhedron(THREE, kind, radius) {
  if (kind === 'tetrahedron') return new THREE.TetrahedronGeometry(radius, 0);
  if (kind === 'octahedron') return new THREE.OctahedronGeometry(radius, 0);
  if (kind === 'dodecahedron') return new THREE.DodecahedronGeometry(radius, 0);
  if (kind === 'icosahedron') return new THREE.IcosahedronGeometry(radius, 0);
  return null;
}
