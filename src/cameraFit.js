import * as THREE from 'three';

// Fit every rotated card corner, including depth, inside the camera frustum.
export function fitLayout(targets, aspect, fov = 40, layout = 'table', width = 140, height = 184) {
  const direction = new THREE.Vector3(...(layout === 'grid' ? [1, 0.45, 1.4] : [0, 0, 1])).normalize();
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), direction).normalize();
  const up = new THREE.Vector3().crossVectors(direction, right);
  const corners = targets.flatMap(target => [-1, 1].flatMap(x => [-1, 1].map(y =>
    new THREE.Vector3(x * width / 2, y * height / 2, 0)
      .applyQuaternion(target.quaternion).add(target.position))));
  const center = corners.length ? new THREE.Box3().setFromPoints(corners).getCenter(new THREE.Vector3()) : new THREE.Vector3();
  const tanY = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  const tanX = tanY * Math.max(0.05, aspect);
  let distance = 500;
  for (const corner of corners) {
    const p = corner.clone().sub(center);
    distance = Math.max(distance, p.dot(direction) + 1.15 * Math.max(Math.abs(p.dot(right)) / tanX, Math.abs(p.dot(up)) / tanY));
  }
  return { position: center.clone().addScaledVector(direction, distance), center, distance };
}
