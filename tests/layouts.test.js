import { describe, it, expect } from 'vitest';
import {
  computeTableTargets,
  computeSphereTargets,
  computeHelixTargets,
  computeGridTargets,
} from '../src/layouts.js';

function uniquePositionCount(targets) {
  const keys = new Set(
    targets.map(
      (obj) =>
        `${obj.position.x.toFixed(3)}|${obj.position.y.toFixed(3)}|${obj.position.z.toFixed(3)}`
    )
  );
  return keys.size;
}

describe('3D Layouts', () => {
  const COUNT = 200;

  it('generates 200 unique positions for the 20x10 table layout', () => {
    const targets = computeTableTargets(COUNT);
    expect(targets).toHaveLength(COUNT);
    expect(uniquePositionCount(targets)).toBe(COUNT);

    const xs = new Set(targets.map((t) => Math.round(t.position.x)));
    const ys = new Set(targets.map((t) => Math.round(t.position.y)));
    expect(xs.size).toBe(20);
    expect(ys.size).toBe(10);
  });

  it('generates 200 unique positions for the 5x4x10 grid layout', () => {
    const targets = computeGridTargets(COUNT);
    expect(targets).toHaveLength(COUNT);
    expect(uniquePositionCount(targets)).toBe(COUNT);

    const xs = new Set(targets.map((t) => Math.round(t.position.x)));
    const ys = new Set(targets.map((t) => Math.round(t.position.y)));
    const zs = new Set(targets.map((t) => Math.round(t.position.z)));
    expect(xs.size).toBe(5);
    expect(ys.size).toBe(4);
    expect(zs.size).toBe(10);
  });

  it('generates 200 positions on a sphere', () => {
    const radius = 920;
    const targets = computeSphereTargets(COUNT, radius);
    expect(targets).toHaveLength(COUNT);
    expect(uniquePositionCount(targets)).toBe(COUNT);

    for (const t of targets) {
      expect(t.position.length()).toBeCloseTo(radius, 3);
    }
  });

  it('generates a double helix with two strands offset by half a turn (PI)', () => {
    const radius = 950;
    const targets = computeHelixTargets(COUNT, radius);
    expect(targets).toHaveLength(COUNT);
    expect(uniquePositionCount(targets)).toBe(COUNT);

    // Adjacent pairs (0, 1), (2, 3), ... belong to strand 0 and strand 1 at the same y,
    // positioned on opposite sides of the cylinder (x0 = -x1, z0 = -z1).
    for (let i = 0; i < COUNT; i += 2) {
      const a = targets[i].position;
      const b = targets[i + 1].position;
      expect(a.y).toBeCloseTo(b.y, 4);
      expect(a.x).toBeCloseTo(-b.x, 4);
      expect(a.z).toBeCloseTo(-b.z, 4);
    }
  });
});
