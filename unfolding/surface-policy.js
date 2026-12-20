const APPROXIMATE_KINDS = new Set(['sphere', 'hemisphere', 'cylinder', 'cone', 'ellipsoid', 'elliptical-dome', 'torus', 'half-cylinder', 'quarter-cylinder', 'elliptic-cylinder', 'pipe']);

export function classifySurfacePatch({ kind, members, vertices, triangles, sourceHole, sourcePosition, sourceRadius, sourceScale }) {
  if (kind === 'sphere') {
    const radius = sourceRadius * sourceScale;
    const center = sourcePosition;
    const onSphere = members.every(ti => triangles[ti].ids.every(id => Math.abs(vertices[id].distanceTo(center) - radius) < .08));
    if (onSphere) return 'facet';
  }
  if (kind === 'csg' && sourceHole?.kind === 'sphere') {
    const scale = Math.max(sourceHole.mesh.scale.x, sourceHole.mesh.scale.y, sourceHole.mesh.scale.z);
    const radius = sourceHole.dims.r * scale;
    const center = sourceHole.mesh.position;
    if (members.every(ti => triangles[ti].ids.every(id => Math.abs(vertices[id].distanceTo(center) - radius) < .08))) return 'facet';
  }
  if (APPROXIMATE_KINDS.has(kind) && members.length <= 2) return 'facet';
  return 'planar';
}

export function netAccuracy(kind, hasFacets) {
  return kind === 'csg' || hasFacets || APPROXIMATE_KINDS.has(kind) ? 'Approximate Net' : 'Exact Net';
}
