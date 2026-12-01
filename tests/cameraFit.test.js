import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { fitLayout } from '../src/cameraFit.js';
import { computeAllLayouts } from '../src/layouts.js';

describe('camera framing', () => {
  for (const [width, height] of [[1440, 720], [768, 650], [390, 420], [844, 180]]) {
    for (const [layout, targets] of Object.entries(computeAllLayouts(200))) {
      it(`fits every ${layout} card at ${width}x${height}`, () => {
        const fit = fitLayout(targets, width / height, 40, layout);
        const camera = new THREE.PerspectiveCamera(40, width / height, 1, fit.distance * 3 + 10000);
        camera.position.copy(fit.position);
        camera.lookAt(fit.center);
        camera.updateMatrixWorld();
        for (const target of targets) for (const x of [-70, 70]) for (const y of [-92, 92]) {
          const p = new THREE.Vector3(x, y, 0).applyQuaternion(target.quaternion).add(target.position).project(camera);
          expect(Math.abs(p.x)).toBeLessThan(0.9);
          expect(Math.abs(p.y)).toBeLessThan(0.9);
          expect(p.z).toBeGreaterThan(-1);
          expect(p.z).toBeLessThan(1);
        }
      });
    }
  }
});
