// Spectators face local +z. The same seat plan drives both crowd detail levels.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const rows = 12, rise = 0.54, tread = 0.96, blockWidth = 17;
const centres = [-25.5, -8.5, 8.5, 25.5];
const poses = ['watch', 'lean', 'clap', 'stand', 'wave', 'cheer', 'flag'] as const;
type Pose = typeof poses[number];
type Point = [number, number, number];
type Fan = { pose: Pose; size: number; turn: number; shirt: number };
type Seat = { x: number; y: number; z: number; fan?: Fan };
const jackets = [0x263446, 0xddded6, 0x233e60, 0xa33332, 0xf4eee2, 0x74786b, 0x35383d, 0x23837e, 0xf38937];

export function layOutStand(rnd: () => number, homeColour = 0x355789) {
  const seats: Seat[] = [];
  const sections = centres.map(() => rnd() < 0.5 ? homeColour : jackets[Math.floor(rnd() * jackets.length)]);
  for (let row = 0; row < rows; row++) {
    for (const [block, centre] of centres.entries()) {
      for (let col = 0; col < 23; col++) {
        const seat: Seat = { x: centre + (col - 11) * 0.68, y: (row + 1) * rise, z: -row * tread };
        if (rnd() < 0.9) {
          const p = rnd();
          const pose = p < 0.34 ? 'watch' : p < 0.62 ? 'lean' : p < 0.78 ? 'clap' : p < 0.88 ? 'stand' : p < 0.95 ? 'wave' : p < 0.988 ? 'cheer' : 'flag';
          seat.fan = { pose, size: 0.86 + rnd() * 0.21, turn: (rnd() - 0.5) * 0.7,
            shirt: rnd() < 0.32 ? sections[block] : jackets[Math.floor(rnd() * jackets.length)] };
        }
        seats.push(seat);
      }
    }
  }
  return { seats, aisles: [-blockWidth, 0, blockWidth] };
}

const up = new THREE.Vector3(0, 1, 0);
function between(a: Point, b: Point, bottom: number, top: number, segments: number, open = false) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  const axis = end.clone().sub(start);
  const g = new THREE.CylinderGeometry(top, bottom, axis.length(), segments, 1, open);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, axis.normalize()));
  return g.translate(...start.lerp(end, 0.5).toArray());
}

function coloured(g: THREE.BufferGeometry, tint: number) {
  const color = new THREE.Color(tint), n = g.attributes.position.count, rgb = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) color.toArray(rgb, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  return g;
}

const crowdClock = { value: 0 };
export function setCrowdTime(seconds: number) { crowdClock.value = seconds; }
const fanMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
fanMaterial.onBeforeCompile = shader => {
  shader.uniforms.crowdTime = crowdClock;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nuniform float crowdTime;\nattribute float fabric;\nattribute vec3 gesture;')
    .replace('#include <color_vertex>', `#include <color_vertex>
      // Only the shirt and cap use the team colour. Skin varies independently of clothing.
      float tone = fract(sin(dot(instanceMatrix[3].xz, vec2(27.1, 13.7))) * 4173.7);
      if (fabric < 0.5) vColor.rgb = color;
      if (fabric > 1.5) vColor.rgb = mix(vec3(.23,.105,.062),vec3(.85,.57,.39),tone) * color;`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      float beat = sin(crowdTime * (3.7 + tone * 2.6) + instanceMatrix[3].x * 2.3);
      transformed += gesture * beat;`);
};

// Meshes are baked once per pose and instanced across the whole circuit.
function fanGeometry(pose: Pose, detailed: boolean) {
  const pieces: THREE.BufferGeometry[] = [];
  const sides = detailed ? 8 : 3;
  const add = (g: THREE.BufferGeometry, color: number, fabric = 0, gesture: Point = [0, 0, 0], pivot?: Point) => {
    const pos = g.attributes.position, motion = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const weight = pivot ? Math.min(1, Math.hypot(pos.getX(i) - pivot[0], pos.getY(i) - pivot[1], pos.getZ(i) - pivot[2]) / 0.55) : 0;
      for (let k = 0; k < 3; k++) motion[i * 3 + k] = gesture[k] * weight;
    }
    g.setAttribute('gesture', new THREE.BufferAttribute(motion, 3));
    g.setAttribute('fabric', new THREE.BufferAttribute(new Float32Array(pos.count).fill(fabric), 1));
    pieces.push(coloured(g, color));
  };
  const oval = (p: Point, radii: Point) => new THREE.SphereGeometry(1, sides, detailed ? 6 : 3).scale(...radii).translate(...p);
  const standing = pose === 'stand' || pose === 'cheer' || pose === 'flag';
  const hip = standing ? 0.89 : 0.48, hipZ = standing ? 0.32 : -0.09;
  const lean = pose === 'lean' ? 0.16 : 0.025;
  const shoulder = hip + 0.46, chestZ = hipZ + lean;
  const head: Point = [0, shoulder + 0.19, chestZ + 0.025];
  // Tapered waist, chest and shoulders give jackets and T-shirts a human silhouette.
  const torso = new THREE.LatheGeometry([[0.15, 0], [0.18, .09], [.16, .22], [.216, .40], [.192, .46], [.083, .50]]
    .map(([x, y]) => new THREE.Vector2(x, y)), sides);
  torso.scale(1, 1, 0.72);
  const pos = torso.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getZ(i) + lean * pos.getY(i) / 0.46);
  torso.translate(0, hip, hipZ); add(torso, 0xffffff, 1);
  add(oval(head, [.102, .135, .105]), 0xffffff, 2);
  if (detailed) {
    add(oval([0, shoulder + 0.067, chestZ], [.062, .08, .063]), 0xf4ebdf, 2);
    add(oval([0, head[1] - .001, head[2] + .092], [.028, .037, .035]), 0xffffff, 2);
    const cheek = head[2] + .097;
    for (const side of [-1, 1]) {
      add(oval([side * .038, head[1] + .032, cheek], [.017, .007, .009]), 0x423630);
      add(oval([side * .10, head[1] + .003, head[2] - .004], [.018, .032, .02]), 0xf4e3d9, 2);
    }
    const cap = pose === 'watch' || pose === 'wave' || pose === 'stand';
    const hair = new THREE.SphereGeometry(1, sides, 4, 0, 2 * Math.PI, 0, cap ? 1.33 : 1.65);
    hair.scale(.108, .112, .11).translate(0, head[1] + .052, head[2] - .006);
    add(hair, cap ? 0xdedede : pose === 'lean' ? 0x433026 : 0x65452e, cap ? 1 : 0);
    if (cap) add(oval([0, head[1] + .086, head[2] + .084], [.105, .014, .091]), 0xd6d6d6, 1);
    if (pose === 'clap') add(oval([0, head[1] + .015, head[2] - .10], [.085, .13, .066]), 0x563b2c);
  }
  if (detailed && (pose === 'lean' || pose === 'stand')) {
    // Open jacket with the T-shirt showing down the front.
    add(oval([0, hip + .29, hipZ + lean * .65 + .105], [.060, .185, .028]), 0xc6c7bd);
  }
  for (const side of [-1, 1]) {
    const thigh: Point = [side * .095, hip + .045, hipZ];
    const knee: Point = [side * .126, standing ? .48 : .46, standing ? hipZ + .025 : hipZ + .38];
    const ankle: Point = [side * .138, .09, knee[2] - (standing ? .04 : .065)];
    add(between(thigh, knee, .095, .077, sides, !detailed), 0x354358);
    add(between(knee, ankle, .076, .053, sides, !detailed), 0x354358);
    if (detailed) add(oval([ankle[0], .066, ankle[2] + .054], [.074, .061, .139]), 0x353638);
    const pivot: Point = [side * .182, shoulder - .015, chestZ];
    let elbow: Point = [side * .232, shoulder - .245, chestZ + .06];
    let hand: Point = [side * .14, hip + .1, knee[2] - .035];
    let gesture: Point = [0, 0, 0];
    if (pose === 'cheer' || (pose === 'wave' || pose === 'flag') && side === 1) {
      elbow = [side * .355, shoulder + .15, chestZ + .035];
      hand = [side * .38, shoulder + .405, chestZ + .08];
      gesture = [pose === 'flag' ? .028 : side * .095, .012, .035];
    } else if (pose === 'clap') {
      elbow = [side * .245, shoulder - .18, chestZ + .095];
      hand = [side * .09, shoulder + .03, chestZ + .27];
      gesture = [-side * .066, .016, .012];
    } else if (standing) {
      hand = [side * .225, shoulder - .49, chestZ + .11];
    }
    const cuff = pivot.map((n, k) => n + (elbow[k] - n) * 0.68) as Point;
    add(between(pivot, detailed ? cuff : elbow, .09, .065, sides, !detailed), 0xffffff, 1, gesture, pivot);
    if (detailed) add(between(cuff, elbow, .057, .05, sides), 0xffffff, 2, gesture, pivot);
    add(between(elbow, hand, .055, .033, sides, !detailed), 0xffffff, 2, gesture, pivot);
    if (pose === 'flag' && side === 1) {
      const [x, y, z] = hand;
      add(between([x, y - .08, z], [x, y + .49, z], .013, .012, 5), 0xb3a697, 0, gesture, pivot);
      for (let k = 0; k < 3; k++) {
        const cloth = new THREE.PlaneGeometry(.51, .095, 6, 1);
        const p = cloth.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const u = p.getX(i) / .51 + .5;
          p.setXYZ(i, x + u * .51, y + .45 - k * .095 + p.getY(i) - .09 * u, z + Math.sin(u * 7) * .045 * u);
        }
        cloth.computeVertexNormals();
        add(cloth, k === 1 ? 0xe8e6da : 0xffffff, k === 1 ? 0 : 1, gesture, pivot);
        const reverse = cloth.clone();
        const idx = reverse.index!;
        for (let i = 0; i < idx.count; i += 3) {
          const first = idx.getX(i);
          idx.setX(i, idx.getX(i + 2)); idx.setX(i + 2, first);
        }
        reverse.computeVertexNormals();
        add(reverse, k === 1 ? 0xe8e6da : 0xffffff, k === 1 ? 0 : 1, gesture, pivot);
      }
    }
    if (detailed) add(oval(hand, [.044, .065, .04]), 0xffffff, 2, gesture, pivot);
  }
  return mergeGeometries(pieces)!;
}

const models = new Map<string, THREE.BufferGeometry>();
function crowd(seats: Seat[], detailed: boolean) {
  const group = new THREE.Group(), person = new THREE.Object3D(), tint = new THREE.Color();
  for (const pose of poses) {
    const occupied = seats.filter(s => s.fan?.pose === pose);
    if (!occupied.length) continue;
    const key = pose + detailed;
    if (!models.has(key)) models.set(key, fanGeometry(pose, detailed));
    const batch = new THREE.InstancedMesh(models.get(key)!, fanMaterial, occupied.length);
    occupied.forEach(({ x, y, z, fan }, i) => {
      person.position.set(x, y, z); person.scale.setScalar(fan!.size); person.rotation.y = fan!.turn;
      person.updateMatrix(); batch.setMatrixAt(i, person.matrix); batch.setColorAt(i, tint.setHex(fan!.shirt));
    });
    batch.receiveShadow = true; group.add(batch);
  }
  return group;
}

const structureMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
const seatsMaterial = new THREE.MeshStandardMaterial({ roughness: 0.67, color: 0x52677b });
const chair = mergeGeometries([
  new THREE.BoxGeometry(.49, .09, .40).translate(0, .41, -.096),
  new THREE.BoxGeometry(.48, .29, .065).rotateX(-.12).translate(0, .56, -.278),
  new THREE.BoxGeometry(.16, .38, .14).translate(0, .19, -.16),
])!;

const frames = new Map<boolean, THREE.BufferGeometry>();
function terrace(aisles: number[], covered: boolean) {
  const parts: THREE.BufferGeometry[] = [];
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: number, pitch = 0) =>
    parts.push(coloured(new THREE.BoxGeometry(w, h, d).rotateX(pitch).translate(x, y, z), color));
  const steel = 0x515d64, rail = 0xa0a8a9, concrete = 0xa09e97;
  const bar = (a: Point, b: Point, radius = .065) => parts.push(coloured(between(a, b, radius, radius, 5), steel));
  for (let r = 0; r < rows; r++) {
    const top = (r + 1) * rise, z = -r * tread;
    for (const x of centres) box(15.5, top, tread, x, top / 2, z, concrete);
    for (const x of aisles) {
      for (let k = 0; k < 2; k++) {
        const height = top - k * rise / 2, depth = z + (k - .5) * tread / 2;
        box(1.5, height, tread / 2, x, height / 2, depth, concrete);
        box(1.46, .018, .065, x, height + .009, depth + .19, 0xd9b656);
      }
    }
  }
  const back = -(rows - 1) * tread;
  for (const x of aisles) {
    bar([x, rise + .76, .22], [x, rows * rise + .76, back + .22], .034);
    for (const r of [0, 3, 6, 9, 11]) bar([x, (r + 1) * rise, -r * tread + .22], [x, (r + 1) * rise + .76, -r * tread + .22], .03);
  }
  // Cantilever trusses keep the view clear from the front seats.
  if (covered) {
    box(70.5, .18, 14.3, 0, 10.6, -5, 0xc2c7c7, -.06);
    box(70.5, .33, .12, 0, 10.91, 2.12, 0x64747d);
    for (let k = 0; k < 6; k++) {
      const x = -33 + k * 13.2;
      box(.23, 10.18, .29, x, 5.09, -11.2, steel);
      bar([x, 8.75, -11.2], [x, 10.92, 2.03], .09);
      bar([x, 10.09, -11.2], [x, 10.92, 2.03], .09);
      for (let i = 0; i < 4; i++) {
        const u = i / 4, v = (i + 1) / 4;
        bar([x, 8.75 + 2.17 * u, -11.2 + 13.23 * u], [x, 10.09 + .83 * v, -11.2 + 13.23 * v], .046);
      }
    }
    for (let x = -34; x <= 34; x += 2) box(.055, .06, 14.3, x, 10.71, -5, 0xa2a8a8, -.06);
  } else {
    for (const height of [.55, 1.04]) box(68, .06, .06, 0, rows * rise + height, back - .4, rail);
    for (let x = -34; x <= 34; x += 4) bar([x, rows * rise, back - .4], [x, rows * rise + 1.04, back - .4], .04);
  }
  for (const x of centres) {
    for (const y of [.57, 1.02]) box(15.5, .055, .055, x, rise + y, .76, rail);
    for (const dx of [-7.7, -4, 0, 4, 7.7]) bar([x + dx, 0, .76], [x + dx, rise + 1.02, .76], .04);
  }
  return mergeGeometries(parts)!;
}

export function makeGrandstand(rnd: () => number, circuit: string, covered = true, groundAt = (_x: number, _z: number) => 0) {
  const supporterColours: Record<string, number> = { Monza: 0xbf262c, Zandvoort: 0xed842f, Silverstone: 0xda712d, Interlagos: 0xe8be3e };
  const { seats, aisles } = layOutStand(rnd, supporterColours[circuit] ?? 0x455e78);
  const stand = new THREE.Group();
  stand.name = 'grandstand';
  // Keep the first tread in each aisle clear of the hill while allowing soil below the higher rows.
  let base = -Infinity, low = Infinity;
  for (let r = 0; r < rows; r++) {
    for (let x = -34; x <= 34; x += 4) {
      const y = groundAt(x, (.5 - r) * tread);
      base = Math.max(base, y - r * rise); low = Math.min(low, y);
    }
  }
  stand.position.y = base;
  const depth = base - low + .2;
  const footing = new THREE.Mesh(coloured(new THREE.BoxGeometry(68, depth, rows * tread), 0x96948e), structureMaterial);
  footing.position.set(0, -depth / 2, -(rows - 1) * tread / 2);
  footing.receiveShadow = true; stand.add(footing);
  if (!frames.has(covered)) frames.set(covered, terrace(aisles, covered));
  const frame = new THREE.Mesh(frames.get(covered)!, structureMaterial);
  frame.castShadow = frame.receiveShadow = true; stand.add(frame);
  const chairs = new THREE.InstancedMesh(chair, seatsMaterial, seats.length);
  const m = new THREE.Matrix4();
  seats.forEach(({ x, y, z }, i) => chairs.setMatrixAt(i, m.makeTranslation(x, y, z)));
  chairs.receiveShadow = true; stand.add(chairs);

  const people = new THREE.LOD();
  people.name = 'spectators';
  people.addLevel(crowd(seats, true), 0);
  people.addLevel(crowd(seats, false), 130, .12);
  stand.add(people);
  stand.userData.fans = seats.filter(s => s.fan).length;
  return stand;
}
