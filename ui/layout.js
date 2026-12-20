/** Shared layout helpers for the 3D workspace. */
export function watchCanvasSize({ stage, renderer, camera }) {
  const resize = () => {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  };

  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  resize();
  return () => observer.disconnect();
}

export function fitCameraToObjects({ THREE, stage, camera, orbit, objects }) {
  if (!camera || !orbit || !stage.clientWidth || !stage.clientHeight) return;

  const bounds = new THREE.Box3();
  for (const item of objects) {
    if (!item.mesh?.visible) continue;
    item.mesh.updateMatrixWorld(true);
    bounds.expandByObject(item.mesh);
  }

  if (bounds.isEmpty()) {
    orbit.target.set(0, 0, 0);
    camera.position.set(12, 11, 15);
    camera.zoom = 1;
  } else {
    const center = bounds.getCenter(new THREE.Vector3());
    const size = bounds.getSize(new THREE.Vector3());
    const radius = Math.max(size.length() * 0.5, 1);
    const aspect = stage.clientWidth / stage.clientHeight;
    const distance = radius / Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5))
      * 1.3 * Math.max(1, 1 / aspect);
    orbit.target.copy(center);
    camera.position.copy(center).addScaledVector(new THREE.Vector3(1.5, 1.2, 1.8).normalize(), distance);
    camera.zoom = 1;
  }

  camera.aspect = stage.clientWidth / stage.clientHeight;
  camera.updateProjectionMatrix();
  camera.lookAt(orbit.target);
  orbit.update();
}
