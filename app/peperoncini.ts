import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  type WebGLRenderer,
  type Texture,
} from "three";

const GIRO = Math.PI * 2;
const { smoothstep, lerp } = MathUtils;

// Numeri casuali ripetibili: la scena è uguale a ogni visita.
export function dado(seme: number) {
  return () => {
    seme = (seme * 16807) % 2147483647;
    return seme / 2147483647;
  };
}

/** Luci da studio su fondo quasi nero: riflessi netti sulla buccia, niente alone chiaro sui bordi. */
export function creaStudio(renderer: WebGLRenderer) {
  const studio = new Scene();
  studio.background = new Color("#1c0503");
  const pannello = (l: number, h: number, x: number, y: number, z: number, forza: number) => {
    const m = new Mesh(new PlaneGeometry(l, h), new MeshBasicMaterial({ color: new Color(forza, forza * 0.94, forza * 0.86), side: DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    studio.add(m);
  };
  pannello(5, 3.5, -5, 5.5, 4, 11);
  pannello(1.1, 7, 6.5, 1, 2.5, 7);
  pannello(6, 1.2, 1, 6, -5, 6);
  pannello(4, 2, 0, -6, 4, 0.9);
  pannello(9, 5, 0, -1.5, 9, 0.7);
  const pmrem = new PMREMGenerator(renderer);
  const luce = pmrem.fromScene(studio, 0.02).texture;
  pmrem.dispose();
  studio.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.geometry.dispose();
    (o.material as MeshBasicMaterial).dispose();
  });
  return luce;
}

/** Peperoncino lungo 1, calice nell'origine e punta verso il basso. I colori sono nei vertici. */
function geometria(curva: number, raggio: number, seme: number) {
  const LATI = 28;
  const pos: number[] = [];
  const col: number[] = [];
  const indici: number[] = [];

  const tubo = (
    anelli: number,
    linea: (t: number) => [x: number, y: number, piega: number],
    largo: (t: number, a: number) => number,
    colore: (t: number, a: number) => Color,
    avanti: (t: number, a: number) => number = () => 0,
  ) => {
    const inizio = pos.length / 3;
    for (let i = 0; i <= anelli; i++) {
      const t = i / anelli;
      const [x, y, piega] = linea(t);
      const tx = Math.sin(piega);
      const ty = -Math.cos(piega);
      for (let j = 0; j < LATI; j++) {
        const a = (j / LATI) * GIRO;
        const r = largo(t, a);
        const s = avanti(t, a);
        pos.push(x + tx * s - ty * Math.cos(a) * r, y + ty * s + tx * Math.cos(a) * r, Math.sin(a) * r);
        const c = colore(t, a);
        col.push(c.r, c.g, c.b);
        if (i === anelli) continue;
        const p = inizio + i * LATI + j;
        const q = inizio + i * LATI + ((j + 1) % LATI);
        indici.push(p, q, p + LATI, q, q + LATI, p + LATI);
      }
    }
  };

  // Asse: parte dritto e si piega sempre di più verso la punta.
  const passi = 96;
  const asse: [number, number, number][] = [[0, 0, 0]];
  for (let i = 1; i <= passi; i++) {
    const t = i / passi;
    const piega = curva * t ** 1.35 + 0.1 * Math.sin(t * 7 + seme) * t;
    const [x, y] = asse[i - 1];
    asse.push([x + Math.sin(piega) / passi, y - Math.cos(piega) / passi, piega]);
  }

  const rosso = new Color("#a10307");
  const cupo = new Color("#560104");
  const acceso = new Color("#c01506");
  const c = new Color();
  tubo(
    passi,
    (t) => asse[Math.round(t * passi)],
    (t, a) => {
      const profilo = lerp(0.6, 1, smoothstep(t, 0, 0.11)) * Math.max(0, 1 - t ** 1.7) ** 0.88;
      const pelle = 1 + 0.055 * Math.sin(2 * a + t * 5 + seme) + 0.03 * Math.sin(3 * a - t * 9) + 0.03 * Math.sin(t * 21 + seme * 2 + a);
      return raggio * profilo * pelle;
    },
    (t, a) => c.copy(rosso).lerp(cupo, 0.45 * (1 - smoothstep(t, 0, 0.22)) + 0.12 + 0.12 * Math.sin(a * 2 + t * 6 + seme)).lerp(acceso, 0.6 * smoothstep(t, 0.55, 1)),
  );

  const foglia = new Color("#2f4a10");
  const gambo = new Color("#5b7424");
  const secco = new Color("#8d8148");
  tubo(
    10,
    (t) => [0, 0.045 - t * 0.085, 0],
    (t) => lerp(0.024, raggio * 0.86, Math.sin((t * Math.PI) / 2) ** 0.85),
    (t, a) => c.copy(gambo).lerp(foglia, smoothstep(t, 0, 0.6) * (0.85 + 0.15 * Math.cos(a * 6))),
    (t, a) => t * t * 0.02 * Math.cos(a * 6 + seme),
  );
  const lungo = 0.25;
  let gx = 0;
  let gy = 0.035;
  const picciolo: [number, number, number][] = [[gx, gy, Math.PI]];
  for (let i = 1; i <= 24; i++) {
    const piega = Math.PI + curva * 0.55 * (i / 24) ** 1.2 + 0.12 * Math.sin(i * 0.4 + seme);
    gx += (Math.sin(piega) * lungo) / 24;
    gy -= (Math.cos(piega) * lungo) / 24;
    picciolo.push([gx, gy, piega]);
  }
  tubo(
    25,
    (t) => picciolo[Math.min(24, Math.round(t * 25))],
    (t, a) => (t === 1 ? 0 : lerp(0.022, 0.0115, smoothstep(t, 0, 0.5)) + 0.005 * smoothstep(t, 0.82, 0.96)) * (1 + 0.08 * Math.sin(a * 5)),
    (t) => c.copy(gambo).lerp(secco, smoothstep(t, 0.75, 1)),
  );

  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.setIndex(indici);
  g.computeVertexNormals();
  return g;
}

/** Forme diverse (la 3, più panciuta, è il sigillo sulla scatola) e la loro pelle lucida. */
export function creaPeperoncini(ambiente: Texture | null) {
  const pelle = new MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    envMap: ambiente,
    envMapIntensity: 1,
  });
  const forme = [geometria(0.95, 0.083, 1), geometria(1.55, 0.072, 2.6), geometria(0.5, 0.094, 4.1), geometria(1.25, 0.125, 1.4)];
  return {
    forme,
    pelle,
    singolo(forma: number, lungo: number) {
      const mesh = new Mesh(forme[forma], pelle);
      mesh.scale.setScalar(lungo);
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    },
  };
}

/*
 * Peperoncini in volo: posizione attorno alla pizza (raggio 1), lunghezza, rotazione, forma.
 * alto: posizione di partenza sugli schermi in piedi, dove i testi stanno sotto.
 * via: di quanto si spostano quando la pizza si spezza. scatola: dove tornano a scatola chiusa.
 */
const VOLO = [
  { x: 1.12, y: 1.12, z: -1.1, l: 0.8, rx: 0.5, ry: 0.2, rz: -1.3, f: 0, alto: [0.8, 1.06], via: [0.5, 0.75], scatola: [0.35, 1.5] },
  { x: 1.5, y: 0.5, z: 0.5, l: 0.92, rx: -0.3, ry: -0.4, rz: 0.75, f: 2, alto: [0.98, 0.42], via: [1.1, 0.7], scatola: [1.45, 1.05] },
  { x: 1.82, y: -0.16, z: -1.0, l: 0.72, rx: 0.6, ry: 0.8, rz: -0.5, f: 1, alto: [1.2, -1.7], via: [1.2, -0.5], scatola: [1.9, -1.0] },
  { x: -1.46, y: 0.2, z: 0, l: 0.8, rx: 0.3, ry: 0.5, rz: -0.95, f: 0, alto: [-1.8, -0.6], via: [-0.35, -1.5], scatola: null },
  { x: -4.3, y: 1.7, z: -2.4, l: 0.8, rx: 0.4, ry: -0.7, rz: 0.4, f: 2, alto: [-1.9, 1.9], via: [0.8, 0.52], scatola: null },
];

/** Peperoncini e scaglie sospesi attorno alla scena. */
export function creaSciame(p: ReturnType<typeof creaPeperoncini>, quante: number) {
  const gruppo = new Group();
  const o = new Object3D();

  const gruppi = p.forme.map((forma, f) => {
    const voli = VOLO.filter((v) => v.f === f);
    const mesh = new InstancedMesh(forma, p.pelle, voli.length);
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    gruppo.add(mesh);
    return { mesh, voli };
  });

  const r = dado(41);
  const pezzetto = new BufferGeometry();
  pezzetto.setAttribute(
    "position",
    new Float32BufferAttribute([-0.9, -0.05, 0.3, -0.3, -0.34, 0, 0.45, -0.22, 0.08, 0.95, 0.1, 0.42, 0.15, 0.26, -0.05, -0.55, 0.2, 0.2], 3),
  );
  pezzetto.setIndex([0, 1, 5, 1, 4, 5, 1, 2, 4, 2, 3, 4]);
  pezzetto.computeVertexNormals();
  const scaglie = new InstancedMesh(pezzetto, new MeshStandardMaterial({ roughness: 0.55, side: DoubleSide }), quante);
  scaglie.frustumCulled = false;
  const tinte = ["#c9160c", "#a00b07", "#e2470f", "#7d0705", "#e39a3c"];
  const semi = Array.from({ length: quante }, (_, i) => {
    scaglie.setColorAt(i, new Color(tinte[Math.floor(r() ** 1.4 * tinte.length)]));
    const z = lerp(-2.8, 1.7, r());
    return { x: lerp(-3.4, 3.4, r()), y: r() * 5, z, l: lerp(0.007, 0.026, r() ** 2), v: lerp(0.5, 1.3, r()), g: r() * GIRO, w: lerp(-1.4, 1.4, r()) };
  });
  gruppo.add(scaglie);

  return {
    gruppo,
    /** scoppio: 0 vicini, 1 lanciati via. esce: cadono fuori scena. torna: rientrano dall'alto. largo: quanto allargarsi sullo schermo. */
    muovi(scorsa: number, scoppio: number, esce: number, torna: number, t: number, stretto: boolean, largo: number) {
      for (const { mesh, voli } of gruppi) {
        voli.forEach((v, i) => {
          const n = VOLO.indexOf(v);
          const fase = n * 1.9;
          const rientra = torna > 0 && v.scatola;
          const [x0, y0] = stretto ? v.alto : [v.x, v.y];
          const [dx, dy] = rientra ? [v.scatola![0] - x0, v.scatola![1] - y0] : [v.via[0] * scoppio, v.via[1] * scoppio];
          const salto = rientra ? 1 - smoothstep(torna, 0.1 * n, 0.7 + 0.1 * n) : -smoothstep(esce, 0.04 * n, 0.75);
          o.position.set(
            (x0 + dx * (stretto ? 0.5 : 1)) * largo,
            y0 + dy + salto * (stretto ? 11 : 6) + Math.sin(t * 0.7 + fase) * 0.035,
            v.z * (1 + scoppio * 0.3),
          );
          const giro = rientra ? (1 - torna) * 4 : scoppio * (1.2 + (n % 3) * 0.6) + esce * 2;
          o.rotation.set(v.rx + Math.sin(t * 0.5 + fase) * 0.16 + giro * 0.7, v.ry + Math.sin(t * 0.3 + fase) * 0.35 + giro, v.rz + Math.sin(t * 0.4 + fase) * 0.1);
          o.scale.setScalar(v.l);
          o.updateMatrix();
          mesh.setMatrixAt(i, o.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
      }

      semi.forEach((s, i) => {
        const cade = s.y - (t * 0.07 + scorsa * 7) * s.v;
        o.position.set(s.x * (1 + scoppio * 0.15) + Math.sin(t * 0.3 + s.g) * 0.08, MathUtils.euclideanModulo(cade, 5) - 2.5, s.z);
        o.rotation.set(s.g + t * s.w, s.g * 2 + t * s.w * 0.6, s.g * 3);
        o.scale.setScalar(s.l * (s.z > 0 ? 1 - esce : 1)); // davanti alla scatola sembrano sporco
        o.updateMatrix();
        scaglie.setMatrixAt(i, o.matrix);
      });
      scaglie.instanceMatrix.needsUpdate = true;
    },
  };
}
