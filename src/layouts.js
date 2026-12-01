import * as THREE from 'three';

export const LAYOUT_NAMES = ['table', 'sphere', 'helix', 'grid'];

/**
 * Recommended camera distance/position for each layout when resetting the view.
 */
export const LAYOUT_CAMERA_DEFAULTS = {
  table: { x: 0, y: 0, z: 2700 },
  sphere: { x: 0, y: 0, z: 2400 },
  helix: { x: 0, y: 0, z: 2700 },
  grid: { x: 0, y: 0, z: 3200 },
};

/**
 * Table layout: 20 columns × 10 rows.
 * Centers the grid around (0, 0, 0).
 */
export function computeTableTargets(count) {
  const cols = 20;
  const rows = Math.max(10, Math.ceil(count / cols));
  const xStep = 170;
  const yStep = 215;
  const targets = [];

  for (let i = 0; i < count; i += 1) {
    const col = i % cols;
    const row = Math.floor(i / cols);

    const object = new THREE.Object3D();
    object.position.x = (col - (cols - 1) / 2) * xStep;
    object.position.y = ((rows - 1) / 2 - row) * yStep;
    object.position.z = 0;
    targets.push(object);
  }

  return targets;
}

/**
 * Sphere layout: cards distributed around a sphere using a Fibonacci-like spherical spiral.
 */
export function computeSphereTargets(count, radius = 920) {
  const targets = [];
  const vector = new THREE.Vector3();

  for (let i = 0; i < count; i += 1) {
    const phi = Math.acos(-1 + (2 * i + 1) / Math.max(1, count));
    const theta = Math.sqrt(Math.max(1, count) * Math.PI) * phi;

    const object = new THREE.Object3D();
    object.position.setFromSphericalCoords(radius, phi, theta);

    vector.copy(object.position).multiplyScalar(2);
    object.lookAt(vector);
    targets.push(object);
  }

  return targets;
}

/**
 * Double helix layout: two intertwined strands offset by half a turn (Math.PI radians).
 */
export function computeHelixTargets(count, radius = 950) {
  const targets = [];
  const vector = new THREE.Vector3();
  const halfCount = Math.ceil(count / 2);
  const yStep = 18;
  const angleStep = 0.24;

  for (let i = 0; i < count; i += 1) {
    const strand = i % 2; // 0 or 1
    const step = Math.floor(i / 2);
    const theta = step * angleStep + strand * Math.PI;
    const y = ((halfCount - 1) / 2 - step) * yStep;

    const object = new THREE.Object3D();
    object.position.set(
      radius * Math.sin(theta),
      y,
      radius * Math.cos(theta)
    );

    vector.set(object.position.x * 2, object.position.y, object.position.z * 2);
    object.lookAt(vector);
    targets.push(object);
  }

  return targets;
}

/**
 * Grid layout: 5 columns × 4 rows × 10 depth layers (200 unique 3D positions).
 */
export function computeGridTargets(count) {
  const cols = 5;
  const rows = 4;
  const perLayer = cols * rows; // 20
  const totalLayers = Math.max(10, Math.ceil(count / perLayer));

  const xStep = 340;
  const yStep = 330;
  const zStep = 430;
  const targets = [];

  for (let i = 0; i < count; i += 1) {
    const col = i % cols;
    const row = Math.floor(i / cols) % rows;
    const layer = Math.floor(i / perLayer);

    const object = new THREE.Object3D();
    object.position.x = (col - (cols - 1) / 2) * xStep;
    object.position.y = ((rows - 1) / 2 - row) * yStep;
    object.position.z = ((totalLayers - 1) / 2 - layer) * zStep;
    targets.push(object);
  }

  return targets;
}

/**
 * Computes target Object3D transforms for all four required layouts.
 */
export function computeAllLayouts(count) {
  return {
    table: computeTableTargets(count),
    sphere: computeSphereTargets(count),
    helix: computeHelixTargets(count),
    grid: computeGridTargets(count),
  };
}
