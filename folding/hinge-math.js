export function hingeRotationMatrix(THREE, parentMatrix, edge, angle, progress, zSign = 1) {
  const a = new THREE.Vector3(edge[0][0], 0, zSign * edge[0][1]).applyMatrix4(parentMatrix);
  const b = new THREE.Vector3(edge[1][0], 0, zSign * edge[1][1]).applyMatrix4(parentMatrix);
  const axis = b.sub(a).normalize();
  const rotation = new THREE.Matrix4().makeRotationAxis(axis, angle * progress);
  return new THREE.Matrix4().makeTranslation(a.x, a.y, a.z)
    .multiply(rotation)
    .multiply(new THREE.Matrix4().makeTranslation(-a.x, -a.y, -a.z))
    .multiply(parentMatrix);
}

export function signedHingeAngle(axis, fromNormal, toNormal) {
  return Math.atan2(axis.dot(fromNormal.clone().cross(toNormal)), fromNormal.dot(toNormal));
}

/** Rotate one immutable reference point around a world-space hinge edge. */
export function rotatePointAroundEdge(THREE, point, edgeStart, edgeEnd, angle) {
  const axis = edgeEnd.clone().sub(edgeStart).normalize();
  const relative = point.clone().sub(edgeStart);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return edgeStart.clone()
    .add(relative.clone().multiplyScalar(c))
    .add(axis.clone().cross(relative).multiplyScalar(s))
    .add(axis.clone().multiplyScalar(axis.dot(relative) * (1 - c)));
}

/** Rebuild each face transform from the flat reference on every frame. */
export function buildHierarchicalFaceMatrices(THREE, faces, progress) {
  const matrices = new Array(faces.length);
  const active = new Set();
  const matrixFor = index => {
    if (matrices[index]) return matrices[index];
    if (active.has(index)) throw new Error(`Siklus hinge ditemukan pada bidang ${index + 1}`);
    active.add(index);
    const face = faces[index];
    if (face.parent < 0) {
      matrices[index] = face.rootMatrix?.clone() ?? new THREE.Matrix4();
    } else {
      matrices[index] = hingeRotationMatrix(
        THREE,
        matrixFor(face.parent),
        face.edge,
        face.angle,
        progress,
        face.zSign ?? 1,
      );
    }
    active.delete(index);
    return matrices[index];
  };
  faces.forEach((_, index) => matrixFor(index));
  return matrices;
}

/** Numerical position check for a rigid fold against its stored reference. */
export function measureRoundTripError(THREE, faces, matrices) {
  let maxVertexError = 0;
  let checkedVertices = 0;
  for (let index = 0; index < faces.length; index++) {
    const face = faces[index];
    if (!face.referencePoints || face.referencePoints.length !== face.points.length) continue;
    for (let pointIndex = 0; pointIndex < face.points.length; pointIndex++) {
      const actual = new THREE.Vector3(...face.points[pointIndex]).applyMatrix4(matrices[index]);
      const expected = new THREE.Vector3(...face.referencePoints[pointIndex]);
      maxVertexError = Math.max(maxVertexError, actual.distanceTo(expected));
      checkedVertices++;
    }
  }
  return { checkedVertices, maxVertexError };
}
