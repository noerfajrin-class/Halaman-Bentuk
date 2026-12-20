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

export function ellipticalDomeGeometry(THREE, rx, ry, height, segments = 12, rows = 6) {
  const positions = [], indices = [];
  const around = Math.max(6, Math.round(segments)), vertical = Math.max(2, Math.round(rows));
  for (let j = 0; j <= vertical; j++) {
    const phi = (Math.PI / 2) * j / vertical;
    for (let i = 0; i <= around; i++) {
      const theta = 2 * Math.PI * i / around;
      positions.push(rx * Math.sin(phi) * Math.cos(theta), height * Math.cos(phi), ry * Math.sin(phi) * Math.sin(theta));
      if (i < around && j < vertical) {
        const a = j * (around + 1) + i, b = a + around + 1;
        indices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  const center = positions.length / 3;
  positions.push(0, 0, 0);
  const rim = vertical * (around + 1);
  for (let i = 0; i < around; i++) indices.push(center, rim + i + 1, rim + i);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function createCurvedSolid(THREE, kind, p) {
  const segments = p.segments || 48;
  if (kind === 'cylinder') return new THREE.CylinderGeometry(p.r, p.r, p.h, segments);
  if (kind === 'sphere') return new THREE.SphereGeometry(p.r, p.segments || 32, p.verticalSegments || 20);
  if (kind === 'hemisphere') return hemisphereGeometry(THREE, p.r, p.segments || 32, p.verticalSegments || 16);
  if (kind === 'elliptical-dome') return ellipticalDomeGeometry(THREE, p.rx || 2, p.ry || 2, p.h || 2, p.horizontalSegments || 12, p.domeVerticalSegments || 6);
  if (kind === 'cone') return new THREE.ConeGeometry(p.r, p.h, segments);
  if (kind === 'frustum') return new THREE.CylinderGeometry(p.topRadius ?? p.r * .45, p.r, p.h, p.n || segments);
  if (kind === 'half-cylinder' || kind === 'quarter-cylinder' || kind === 'elliptic-cylinder') {
    const points = [];
    if (kind === 'half-cylinder') {
      points.push([-p.r, 0], [p.r, 0]);
      for (let i = 0; i <= 48; i++) { const angle = Math.PI * i / 48; points.push([p.r * Math.cos(angle), p.r * Math.sin(angle)]); }
    } else if (kind === 'quarter-cylinder') {
      points.push([0, 0], [p.r, 0]);
      for (let i = 0; i <= 32; i++) { const angle = Math.PI * .5 * i / 32; points.push([p.r * Math.cos(angle), p.r * Math.sin(angle)]); }
    } else {
      for (let i = 0; i < 64; i++) { const angle = 2 * Math.PI * i / 64; points.push([(p.w / 2) * Math.cos(angle), (p.d / 2) * Math.sin(angle)]); }
    }
    return extrudeProfile(THREE, points, p.h);
  }
  if (kind === 'pipe') {
    const outer = new THREE.Path(); outer.absarc(0, 0, p.r, 0, Math.PI * 2, false);
    const shape = new THREE.Shape(outer.getPoints(64));
    const hole = new THREE.Path(); hole.absarc(0, 0, Math.max(.05, p.r - (p.wall || .35)), 0, Math.PI * 2, true); shape.holes.push(hole);
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: p.h, bevelEnabled: false, curveSegments: 48 });
    geometry.rotateX(Math.PI / 2); geometry.translate(0, p.h / 2, 0); return geometry;
  }
  if (kind === 'torus') return new THREE.TorusGeometry(p.r, p.tube || p.r * .25, p.verticalSegments || 16, segments);
  return null;
}
