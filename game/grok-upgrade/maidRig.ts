import * as THREE from "three";

/**
 * Drives the skinned maid in maid.glb.
 *
 * The bind pose IS the reference picture (leaning in, duster on the shelf), and every
 * bone is exported with an identity rotation. So a "delta" of identity means "exactly
 * as in the picture", and all motion is written as world-space deltas from it.
 * Model space: +Z forward, +Y up, metres, feet on y = 0.
 */
const BONES = [
  "pelvis", "spine", "chest", "neck", "head", "thighN", "calfN", "footN", "thighF", "calfF", "footF",
  "armN", "foreN", "handN", "hair1", "hair2", "skirtF", "skirtB", "armF", "foreF", "handF",
] as const;
type Bone = (typeof BONES)[number];
const PARENT: Record<Bone, Bone | null> = {
  pelvis: null, spine: "pelvis", chest: "spine", neck: "chest", head: "neck",
  thighN: "pelvis", calfN: "thighN", footN: "calfN", thighF: "pelvis", calfF: "thighF", footF: "calfF",
  armN: "chest", foreN: "armN", handN: "foreN", hair1: "head", hair2: "hair1", skirtF: "pelvis", skirtB: "pelvis",
  armF: "chest", foreF: "armF", handF: "foreF",
};

export interface MaidInput {
  /** seconds since the previous frame */
  dt: number;
  /** 4 = one full gait cycle */
  phase: number;
  walk: number;
  dust: number;
  bow: number;
  kneel: number;
  /** world height the duster should reach while dusting */
  reachY: number;
  /** yaw rate (rad/s), swings hair and skirt */
  turn: number;
}

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const I = new THREE.Quaternion();
const rot = (axis: THREE.Vector3, a: number) => new THREE.Quaternion().setFromAxisAngle(axis, a);
const lerp = THREE.MathUtils.lerp;

/**
 * The atlas holds the picture, a painted back and the parts the picture hides. Each vertex
 * carries two texture positions and a blend factor, so the sources fade into each other.
 * A share of the colour is emitted because the picture already contains its own light.
 */
export function maidMaterial(src: THREE.MeshStandardMaterial, glow = 0.34) {
  const map = src.map!;
  map.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.82, metalness: 0, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uGlow = { value: glow };
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 uv1;\nattribute float _blend;\nvarying vec2 vUvB;\nvarying float vBlend;")
      .replace("#include <uv_vertex>", "#include <uv_vertex>\nvUvB = uv1;\nvBlend = _blend;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uGlow;\nvarying vec2 vUvB;\nvarying float vBlend;")
      .replace("#include <map_fragment>", "diffuseColor *= mix(texture2D(map, vMapUv), texture2D(map, vUvB), smoothstep(0.15, 0.85, vBlend));")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += diffuseColor.rgb * uGlow;");
  };
  return mat;
}

export class MaidRig {
  private nodes = {} as Record<Bone, THREE.Object3D>;
  private rest = {} as Record<Bone, THREE.Vector3>;
  private off = {} as Record<Bone, THREE.Vector3>;
  private q = {} as Record<Bone, THREE.Quaternion>;
  private p = {} as Record<Bone, THREE.Vector3>;
  private lean: THREE.Quaternion;
  private t = 0;
  private hair = { x: 0, vx: 0, z: 0, vz: 0 };
  private skirt = { x: 0, vx: 0, z: 0, vz: 0 };

  constructor(root: THREE.Object3D) {
    for (const b of BONES) {
      const n = root.getObjectByName(b);
      if (!n) throw new Error(`maid.glb: bone "${b}" is missing`);
      this.nodes[b] = n;
      this.off[b] = n.position.clone();
      const par = PARENT[b];
      this.rest[b] = par ? this.rest[par].clone().add(n.position) : n.position.clone();
      this.q[b] = new THREE.Quaternion();
      this.p[b] = this.rest[b].clone();
    }
    const up = this.rest.neck.clone().sub(this.rest.pelvis).normalize();
    this.lean = new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3(0.02, 1, 0.1).normalize());
  }

  private aim(from: Bone, to: Bone, target: THREE.Vector3, w: number) {
    const d = this.rest[to].clone().sub(this.rest[from]).normalize();
    return I.clone().slerp(new THREE.Quaternion().setFromUnitVectors(d, target.normalize()), w);
  }

  private spring(s: { x: number; vx: number; z: number; vz: number }, tx: number, tz: number, k: number, c: number, dt: number) {
    s.vx += ((tx - s.x) * k - s.vx * c) * dt;
    s.vz += ((tz - s.z) * k - s.vz * c) * dt;
    s.x = THREE.MathUtils.clamp(s.x + s.vx * dt, -0.6, 0.6);
    s.z = THREE.MathUtils.clamp(s.z + s.vz * dt, -0.6, 0.6);
  }

  update(i: MaidInput) {
    const dt = Math.min(i.dt, 0.04);
    this.t += dt;
    const { q } = this;
    const t = this.t;
    const w = i.walk;
    const a = (i.phase / 4) * Math.PI * 2;
    const breathe = Math.sin(t * 1.7) * 0.012;
    const shift = Math.sin(t * 0.55) * (1 - w) * (1 - i.dust) * (1 - i.kneel);

    // how far the body has left the pose in the picture (0) for an upright stance (1)
    const up = Math.max(w, i.kneel, i.bow) * 0.94 * (1 - i.dust);

    // ---- torso
    const twist = Math.sin(a) * 0.1 * w;
    const bowA = i.bow * 0.62 + w * 0.05;
    const sweep = Math.sin(t * 5.2) * i.dust;
    q.pelvis.copy(I).slerp(this.lean, up * 0.55).premultiply(rot(Y, twist)).premultiply(rot(Z, Math.cos(a) * 0.035 * w + shift * 0.012));
    q.pelvis.premultiply(rot(X, bowA * 0.35));
    q.spine.copy(I).slerp(this.lean, up * 0.85).premultiply(rot(Y, -twist * 0.3)).premultiply(rot(X, bowA * 0.75 + sweep * 0.012));
    q.chest.copy(I).slerp(this.lean, up).premultiply(rot(Y, -twist + sweep * 0.03)).premultiply(rot(X, bowA + breathe)).premultiply(rot(Z, -shift * 0.012));
    q.neck.copy(I).slerp(this.lean, up * 0.5).premultiply(rot(X, bowA * 0.8 + breathe * 0.5));
    q.head.copy(rot(Y, shift * 0.07 - twist * 0.3 + sweep * 0.02)).premultiply(rot(X, w * 0.05 + i.bow * 0.75 + i.kneel * 0.12 + breathe * 0.6)).premultiply(rot(Z, shift * 0.02));

    // ---- legs: aim each segment, so the stride is independent of the bind pose
    const legs = Math.max(w, i.kneel, i.bow);
    for (const [th, ca, fo, ph, side] of [["thighN", "calfN", "footN", 0, -1], ["thighF", "calfF", "footF", Math.PI, 1]] as const) {
      const s = Math.sin(a + ph);
      const swing = Math.max(0, Math.cos(a + ph)); // leg travelling forward
      let hip = s * 0.46 * w + 0.05;
      let knee = (swing * swing * 0.92 + 0.1 + Math.max(0, -s) * 0.12) * w + 0.03;
      hip += swing * 0.12 * w;
      hip = lerp(hip, side < 0 ? 0.25 : 0.05, i.kneel);
      knee = lerp(knee, side < 0 ? 1.72 : 1.5, i.kneel);
      const lat = side * 0.02;
      const shin = hip - knee;
      q[th].copy(this.aim(th, ca, new THREE.Vector3(lat, -Math.cos(hip), Math.sin(hip)), legs)).premultiply(rot(Y, twist * w));
      q[ca].copy(this.aim(ca, fo, new THREE.Vector3(-lat, -Math.cos(shin), Math.sin(shin)), legs));
      // shoes point forward and roll heel → toe
      const pitch = side > 0 ? 0.62 : 0; // the far shoe is up on its toes in the picture
      const roll = lerp(-Math.max(0, s) * 0.26 + Math.max(0, -s) * 0.42 + swing * 0.18, 2.55, i.kneel);
      q[fo].copy(I).slerp(rot(X, roll).multiply(rot(X, -pitch)).multiply(rot(Y, -0.36)), legs);
    }

    // ---- arm with the duster
    const lift = THREE.MathUtils.clamp((i.reachY - 1.2) * 1.05, -0.5, 0.75) * i.dust;
    const armSwing = -Math.sin(a) * 0.12 * w;
    const lower = up * 0.16;
    q.armN.copy(rot(X, -lift * 0.75 + armSwing + lower)).premultiply(rot(Y, sweep * 0.07));
    q.foreN.copy(rot(X, -lift * 0.55 + armSwing * 1.3 - lower * 0.6)).premultiply(rot(Y, sweep * 0.2));
    q.handN.copy(rot(X, -lift * 0.3 + armSwing)).premultiply(rot(Y, sweep * 0.3)).premultiply(rot(Z, Math.cos(t * 5.2) * 0.14 * i.dust));
    if (i.bow > 0) for (const b of ["armN", "foreN", "handN"] as const) q[b].premultiply(rot(X, bowA * 0.7));

    // ---- free arm hangs from the shoulder and swings against the legs
    const free = Math.sin(a) * 0.42 * w - bowA * 0.25;
    q.armF.copy(rot(X, free * 0.8 - 0.06 + breathe)).premultiply(rot(Z, up * 0.06));
    q.foreF.copy(rot(X, free - 0.12 * w - i.kneel * 0.5)).premultiply(rot(Z, up * 0.03));
    q.handF.copy(rot(X, free * 1.1 - 0.08 * w - i.kneel * 0.4));

    // ---- hair and skirt lag behind on springs
    this.spring(this.hair, w * 0.1 + Math.sin(a * 2) * 0.05 * w - bowA * 0.2, -i.turn * 0.05 + Math.sin(a) * 0.06 * w, 60, 7, dt);
    this.spring(this.skirt, Math.sin(a * 2 + 0.6) * 0.07 * w, -i.turn * 0.035 + Math.sin(a) * 0.05 * w, 90, 10, dt);
    q.hair1.copy(I).slerp(this.lean, up * 0.55).premultiply(rot(X, this.hair.x * 0.5 + bowA * 0.5)).premultiply(rot(Z, this.hair.z * 0.5));
    q.hair2.copy(I).slerp(this.lean, up * 0.75).premultiply(rot(X, this.hair.x + bowA * 0.5)).premultiply(rot(Z, this.hair.z));
    // the cloth is pushed by whichever thigh is in front / behind
    const reach = Math.abs(Math.sin(a)) * 0.2 * w + i.kneel * 0.12;
    q.skirtF.copy(I).slerp(this.lean, up * 0.5).premultiply(rot(X, -reach + this.skirt.x)).premultiply(rot(Z, this.skirt.z));
    q.skirtB.copy(I).slerp(this.lean, up * 0.55).premultiply(rot(X, reach * 0.8 + this.skirt.x)).premultiply(rot(Z, this.skirt.z));

    this.solve();
  }

  /** world deltas → local rotations, then plant the lower foot on the floor */
  private solve() {
    const { q, p, off, rest, nodes } = this;
    const inv = new THREE.Quaternion();
    let ground = Infinity;
    for (const b of BONES) {
      const par = PARENT[b];
      if (!par) {
        p[b].copy(rest[b]);
        nodes[b].quaternion.copy(q[b]);
        continue;
      }
      p[b].copy(off[b]).applyQuaternion(q[par]).add(p[par]);
      nodes[b].quaternion.copy(inv.copy(q[par]).invert().multiply(q[b]));
    }
    // sole points under each ankle: heel and toe, in bind space
    for (const [fo, toe] of [["footN", [0.03, 0.03, 0.15]], ["footF", [0.05, 0.05, 0.06]]] as const) {
      const y0 = fo === "footF" ? 0.065 : 0;
      const ank = rest[fo];
      const f = fo === "footF";
      for (const c of f ? [[ank.x - 0.02, y0, ank.z - 0.05], [ank.x + 0.07, 0.05, ank.z + 0.11]] : [[ank.x - 0.03, y0, ank.z - 0.03], [ank.x + toe[0] + 0.03, 0.005, ank.z + toe[2]]]) {
        const v = new THREE.Vector3(c[0]! - ank.x, c[1]! - ank.y, c[2]! - ank.z).applyQuaternion(q[fo]).add(p[fo]);
        ground = Math.min(ground, v.y);
      }
    }
    for (const k of ["calfN", "calfF"] as const) ground = Math.min(ground, p[k].y - 0.065);
    nodes.pelvis.position.copy(off.pelvis);
    nodes.pelvis.position.y -= ground;
  }
}
