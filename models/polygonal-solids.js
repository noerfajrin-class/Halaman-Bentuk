import { regularPolygonVertices } from '../mathematics/polygons.js?v=bbf9a35';

function extrudeProfile(THREE, points, height) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) shape.lineTo(x, y);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
  geometry.rotateX(Math.PI / 2);
  geometry.translate(0, height / 2, 0);
  return geometry;
}

export function createPolygonalSolid(THREE, kind, p) {
  if (kind === 'prism' || kind === 'polygon-prism') {
    const sides = kind === 'prism' ? 3 : Math.max(3, Math.floor(p.n || 5));
    return extrudeProfile(THREE, regularPolygonVertices(sides, p.r), p.h);
  }
  if (kind === 'pyramid' || kind === 'polygon-pyramid') {
    const sides = kind === 'pyramid' ? 4 : Math.max(3, Math.floor(p.n || 5));
    return new THREE.CylinderGeometry(0, p.r, p.h, sides, 1, false);
  }
  if (kind === 'wedge') {
    return extrudeProfile(THREE, [[-p.w / 2, -p.h / 2], [p.w / 2, -p.h / 2], [p.w / 2, p.h / 2]], p.d);
  }
  return null;
}
