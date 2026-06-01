import * as THREE from "three";

/**
 * Procedural 3D fruit definitions. Each fruit is built from cheap primitives
 * so the whole thing stays light on phones, but with enough shading detail to
 * read as juicy 3D fruit.
 */

export const FRUIT_TYPES = [
  {
    name: "watermelon",
    radius: 1.05,
    scale: [1, 0.92, 1],
    rind: 0x1f7a3d,
    rindDark: 0x0f4d24,
    flesh: 0xff5b6e,
    juice: 0xff436b,
    seeds: true,
    points: 1,
  },
  {
    name: "orange",
    radius: 0.78,
    scale: [1, 1, 1],
    rind: 0xff8a1e,
    rindDark: 0xd96a00,
    flesh: 0xffb24d,
    juice: 0xff9d2e,
    seeds: false,
    points: 1,
  },
  {
    name: "lemon",
    radius: 0.62,
    scale: [1, 1.35, 1],
    rind: 0xf6d731,
    rindDark: 0xd4b400,
    flesh: 0xfff1a8,
    juice: 0xffe35a,
    seeds: false,
    points: 1,
  },
  {
    name: "apple",
    radius: 0.72,
    scale: [1, 1.02, 1],
    rind: 0xe23b4a,
    rindDark: 0x9c1f2c,
    flesh: 0xfff4e3,
    juice: 0xff6f7d,
    seeds: false,
    stem: true,
    points: 1,
  },
  {
    name: "lime",
    radius: 0.6,
    scale: [1, 1.05, 1],
    rind: 0x8ec63f,
    rindDark: 0x4f7d1e,
    flesh: 0xdcf2a0,
    juice: 0xb6e84e,
    seeds: false,
    points: 1,
  },
  {
    name: "plum",
    radius: 0.66,
    scale: [1, 1.05, 1],
    rind: 0x7b3aa8,
    rindDark: 0x4a1f6b,
    flesh: 0xffd36b,
    juice: 0xc06bff,
    seeds: false,
    points: 1,
  },
];

const SEG = 26;

function rindMaterial(color) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.42,
    metalness: 0.05,
  });
}

function fleshMaterial(color) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.85,
    metalness: 0.0,
    emissive: new THREE.Color(color).multiplyScalar(0.18),
  });
}

function addStem(group, r) {
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05 * r, 0.07 * r, 0.4 * r, 8),
    new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 })
  );
  stem.position.y = r * 0.95;
  stem.rotation.z = 0.2;
  group.add(stem);
  const leaf = new THREE.Mesh(
    new THREE.SphereGeometry(0.16 * r, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x3f9d4a, roughness: 0.7 })
  );
  leaf.scale.set(1.6, 0.25, 0.9);
  leaf.position.set(0.18 * r, r * 1.05, 0);
  group.add(leaf);
}

/** Build the intact fruit mesh. */
export function createWholeFruit(type) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(type.radius, SEG, SEG),
    rindMaterial(type.rind)
  );
  group.add(body);

  // watermelon stripes
  if (type.name === "watermelon") {
    for (let i = 0; i < 6; i++) {
      const stripe = new THREE.Mesh(
        new THREE.TorusGeometry(type.radius * 0.999, type.radius * 0.07, 6, 40, Math.PI),
        new THREE.MeshStandardMaterial({ color: type.rindDark, roughness: 0.5 })
      );
      stripe.rotation.y = (i / 6) * Math.PI * 2;
      stripe.rotation.x = Math.PI / 2;
      group.add(stripe);
    }
  }

  if (type.stem) addStem(group, type.radius);

  group.scale.set(...type.scale);
  group.userData.type = type;
  return group;
}

/**
 * Build a single fruit half: a top-dome (hemisphere) whose flat base at y = 0
 * is the cut face showing flesh. The two halves are oriented apart by the
 * caller at slice time so the cut aligns with the blade.
 */
function createHalf(type) {
  const r = type.radius;
  const half = new THREE.Group();

  // Outer rind dome (north pole -> equator) — flat circular base at y = 0.
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(r, SEG, SEG, 0, Math.PI * 2, 0, Math.PI / 2),
    rindMaterial(type.rind)
  );
  half.add(shell);

  // Inner flesh dome, slightly smaller so the rind reads as having thickness.
  const innerDome = new THREE.Mesh(
    new THREE.SphereGeometry(r * 0.88, SEG, SEG, 0, Math.PI * 2, 0, Math.PI / 2),
    fleshMaterial(type.flesh)
  );
  half.add(innerDome);

  // Flat flesh face filling the cut (normal pointing down, -Y).
  const face = new THREE.Mesh(
    new THREE.CircleGeometry(r * 0.97, SEG),
    fleshMaterial(type.flesh)
  );
  face.rotation.x = Math.PI / 2;
  half.add(face);

  // seeds scattered across the cut face
  if (type.seeds) {
    const seedMat = new THREE.MeshStandardMaterial({ color: 0x2a1a12, roughness: 0.6 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rad = r * (0.3 + 0.45 * Math.random());
      const seed = new THREE.Mesh(new THREE.SphereGeometry(r * 0.06, 6, 6), seedMat);
      seed.scale.set(0.5, 1, 1.8);
      seed.position.set(Math.cos(a) * rad, -0.01, Math.sin(a) * rad);
      half.add(seed);
    }
  }

  half.scale.set(...type.scale);
  return half;
}

export function createFruitHalves(type) {
  return [createHalf(type), createHalf(type)];
}

/** A bomb: dark sphere, metallic sheen, fuse + spark, danger glow. */
export function createBomb() {
  const group = new THREE.Group();
  const r = 0.8;
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(r, SEG, SEG),
    new THREE.MeshStandardMaterial({
      color: 0x14171c,
      roughness: 0.25,
      metalness: 0.85,
    })
  );
  group.add(body);

  // highlight ring to read as shiny
  const shine = new THREE.Mesh(
    new THREE.SphereGeometry(r * 0.4, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0x44505c, transparent: true, opacity: 0.5 })
  );
  shine.position.set(-r * 0.4, r * 0.4, r * 0.5);
  shine.scale.set(1, 0.7, 0.4);
  group.add(shine);

  // cap
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.32, r * 0.36, r * 0.3, 16),
    new THREE.MeshStandardMaterial({ color: 0x6b6f76, roughness: 0.4, metalness: 0.7 })
  );
  cap.position.y = r * 0.9;
  group.add(cap);

  // fuse
  const fuse = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.05, r * 0.05, r * 0.5, 8),
    new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.9 })
  );
  fuse.position.y = r * 1.25;
  fuse.rotation.z = 0.3;
  group.add(fuse);

  // spark
  const spark = new THREE.Mesh(
    new THREE.SphereGeometry(r * 0.12, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffd24d })
  );
  spark.position.set(r * 0.16, r * 1.5, 0);
  group.add(spark);
  group.userData.spark = spark;

  // danger light
  const light = new THREE.PointLight(0xff3b3b, 0.0, 6);
  light.position.y = r;
  group.add(light);
  group.userData.light = light;

  group.userData.isBomb = true;
  return group;
}
