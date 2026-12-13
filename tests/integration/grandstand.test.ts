import * as THREE from 'three';
import { expect, it } from 'vitest';
import { makeGrandstand } from '../../src/grandstand';

it('draws the same audience with less geometry when the camera moves away', () => {
  const stand = makeGrandstand(Math.random, 'Silverstone');
  const lod = stand.getObjectByName('spectators') as THREE.LOD;
  const camera = new THREE.PerspectiveCamera();
  function renderedAt(distance: number) {
    camera.position.z = distance;
    camera.updateMatrixWorld();
    lod.update(camera);
    let fans = 0, triangles = 0;
    lod.traverseVisible(o => {
      const mesh = o as THREE.InstancedMesh;
      if (!mesh.isInstancedMesh) return;
      fans += mesh.count;
      triangles += mesh.count * (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3;
    });
    return { fans, triangles };
  }
  const trackside = renderedAt(25), distant = renderedAt(500);
  expect(trackside.fans).toBeGreaterThan(300);
  expect(distant.fans).toBe(trackside.fans);
  expect(distant.triangles).toBeLessThan(trackside.triangles / 3);
});


it('keeps front-row seating above an uphill site with support down to the low end', () => {
  const ground = (x: number) => x * .08;
  const stand = makeGrandstand(Math.random, 'Spa-Francorchamps', true, ground);
  const bounds = new THREE.Box3().setFromObject(stand);
  expect(stand.position.y + .5).toBeGreaterThan(ground(33));
  expect(bounds.min.y).toBeLessThanOrEqual(ground(-33));
});
