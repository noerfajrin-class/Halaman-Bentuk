export function trianglesAreCoplanar(THREE, a, b, vertices, angularTolerance = .99995, planeTolerance = 1e-4) {
  return a.normal.dot(b.normal) > angularTolerance &&
    Math.abs(a.normal.dot(vertices[b.ids[0]]) - a.plane) < planeTolerance;
}

export function edgeIncidenceSummary(edgeOwners) {
  const boundaryEdges = [...edgeOwners.values()].filter(owners => owners.length === 1).length;
  const nonManifoldEdges = [...edgeOwners.values()].filter(owners => owners.length > 2).length;
  return { boundaryEdges, nonManifoldEdges, closed: boundaryEdges === 0 && nonManifoldEdges === 0 };
}

export function triangleArea(a, b, c) {
  return b.clone().sub(a).cross(c.clone().sub(a)).length() / 2;
}
