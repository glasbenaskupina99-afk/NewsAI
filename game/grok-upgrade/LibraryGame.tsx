import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { OCCLUDERS, POSTS, type Face, type Rect } from "@/game/level";
import { sim } from "@/game/sim";

/*
 * Upgraded renderer for "Prah v dvorani".
 * Game logic (sim.ts, level.ts) is untouched. What changed:
 *  - real 3D bookcases built on every shelf face from level.ts: carcass, base cabinets with
 *    raised panels, shelf boards with lips, dividers, cornice, ~8000 individual leather books
 *    with gilt bands (instanced, so it stays fast on phones)
 *  - brass wall sconces, coffered ceiling beams, two Persian rugs, framed glowing north window
 *  - image-based reflections (RoomEnvironment), soft PCF shadows, the maid casts a real shadow
 *  - dust lies on the shelf boards and swirls; the guide ring is subtler
 */

const MAID_H = 1.74;
const MAID_W = 1.74 * (860 / 1292);
const OWNER_H = 1.9;
const OWNER_W = 1.9 * (430 / 1292);

const CASE_H = 3.62;
const CASE_D = 0.44; // depth of the open bookcase from the shelf face inward
const CAB_H = 0.86; // closed base cabinet
const BOARDS = [CAB_H, 1.31, 1.76, 2.21, 2.66, 3.11];
const TOP = 3.55;

const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _desired = new THREE.Vector3();
const _look = new THREE.Vector3();
const _pos = new THREE.Vector3();

// ------------------------------------------------------------------ helpers
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (g) draw(g);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function makeSoft() {
  return canvasTex(128, 128, (g) => {
    const grd = g.createRadialGradient(64, 64, 6, 64, 64, 62);
    grd.addColorStop(0, "rgba(255,255,255,0.95)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
  });
}

/** Dark oak with long grain, pores and slight colour drift. */
function woodTexture() {
  const r = rng(11);
  return canvasTex(512, 512, (g) => {
    g.fillStyle = "#3a1f10";
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) {
      const y = r() * 512;
      const amp = 2 + r() * 7;
      const f = 0.004 + r() * 0.012;
      const ph = r() * 6.28;
      g.strokeStyle = r() < 0.5 ? `rgba(20,8,2,${0.15 + r() * 0.35})` : `rgba(120,70,35,${0.08 + r() * 0.2})`;
      g.lineWidth = 0.6 + r() * 2.4;
      g.beginPath();
      for (let x = -4; x <= 516; x += 8) {
        const yy = y + Math.sin(x * f + ph) * amp;
        if (x < 0) g.moveTo(x, yy);
        else g.lineTo(x, yy);
      }
      g.stroke();
    }
    for (let i = 0; i < 3500; i++) {
      g.fillStyle = `rgba(10,4,0,${r() * 0.35})`;
      g.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1);
    }
    const grd = g.createLinearGradient(0, 0, 512, 0);
    grd.addColorStop(0, "rgba(255,220,180,0.05)");
    grd.addColorStop(0.5, "rgba(0,0,0,0.08)");
    grd.addColorStop(1, "rgba(255,220,180,0.05)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 512, 512);
  });
}

/** Neutral leather spine; each book tints it with its own colour. Edges darken so books read. */
function spineTexture() {
  const r = rng(5);
  return canvasTex(64, 256, (g) => {
    g.fillStyle = "#d8d2c8";
    g.fillRect(0, 0, 64, 256);
    for (let i = 0; i < 1400; i++) {
      const v = 150 + r() * 90;
      g.fillStyle = `rgba(${v},${v * 0.96},${v * 0.9},${0.25 + r() * 0.4})`;
      g.fillRect(r() * 64, r() * 256, 1 + r() * 2, 1 + r() * 2);
    }
    for (let y = 0; y < 256; y += 3 + r() * 9) {
      g.fillStyle = `rgba(60,50,40,${r() * 0.12})`;
      g.fillRect(0, y, 64, 1);
    }
    const edge = g.createLinearGradient(0, 0, 64, 0);
    edge.addColorStop(0, "rgba(0,0,0,0.55)");
    edge.addColorStop(0.18, "rgba(0,0,0,0)");
    edge.addColorStop(0.82, "rgba(0,0,0,0)");
    edge.addColorStop(1, "rgba(0,0,0,0.55)");
    g.fillStyle = edge;
    g.fillRect(0, 0, 64, 256);
    // label panel
    g.fillStyle = "rgba(20,14,10,0.55)";
    g.fillRect(10, 52, 44, 26);
  });
}

function rugTexture(seed: number, field: string, border: string) {
  const r = rng(seed);
  return canvasTex(512, 768, (g) => {
    g.fillStyle = border;
    g.fillRect(0, 0, 512, 768);
    g.fillStyle = "#c9a45a";
    g.fillRect(34, 34, 444, 700);
    g.fillStyle = field;
    g.fillRect(44, 44, 424, 680);
    g.strokeStyle = "rgba(201,164,90,0.75)";
    g.lineWidth = 3;
    for (let k = 0; k < 7; k++) {
      g.beginPath();
      g.ellipse(256, 384, 40 + k * 26, 70 + k * 40, 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.fillStyle = border;
    g.beginPath();
    g.ellipse(256, 384, 34, 56, 0, 0, Math.PI * 2);
    g.fill();
    for (let i = 0; i < 30000; i++) {
      const v = r();
      g.fillStyle = v < 0.5 ? `rgba(0,0,0,${r() * 0.12})` : `rgba(255,230,200,${r() * 0.06})`;
      g.fillRect(r() * 512, r() * 768, 1, 1);
    }
  });
}

function dustTexture() {
  const r = rng(3);
  return canvasTex(256, 256, (g) => {
    const grd = g.createRadialGradient(128, 128, 8, 128, 128, 124);
    grd.addColorStop(0, "rgba(190,178,158,0.85)");
    grd.addColorStop(0.65, "rgba(170,160,142,0.45)");
    grd.addColorStop(1, "rgba(160,150,135,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) {
      const a = r() * 6.283;
      const rr = Math.pow(r(), 0.7) * 118;
      g.fillStyle = `rgba(225,215,195,${r() * 0.6})`;
      g.fillRect(128 + Math.cos(a) * rr, 128 + Math.sin(a) * rr, 1 + r() * 2, 1 + r() * 2);
    }
  });
}

// ---------------------------------------------------------- bookcase builder
type Frame = { o: THREE.Vector3; u: THREE.Vector3; n: THREE.Vector3; L: number; alongX: boolean };

function faceFrame(b: Rect, f: Face): Frame {
  if (f === "pz") return { o: new THREE.Vector3(b.minX, 0, b.maxZ), u: new THREE.Vector3(1, 0, 0), n: new THREE.Vector3(0, 0, 1), L: b.maxX - b.minX, alongX: true };
  if (f === "nz") return { o: new THREE.Vector3(b.maxX, 0, b.minZ), u: new THREE.Vector3(-1, 0, 0), n: new THREE.Vector3(0, 0, -1), L: b.maxX - b.minX, alongX: true };
  if (f === "px") return { o: new THREE.Vector3(b.maxX, 0, b.maxZ), u: new THREE.Vector3(0, 0, -1), n: new THREE.Vector3(1, 0, 0), L: b.maxZ - b.minZ, alongX: false };
  return { o: new THREE.Vector3(b.minX, 0, b.minZ), u: new THREE.Vector3(0, 0, 1), n: new THREE.Vector3(-1, 0, 0), L: b.maxZ - b.minZ, alongX: false };
}

const BOOK_COLORS = ["#5a1a16", "#1f3a29", "#1b2539", "#6e4a28", "#1d1915", "#3b2414", "#7d5f26", "#4a1f2e", "#2c3a1e", "#b9a37a"];

function buildLibrary() {
  const r = rng(42);
  const wood: THREE.Matrix4[] = [];
  const back: THREE.Matrix4[] = [];
  const books: { m: THREE.Matrix4; c: THREE.Color }[] = [];
  const bands: THREE.Matrix4[] = [];
  const sconces: { p: THREE.Vector3; n: THREE.Vector3 }[] = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();

  for (const b of OCCLUDERS) {
    for (const f of b.faces) {
      const F = faceFrame(b, f);
      const at = (a: number, y: number, d: number) => F.o.clone().addScaledVector(F.u, a).addScaledVector(F.n, d).setY(y);
      const box = (list: THREE.Matrix4[], a: number, y: number, d: number, sa: number, sy: number, sd: number) => {
        p.copy(at(a, y, d));
        if (F.alongX) s.set(sa, sy, sd);
        else s.set(sd, sy, sa);
        list.push(new THREE.Matrix4().compose(p, q.identity(), s));
      };
      const L = F.L;
      const bays = Math.max(1, Math.round(L / 1.15));
      const bw = L / bays;

      box(back, L / 2, CASE_H / 2, -CASE_D, L, CASE_H, 0.03);
      box(wood, L / 2, 0.05, -CASE_D / 2 + 0.03, L, 0.1, CASE_D + 0.06); // plinth
      box(wood, L / 2, CAB_H / 2 + 0.05, -CASE_D / 2, L, CAB_H - 0.1, CASE_D); // cabinet body
      box(wood, L / 2, TOP + 0.08, -CASE_D / 2 + 0.03, L, 0.16, CASE_D + 0.1); // cornice
      box(wood, L / 2, TOP + 0.19, -CASE_D / 2 + 0.05, L, 0.06, CASE_D + 0.16); // crown
      for (const y of BOARDS) {
        box(wood, L / 2, y, -CASE_D / 2, L, 0.035, CASE_D - 0.02);
        box(wood, L / 2, y - 0.012, -0.012, L, 0.055, 0.025); // lip
      }
      for (let i = 0; i <= bays; i++) {
        const a = Math.min(L - 0.03, Math.max(0.03, i * bw));
        box(wood, a, (TOP + CAB_H) / 2, -CASE_D / 2, 0.06, TOP - CAB_H, CASE_D);
        if (i < bays) {
          box(wood, a + bw / 2, CAB_H / 2 + 0.05, 0.012, bw - 0.14, CAB_H - 0.24, 0.025); // raised panel
          box(wood, a + bw / 2, CAB_H / 2 + 0.05, 0.026, bw - 0.3, CAB_H - 0.38, 0.02);
          if (i % 2 === 1 && L > 3) sconces.push({ p: at(a, 2.42, 0.1), n: F.n.clone() });
        }
      }
      // books
      const levels = [...BOARDS.slice(1), TOP];
      for (let li = 0; li < BOARDS.length; li++) {
        const y0 = BOARDS[li]! + 0.0175;
        const gap = levels[li]! - y0 - 0.03;
        for (let bay = 0; bay < bays; bay++) {
          let a = bay * bw + 0.06;
          const end = (bay + 1) * bw - 0.06;
          while (a < end - 0.03) {
            if (r() < 0.035) {
              a += 0.04 + r() * 0.1;
              continue;
            }
            const t = 0.022 + r() * 0.042;
            if (a + t > end) break;
            const h = Math.min(gap, 0.21 + r() * 0.15);
            const dep = 0.17 + r() * 0.1;
            const push = r() * 0.025;
            const dFront = -0.03 - push;
            p.copy(at(a + t / 2, y0 + h / 2, dFront - dep / 2));
            if (F.alongX) s.set(t, h, dep);
            else s.set(dep, h, t);
            const col = new THREE.Color(BOOK_COLORS[Math.floor(r() * BOOK_COLORS.length)]!).multiplyScalar(0.75 + r() * 0.45);
            books.push({ m: new THREE.Matrix4().compose(p, q.identity(), s), c: col });
            if (r() < 0.8) {
              for (const k of [0.1, 0.17, 0.86]) {
                p.copy(at(a + t / 2, y0 + h * k, dFront + 0.002));
                if (F.alongX) s.set(t * 1.02, 0.007, 0.006);
                else s.set(0.006, 0.007, t * 1.02);
                bands.push(new THREE.Matrix4().compose(p, q.identity(), s));
              }
            }
            a += t + r() * 0.003;
          }
        }
      }
    }
  }
  m.identity();
  return { wood, back, books, bands, sconces };
}

function Instanced({ list, material, cast = false }: { list: THREE.Matrix4[]; material: THREE.Material; cast?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  useEffect(() => {
    const im = ref.current;
    if (!im) return;
    list.forEach((mm, i) => im.setMatrixAt(i, mm));
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
  }, [list]);
  return <instancedMesh ref={ref} args={[geo, material, list.length]} castShadow={cast} receiveShadow />;
}

function Books({ list, material }: { list: { m: THREE.Matrix4; c: THREE.Color }[]; material: THREE.Material }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  useEffect(() => {
    const im = ref.current;
    if (!im) return;
    list.forEach((b, i) => {
      im.setMatrixAt(i, b.m);
      im.setColorAt(i, b.c);
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
  }, [list]);
  return <instancedMesh ref={ref} args={[geo, material, list.length]} receiveShadow />;
}

function Environment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.28;
    return () => {
      scene.environment = null;
      env.dispose();
      pm.dispose();
    };
  }, [gl, scene]);
  return null;
}

function Room({ floor, wall, books }: { floor: THREE.Texture; wall: THREE.Texture; books: THREE.Texture }) {
  const built = useMemo(() => {
    floor.colorSpace = THREE.SRGBColorSpace;
    floor.wrapS = floor.wrapT = THREE.RepeatWrapping;
    floor.repeat.set(3.2, 2.6);
    floor.anisotropy = 8;
    const wallMap = wall.clone();
    wallMap.colorSpace = THREE.SRGBColorSpace;
    wallMap.wrapS = wallMap.wrapT = THREE.RepeatWrapping;
    wallMap.repeat.set(1.5, 1);
    wallMap.needsUpdate = true;
    const backMap = books.clone();
    backMap.colorSpace = THREE.SRGBColorSpace;
    backMap.wrapS = backMap.wrapT = THREE.RepeatWrapping;
    backMap.repeat.set(1, 1);
    backMap.needsUpdate = true;

    const woodTex = woodTexture();
    const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.52, metalness: 0.02, color: "#c9a88a" });
    const darkWood = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.7, color: "#6a5040" });
    const backMat = new THREE.MeshStandardMaterial({ map: backMap, color: "#3a2c22", roughness: 0.9 });
    const bookMat = new THREE.MeshStandardMaterial({ map: spineTexture(), roughness: 0.62, metalness: 0.0 });
    const goldMat = new THREE.MeshStandardMaterial({ color: "#b8913f", roughness: 0.32, metalness: 1 });
    const brass = new THREE.MeshStandardMaterial({ color: "#a8823f", roughness: 0.3, metalness: 1 });
    const shade = new THREE.MeshStandardMaterial({ color: "#d9b88a", emissive: "#ff9e45", emissiveIntensity: 0.55, side: THREE.DoubleSide, roughness: 0.6 });
    const lib = buildLibrary();
    // solid cores behind the open cases (keeps sight occlusion visually honest)
    const cores = OCCLUDERS.map((b) => {
      let { minX, maxX, minZ, maxZ } = b;
      for (const f of b.faces) {
        if (f === "pz") maxZ -= CASE_D;
        if (f === "nz") minZ += CASE_D;
        if (f === "px") maxX -= CASE_D;
        if (f === "nx") minX += CASE_D;
      }
      return { id: b.id, x: (minX + maxX) / 2, z: (minZ + maxZ) / 2, w: Math.max(0.02, maxX - minX), d: Math.max(0.02, maxZ - minZ) };
    });
    const rugs = [rugTexture(7, "#6e1a17", "#1f2a3a"), rugTexture(9, "#1f3346", "#5a1a16")];
    return { woodMat, darkWood, backMat, bookMat, goldMat, brass, shade, wallMap, lib, cores, rugs };
  }, [floor, wall, books]);

  const lit = built.lib.sconces.filter((_, i) => i % 3 === 0).slice(0, 5);

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[20, 16]} />
        <meshStandardMaterial map={floor} roughness={0.38} metalness={0.04} envMapIntensity={1.4} />
      </mesh>
      {[
        { p: [-3.45, 0.006, 0.1], s: [2.3, 3.6] },
        { p: [3.45, 0.006, 0.1], s: [2.3, 3.6] },
      ].map((rug, i) => (
        <mesh key={i} rotation-x={-Math.PI / 2} position={rug.p as [number, number, number]} receiveShadow>
          <planeGeometry args={rug.s as [number, number]} />
          <meshStandardMaterial map={built.rugs[i]} roughness={0.95} />
        </mesh>
      ))}
      {[
        { p: [0, 2.15, -7.15], r: 0, w: 17.4 },
        { p: [0, 2.15, 7.15], r: Math.PI, w: 17.4 },
        { p: [-8.35, 2.15, 0], r: Math.PI / 2, w: 14.6 },
        { p: [8.35, 2.15, 0], r: -Math.PI / 2, w: 14.6 },
      ].map((w, i) => (
        <mesh key={i} position={w.p as [number, number, number]} rotation={[0, w.r, 0]} receiveShadow>
          <planeGeometry args={[w.w, 4.3]} />
          <meshStandardMaterial map={built.wallMap} roughness={0.8} color="#8a7560" />
        </mesh>
      ))}
      {/* ceiling + beams */}
      <mesh position={[0, 4.28, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[17.4, 14.6]} />
        <meshStandardMaterial color="#1a120d" roughness={0.9} />
      </mesh>
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={i} position={[-7.2 + i * 1.8, 4.14, 0]} material={built.woodMat}>
          <boxGeometry args={[0.2, 0.28, 14.6]} />
        </mesh>
      ))}
      {Array.from({ length: 5 }, (_, i) => (
        <mesh key={`c${i}`} position={[0, 4.16, -5.6 + i * 2.8]} material={built.woodMat}>
          <boxGeometry args={[17.4, 0.22, 0.16]} />
        </mesh>
      ))}
      {/* north window between the two north cases */}
      <mesh position={[0, 2.35, -6.85]}>
        <planeGeometry args={[2.15, 3.15]} />
        <meshStandardMaterial color="#f3e0c0" emissive="#ffd7a4" emissiveIntensity={0.95} roughness={0.35} />
      </mesh>
      {[-1.12, 1.12].map((x) => (
        <mesh key={x} position={[x, 2.1, -6.8]} material={built.woodMat} castShadow>
          <boxGeometry args={[0.16, 4.2, 0.3]} />
        </mesh>
      ))}
      <mesh position={[0, 2.35, -6.82]} material={built.woodMat}>
        <boxGeometry args={[0.07, 3.15, 0.08]} />
      </mesh>
      <mesh position={[0, 3.98, -6.8]} material={built.woodMat}>
        <boxGeometry args={[2.4, 0.2, 0.32]} />
      </mesh>

      {built.cores.map((c) => (
        <mesh key={c.id} position={[c.x, CASE_H / 2, c.z]} material={built.darkWood} castShadow receiveShadow>
          <boxGeometry args={[c.w, CASE_H, c.d]} />
        </mesh>
      ))}
      <Instanced list={built.lib.back} material={built.backMat} />
      <Instanced list={built.lib.wood} material={built.woodMat} cast />
      <Books list={built.lib.books} material={built.bookMat} />
      <Instanced list={built.lib.bands} material={built.goldMat} />

      {built.lib.sconces.map((sc, i) => (
        <group key={i} position={sc.p}>
          <mesh position={[0, -0.18, 0]} material={built.brass}>
            <cylinderGeometry args={[0.012, 0.012, 0.32, 8]} />
          </mesh>
          <mesh position={[0, 0.02, 0]} material={built.shade}>
            <coneGeometry args={[0.11, 0.17, 16, 1, true]} />
          </mesh>
        </group>
      ))}
      {lit.map((sc, i) => (
        <pointLight key={i} position={sc.p.clone().addScaledVector(sc.n, 0.15)} color="#ffb466" intensity={5} distance={5} decay={2} />
      ))}

      {POSTS.map((p) => (
        <group key={`${p.x}-${p.z}`} position={[p.x, 0, p.z]}>
          <mesh position={[0, 0.03, 0]} material={built.brass} castShadow>
            <cylinderGeometry args={[0.16, 0.2, 0.06, 20]} />
          </mesh>
          <mesh position={[0, 0.78, 0]} material={built.brass} castShadow>
            <cylinderGeometry args={[0.03, 0.045, 1.56, 12]} />
          </mesh>
          <mesh position={[0, 1.62, 0]} material={built.shade}>
            <coneGeometry args={[0.2, 0.26, 20, 1, true]} />
          </mesh>
          <pointLight position={[0, 1.55, 0]} color="#ffb15e" intensity={10} distance={6.5} decay={2} />
        </group>
      ))}
    </group>
  );
}

// ------------------------------------------------------------- characters
function maidKey() {
  if (sim.anim === "kneel") return "kneel" as const;
  if (sim.anim === "dust") return "dust" as const;
  if (sim.anim === "bow") return "bow" as const;
  if (sim.anim === "walk") {
    const i = Math.floor(sim.walkPhase) % 4;
    return `w${i}` as "w0" | "w1" | "w2" | "w3";
  }
  return "idle" as const;
}

type FrameSet = Record<"idle" | "w0" | "w1" | "w2" | "w3" | "dust" | "bow" | "kneel", THREE.Texture>;

/*
 * The maid is still Grok's photo sprites, but now animated as a soft 2.5D puppet:
 *  - frames cross-fade (walk cycle blends w0→w1→w2→w3, state changes fade in ~0.18 s)
 *  - a vertex shader bends the picture: legs and skirt swing with the step, hips and torso
 *    counter-sway, hair trails behind, chest breathes, the arm shakes while dusting
 *  - body inertia: leans into turns and forward when speeding up, squashes on each footfall
 *  - the card is slightly curved so light rolls across it instead of looking flat
 */
const PUPPET_VERT = /* glsl */ `
  float pv = position.y / uH + 0.5;          // 0 feet … 1 head
  float pu = position.x / uW;                // -0.5 … 0.5
  float legs = 1.0 - smoothstep(0.05, 0.42, pv);
  float skirt = smoothstep(0.34, 0.44, pv) * (1.0 - smoothstep(0.52, 0.62, pv));
  float upper = smoothstep(0.45, 0.78, pv);
  float hair = smoothstep(0.62, 0.95, pv);
  float chest = smoothstep(0.55, 0.66, pv) * (1.0 - smoothstep(0.72, 0.8, pv));
  float st = uPhase * 3.14159265;
  // stepping: legs swing, skirt follows a little later and flares at its hem
  transformed.x += uWalk * sin(st) * 0.045 * legs * (1.0 - pv * 1.6);
  transformed.x += uWalk * sin(st - 0.9) * 0.028 * skirt * (0.6 + abs(pu) * 1.6);
  transformed.y += uWalk * abs(sin(st - 0.9)) * 0.012 * skirt;
  // hips / torso counter-sway, idle weight shift
  transformed.x += upper * (uWalk * sin(st + 1.5708) * 0.014 + uIdle * sin(uTime * 0.9) * 0.01 + uLeanX);
  // hair trails behind the motion
  transformed.x += hair * (sin(uTime * 1.4 - st * 0.5) * 0.006 - uLeanX * 0.6 + uWalk * sin(st - 2.0) * 0.01) * (pv - 0.6);
  // breathing
  transformed.x *= 1.0 + chest * sin(uTime * 1.7) * 0.012 * uIdle;
  transformed.y += upper * sin(uTime * 1.7) * 0.004 * uIdle;
  // dusting: upper body and arm scrub
  transformed.x += uDust * upper * sin(uTime * 15.0) * 0.022 * (0.4 + abs(pu));
  transformed.y += uDust * upper * cos(uTime * 15.0) * 0.009;
  // footfall squash (feet stay planted)
  transformed.y -= uSquash * pv * 0.03;
  // gentle curvature so the sprite catches light like a body
  transformed.z += (0.25 - pu * pu) * 0.12;
`;

function makePuppet(mat: THREE.Material, uniforms: Record<string, THREE.IUniform>, blendMap: boolean) {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uH,uW,uPhase,uWalk,uIdle,uDust,uSquash,uLeanX,uTime;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + PUPPET_VERT);
    if (blendMap) {
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform sampler2D uMap2;\nuniform float uMix;")
        .replace(
          "#include <map_fragment>",
          `#ifdef USE_MAP
  vec4 sampledDiffuseColor = mix(texture2D(map, vMapUv), texture2D(uMap2, vMapUv), uMix);
  diffuseColor *= sampledDiffuseColor;
#endif`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#ifdef USE_EMISSIVEMAP
  totalEmissiveRadiance *= mix(texture2D(emissiveMap, vEmissiveMapUv), texture2D(uMap2, vEmissiveMapUv), uMix).rgb;
#endif`,
        );
    }
  };
  mat.customProgramCacheKey = () => (blendMap ? "maid-puppet-blend" : "maid-puppet");
}

function Maid({ sets, shadow }: { sets: [FrameSet, FrameSet]; shadow: THREE.Texture }) {
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const sprite = useRef<THREE.Mesh>(null);
  const blob = useRef<THREE.Mesh>(null);
  const st = useRef({ a: sets[0].idle, b: sets[0].idle, mix: 0, fade: 1, key: "idle", yaw: sim.yaw, speed: 0, turn: 0, acc: 0, walk: 0, dust: 0, idle: 1, lastStep: 0, squash: 0 });

  const { geo, mat, depth, u } = useMemo(() => {
    const u: Record<string, THREE.IUniform> = {
      uH: { value: MAID_H }, uW: { value: MAID_W }, uPhase: { value: 0 }, uWalk: { value: 0 }, uIdle: { value: 1 },
      uDust: { value: 0 }, uSquash: { value: 0 }, uLeanX: { value: 0 }, uTime: { value: 0 },
      uMap2: { value: sets[0].idle }, uMix: { value: 0 },
    };
    const geo = new THREE.PlaneGeometry(MAID_W, MAID_H, 16, 40);
    const mat = new THREE.MeshStandardMaterial({
      map: sets[0].idle, emissive: "#ffffff", emissiveMap: sets[0].idle, emissiveIntensity: 0.36,
      roughness: 0.92, metalness: 0, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide,
    });
    makePuppet(mat, u, true);
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: sets[0].idle, alphaTest: 0.35, side: THREE.DoubleSide });
    makePuppet(depth, u, false);
    return { geo, mat, depth, u };
  }, [sets]);

  useFrame((_, delta) => {
    const g = group.current;
    const s = st.current;
    if (!g || !body.current || !sprite.current) return;
    const dt = Math.min(delta, 0.05);
    const set = sets[sim.maid === 1 ? 1 : 0];
    const hugging = sim.anim === "hug";
    g.visible = !hugging;
    g.position.set(sim.x, 0, sim.z);
    g.rotation.set(0, sim.yaw + Math.PI, 0);

    // --- frame selection with cross-fades
    const key = maidKey();
    if (sim.anim === "walk") {
      const ph = sim.walkPhase;
      const i = Math.floor(ph) % 4;
      const f = ph - Math.floor(ph);
      s.a = set[`w${i}` as "w0"];
      s.b = set[`w${(i + 1) % 4}` as "w0"];
      s.mix = THREE.MathUtils.smoothstep(f, 0.45, 1);
      s.key = "walk";
      // footfall each half cycle → short squash
      const step = Math.floor(ph * 2);
      if (step !== s.lastStep) {
        s.lastStep = step;
        s.squash = 1;
      }
    } else {
      if (key !== s.key) {
        s.a = s.mix > 0.5 ? s.b : s.a;
        s.b = set[key];
        s.fade = 0;
        s.key = key;
      }
      s.fade = Math.min(1, s.fade + dt / 0.18);
      s.mix = s.fade;
    }
    s.squash = Math.max(0, s.squash - dt * 7);

    // --- motion weights and inertia
    const k = 1 - Math.exp(-8 * dt);
    const dyaw = Math.atan2(Math.sin(sim.yaw - s.yaw), Math.cos(sim.yaw - s.yaw));
    s.yaw = sim.yaw;
    s.turn += (THREE.MathUtils.clamp(dyaw / Math.max(dt, 1e-3), -6, 6) - s.turn) * k;
    s.acc += ((sim.speed - s.speed) / Math.max(dt, 1e-3) - s.acc) * k;
    s.speed = sim.speed;
    s.walk += ((sim.anim === "walk" ? Math.min(1, sim.speed / 2.2) : 0) - s.walk) * k;
    s.dust += ((sim.anim === "dust" ? 1 : 0) - s.dust) * k;
    s.idle += ((sim.anim === "idle" ? 1 : 0.35) - s.idle) * k;

    const m = sprite.current.material as THREE.MeshStandardMaterial;
    if (m.map !== s.a) {
      m.map = s.a;
      m.emissiveMap = s.a;
      depth.map = s.a;
    }
    u.uMap2!.value = s.b;
    u.uMix!.value = s.mix;
    u.uPhase!.value = sim.walkPhase;
    u.uWalk!.value = s.walk;
    u.uDust!.value = s.dust;
    u.uIdle!.value = s.idle;
    u.uSquash!.value = s.squash * s.walk;
    u.uLeanX!.value = THREE.MathUtils.clamp(-s.turn * 0.012, -0.05, 0.05);
    u.uTime!.value = performance.now() / 1000;

    // whole-body lean: into turns (z) and forward with acceleration/speed (x)
    const forward = THREE.MathUtils.clamp(s.walk * 0.05 + s.acc * 0.01, -0.06, 0.12);
    body.current.rotation.z = THREE.MathUtils.clamp(s.turn * 0.025, -0.09, 0.09);
    body.current.rotation.x = forward;
    const bob = Math.abs(Math.sin(sim.walkPhase * Math.PI)) * 0.03 * s.walk;
    sprite.current.rotation.x = sim.penance === "none" ? sim.lean * 0.62 : 0;
    sprite.current.position.y = MAID_H / 2 + bob - sim.lean * 0.18;
    if (blob.current) blob.current.scale.setScalar(1 - bob * 2);
  });

  return (
    <group ref={group}>
      <group ref={body}>
        <mesh ref={sprite} geometry={geo} material={mat} customDepthMaterial={depth} position={[0, MAID_H / 2, 0]} rotation={[0, Math.PI, 0]} castShadow />
      </group>
      <mesh ref={blob} rotation-x={-Math.PI / 2} position={[0, 0.012, 0]}>
        <circleGeometry args={[0.42, 24]} />
        <meshBasicMaterial map={shadow} color="#000000" transparent opacity={0.55} depthWrite={false} />
      </mesh>
    </group>
  );
}

function Owner({ map, shadow }: { map: THREE.Texture; shadow: THREE.Texture }) {
  const sprite = useRef<THREE.Mesh>(null);
  const blob = useRef<THREE.Mesh>(null);
  const gaze = useRef<THREE.Group>(null);
  const gazeMat = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ camera }) => {
    const m = sprite.current;
    if (!m || !blob.current || !gaze.current) return;
    m.visible = sim.anim !== "hug";
    blob.current.visible = sim.anim !== "hug";
    gaze.current.visible = sim.penance === "none";
    m.position.set(sim.ownerX, OWNER_H / 2, sim.ownerZ);
    m.lookAt(camera.position.x, m.position.y, camera.position.z);
    m.rotateY(Math.PI);
    blob.current.position.set(sim.ownerX, 0.012, sim.ownerZ);
    gaze.current.position.set(sim.ownerX, 0, sim.ownerZ);
    gaze.current.rotation.y = sim.ownerYaw + Math.PI;
    if (gazeMat.current) {
      const hot = sim.phase === "play" && sim.suspicion > 0.05 && !sim.working;
      gazeMat.current.opacity = hot ? 0.045 + sim.suspicion * 0.08 : 0.028;
      gazeMat.current.color.set(hot ? "#8f3d32" : "#d7c4a0");
    }
  });
  const len = 6.5;
  const rad = Math.tan(0.52) * len;
  return (
    <group>
      <mesh ref={sprite} position={[sim.ownerX, OWNER_H / 2, sim.ownerZ]} castShadow>
        <planeGeometry args={[OWNER_W, OWNER_H]} />
        <meshStandardMaterial map={map} emissive="#ffffff" emissiveMap={map} emissiveIntensity={0.34} roughness={1} metalness={0} transparent alphaTest={0.35} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={blob} rotation-x={-Math.PI / 2} position={[sim.ownerX, 0.012, sim.ownerZ]}>
        <circleGeometry args={[0.4, 20]} />
        <meshBasicMaterial map={shadow} color="#000000" transparent opacity={0.55} depthWrite={false} />
      </mesh>
      <group ref={gaze}>
        <mesh position={[0, 1.5, len / 2]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[rad, len, 18, 1, true]} />
          <meshBasicMaterial ref={gazeMat} color="#f0e2c4" transparent opacity={0.06} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  );
}

function Hug({ maps }: { maps: [THREE.Texture, THREE.Texture] }) {
  const ref = useRef<THREE.Mesh>(null);
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  const h = 1.95;
  const w = h * (429 / 988);
  useFrame(({ camera }) => {
    const m = ref.current;
    if (!m || !mat.current) return;
    const on = sim.anim === "hug";
    m.visible = on;
    if (!on) return;
    const tex = maps[sim.maid === 1 ? 1 : 0];
    if (mat.current.map !== tex) {
      mat.current.map = tex;
      mat.current.emissiveMap = tex;
      mat.current.needsUpdate = true;
    }
    const dx = camera.position.x - sim.x;
    const dz = camera.position.z - sim.z;
    const d = Math.hypot(dx, dz) || 1;
    m.position.set(sim.x + (dx / d) * 0.45, h / 2, sim.z + (dz / d) * 0.45);
    m.lookAt(camera.position.x, m.position.y, camera.position.z);
    m.rotateY(Math.PI);
  });
  return (
    <mesh ref={ref} visible={false} castShadow>
      <planeGeometry args={[w, h]} />
      <meshStandardMaterial ref={mat} map={maps[0]} emissive="#ffffff" emissiveMap={maps[0]} emissiveIntensity={0.34} roughness={1} metalness={0} transparent alphaTest={0.3} />
    </mesh>
  );
}

// ------------------------------------------------------------------- dust
function shelfBelow(y: number) {
  let best = BOARDS[0]!;
  for (const b of BOARDS) if (b <= y) best = b;
  return best + 0.02;
}

function patchOffset(x: number, z: number): [number, number] {
  let best: [number, number] = [0, 0];
  let bestD = Infinity;
  for (const b of OCCLUDERS) {
    for (const f of b.faces) {
      const F = faceFrame(b, f);
      const a = (x - F.o.x) * F.u.x + (z - F.o.z) * F.u.z;
      if (a < -0.3 || a > F.L + 0.3) continue;
      const d = (x - F.o.x) * F.n.x + (z - F.o.z) * F.n.z;
      if (d < -0.05 || d > bestD) continue;
      bestD = d;
      const t = d + 0.17;
      best = [-F.n.x * t, -F.n.z * t];
    }
  }
  return best;
}

function Dust({ index, puff, patch }: { index: number; puff: THREE.Texture; patch: THREE.Texture }) {
  const group = useRef<THREE.Group>(null);
  const cloud = useRef<THREE.Group>(null);
  const spot = sim.spots[index];
  useFrame(({ camera }) => {
    const g = group.current;
    const s = sim.spots[index];
    if (!g || !s) return;
    g.visible = !s.cleaned;
    const active = s.id === sim.cleaningId;
    const pulse = 1 + Math.sin(sim.time * 3.2 + index) * 0.06;
    g.scale.setScalar(active ? 1 + sim.cleanP * 0.25 : pulse);
    if (cloud.current) {
      cloud.current.children.forEach((c, i) => {
        c.lookAt(camera.position);
        c.position.y = Math.sin(sim.time * 0.9 + i * 2 + index) * 0.05 + i * 0.1;
      });
    }
  });
  if (!spot) return null;
  // the dust patch lies on the shelf board just inside the nearest bookcase face
  const [px, pz] = patchOffset(spot.x, spot.z);
  return (
    <group ref={group} position={[spot.x, 0, spot.z]}>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.015, 0]}>
        <ringGeometry args={[0.36, 0.42, 40]} />
        <meshBasicMaterial color="#c6a15b" transparent opacity={0.45} depthWrite={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[px, shelfBelow(spot.y), pz]}>
        <planeGeometry args={[0.55, 0.32]} />
        <meshStandardMaterial map={patch} transparent depthWrite={false} roughness={1} polygonOffset polygonOffsetFactor={-2} />
      </mesh>
      <group ref={cloud} position={[0, spot.y, 0]}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[(i - 1) * 0.09, i * 0.1, 0]}>
            <planeGeometry args={[0.34 - i * 0.06, 0.34 - i * 0.06]} />
            <meshBasicMaterial map={puff} transparent depthWrite={false} color="#e9e0cf" opacity={0.32 - i * 0.07} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function Burst({ puff }: { puff: THREE.Texture }) {
  const ref = useRef<THREE.Mesh>(null);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ camera }) => {
    const m = ref.current;
    if (!m || !mat.current) return;
    m.visible = sim.burstT > 0.02;
    m.position.set(sim.burstX, sim.burstY + (0.55 - sim.burstT) * 0.9, sim.burstZ);
    m.lookAt(camera.position);
    const s = 0.35 + (0.55 - sim.burstT) * 1.6;
    m.scale.setScalar(Math.max(0.2, s));
    mat.current.opacity = Math.max(0, sim.burstT * 1.4);
  });
  return (
    <mesh ref={ref}>
      <planeGeometry args={[0.7, 0.7]} />
      <meshBasicMaterial ref={mat} map={puff} transparent depthWrite={false} color="#efe6d6" />
    </mesh>
  );
}

function Motes({ puff }: { puff: THREE.Texture }) {
  const ref = useRef<THREE.Points>(null);
  const geo = useMemo(() => {
    const n = 140;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 12;
      arr[i * 3 + 1] = 0.3 + Math.random() * 3.2;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 9;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(arr, 3));
    return g;
  }, []);
  useFrame((_, dt) => {
    const pos = ref.current?.geometry.getAttribute("position") as THREE.BufferAttribute | undefined;
    if (!pos) return;
    const step = Math.min(dt, 0.05);
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i) + step * 0.05;
      if (y > 3.6) y = 0.25;
      pos.setY(i, y);
      pos.setX(i, pos.getX(i) + Math.sin(sim.time * 0.4 + i) * step * 0.02);
    }
    pos.needsUpdate = true;
  });
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial map={puff} color="#ffe6bf" size={0.05} transparent opacity={0.35} depthWrite={false} sizeAttenuation />
    </points>
  );
}

function CameraRig() {
  const snapped = useRef(false);
  useFrame(({ camera }, delta) => {
    const cam = camera as THREE.PerspectiveCamera;
    const dt = Math.min(delta, 0.1);
    const portrait = cam.aspect < 0.92;
    const fov = portrait ? 50 : 38;
    if (Math.abs(cam.fov - fov) > 0.4) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    _e.set(0, sim.yaw + Math.PI, 0);
    _q.setFromEuler(_e);
    _pos.set(sim.x, 0, sim.z);
    _desired.set(portrait ? 0.62 : 0.22, portrait ? 2.72 : 1.78, portrait ? -6.7 : -4.25).applyQuaternion(_q).add(_pos);
    _look.set(0, portrait ? 0.92 : 1.28, portrait ? 4.2 : 2.8).applyQuaternion(_q).add(_pos);
    // stay in front of the bookcases (they are solid now)
    _desired.x = THREE.MathUtils.clamp(_desired.x, -6.42, 6.42);
    _desired.z = THREE.MathUtils.clamp(_desired.z, -4.82, 4.82);
    _desired.y = Math.min(_desired.y, 3.9);
    if (sim.shake > 0) {
      _desired.x += (Math.random() - 0.5) * sim.shake;
      _desired.y += (Math.random() - 0.5) * sim.shake * 0.6;
      sim.shake = Math.max(0, sim.shake - dt * 0.9);
    }
    if (!snapped.current) {
      camera.position.copy(_desired);
      snapped.current = true;
    } else {
      camera.position.lerp(_desired, 1 - Math.exp(-5.2 * dt));
    }
    camera.lookAt(_look);
  });
  return null;
}

function Scene() {
  const [floor, wall, books, idle, w0, w1, w2, w3, dust, bow, kneel, hug, bIdle, b0, b1, b2, b3, bDust, bBow, bKneel, bHug, owner] = useLoader(
    THREE.TextureLoader,
    [
      "/game/floor.jpg",
      "/game/wall.jpg",
      "/game/books.jpg",
      "/game/maid-idle.png",
      "/game/maid-w0.png",
      "/game/maid-w1.png",
      "/game/maid-w2.png",
      "/game/maid-w3.png",
      "/game/maid-dust.png",
      "/game/maid-bow.png",
      "/game/maid-kneel.png",
      "/game/hug.png",
      "/game/maid2-idle.png",
      "/game/maid2-w0.png",
      "/game/maid2-w1.png",
      "/game/maid2-w2.png",
      "/game/maid2-w3.png",
      "/game/maid2-dust.png",
      "/game/maid2-bow.png",
      "/game/maid2-kneel.png",
      "/game/hug2.png",
      "/game/owner.png",
    ],
  );
  const puff = useMemo(() => makeSoft(), []);
  const patch = useMemo(() => dustTexture(), []);
  const sets = useMemo(() => {
    const all = [idle, w0, w1, w2, w3, dust, bow, kneel, hug, bIdle, b0, b1, b2, b3, bDust, bBow, bKneel, bHug, owner];
    for (const t of all) {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      t.premultiplyAlpha = false;
    }
    const first: FrameSet = { idle, w0, w1, w2, w3, dust, bow, kneel };
    const second: FrameSet = { idle: bIdle, w0: b0, w1: b1, w2: b2, w3: b3, dust: bDust, bow: bBow, kneel: bKneel };
    return { first, second, hugs: [hug, bHug] as [THREE.Texture, THREE.Texture] };
  }, [idle, w0, w1, w2, w3, dust, bow, kneel, hug, bIdle, b0, b1, b2, b3, bDust, bBow, bKneel, bHug, owner]);

  return (
    <>
      <color attach="background" args={["#0e0a08"]} />
      <fog attach="fog" args={["#140e0a", 12, 30]} />
      <Environment />
      <hemisphereLight args={["#f4e2c8", "#2a1c12", 0.42]} />
      <directionalLight
        position={[2.5, 8, -5]}
        intensity={2.1}
        color="#ffe9cc"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={1}
        shadow-camera-far={26}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-radius={4}
      />
      <pointLight position={[0, 2.6, -5.4]} color="#ffe1b5" intensity={16} distance={10} decay={2} />
      <Room floor={floor} wall={wall} books={books} />
      <Maid sets={[sets.first, sets.second]} shadow={puff} />
      <Hug maps={sets.hugs} />
      <Owner map={owner} shadow={puff} />
      {sim.spots.map((s, i) => (
        <Dust key={s.id} index={i} puff={puff} patch={patch} />
      ))}
      <Burst puff={puff} />
      <Motes puff={puff} />
      <CameraRig />
    </>
  );
}

export default function LibraryGame() {
  return (
    <div className="absolute inset-0 touch-none select-none">
      <Suspense fallback={null}>
        <Canvas
          shadows
          dpr={[1, 1.6]}
          camera={{ fov: 38, near: 0.12, far: 48, position: [-2.3, 1.8, 6] }}
          gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.08 }}
        >
          <Scene />
        </Canvas>
      </Suspense>
    </div>
  );
}
