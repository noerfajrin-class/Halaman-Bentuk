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
