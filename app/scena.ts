import {
  BufferGeometry,
  CanvasTexture,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShadowMaterial,
  SRGBColorSpace,
  TextureLoader,
  VSMShadowMap,
  WebGLRenderer,
  type Material,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { creaPeperoncini, creaSciame, creaStudio, dado } from "./peperoncini";
import coperchioStampa from "./foto/coperchio.svg";
import profilo from "./foto/pizza.json";
import pizzaColore from "./foto/pizza.webp";
import pizzaRilievo from "./foto/pizza-rilievo.webp";

const GIRO = Math.PI * 2;
const { smoothstep, lerp } = MathUtils;

/* Pizza: raggio 1, appoggiata su y = 0. La foto dall'alto è la texture, il bordo e i tagli sono i suoi. */

const LATO = 1.12; // metà lato della texture, in raggi
const PASTA = 0.03;
const CORNICIONE = 0.105;
const PIEGA = 0.055; // altezza a cui il cornicione è più largo

function bordo(a: number) {
  const n = profilo.bordo.length;
  const i = ((((a / GIRO) % 1) + 1) % 1) * n;
  const j = Math.floor(i);
  return lerp(profilo.bordo[j % n], profilo.bordo[(j + 1) % n], i - j);
}

type Punto = [x: number, y: number, z: number, u: number, v: number];

function griglia(righe: number, colonne: number, punto: (i: number, j: number) => Punto) {
  const pos: number[] = [];
  const uv: number[] = [];
  const indici: number[] = [];
  for (let i = 0; i <= righe; i++) {
    for (let j = 0; j <= colonne; j++) {
      const [x, y, z, u, v] = punto(i / righe, j / colonne);
      pos.push(x, y, z);
      uv.push(u, v);
      if (i === righe || j === colonne) continue;
      const a = i * (colonne + 1) + j;
      const b = a + colonne + 1;
      indici.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(indici);
  g.computeVertexNormals();
  return g;
}

function tela(l: number, h: number, disegna: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = l;
  canvas.height = h;
  disegna(canvas.getContext("2d")!);
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function mollica() {
  const r = dado(7);
  return tela(1024, 160, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 160);
    g.addColorStop(0, "#b8431f");
    g.addColorStop(0.1, "#dd8a44");
    g.addColorStop(0.2, "#f3d09a");
    g.addColorStop(0.75, "#ecbf82");
    g.addColorStop(0.93, "#b9773a");
    g.addColorStop(1, "#74401a");
    c.fillStyle = g;
    c.fillRect(0, 0, 1024, 160);
    for (let i = 0; i < 520; i++) {
      const x = r() * 1024;
      const cornicione = x > 800 ? 2.4 : 1;
      const l = (2 + r() * 9) * cornicione;
      c.beginPath();
      c.ellipse(x, 34 + r() * 104, l, l * (0.35 + r() * 0.35), r() * 0.6 - 0.3, 0, GIRO);
      c.fillStyle = r() > 0.35 ? `rgba(176,124,66,${0.12 + r() * 0.3})` : `rgba(255,246,222,${0.2 + r() * 0.3})`;
      c.fill();
    }
  });
}

function fondo() {
  const r = dado(11);
  return tela(512, 512, (c) => {
    c.fillStyle = "#c99a5e";
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) {
      const l = 4 + r() * 26;
      c.beginPath();
      c.ellipse(r() * 512, r() * 512, l, l * (0.6 + r() * 0.4), r() * 3, 0, GIRO);
      c.fillStyle = `rgba(66,34,14,${0.05 + r() * 0.16})`;
      c.fill();
    }
  });
}

function creaPizza(rilievo: HTMLImageElement, sopra: Material, materiali: { taglio: Material; sotto: Material }) {
  const n = 144;
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(rilievo, 0, 0, n, n);
  const dati = ctx.getImageData(0, 0, n, n).data;
  const alto = (x: number, z: number) => {
    const px = MathUtils.clamp((x / LATO / 2 + 0.5) * n - 0.5, 0, n - 1.001);
    const pz = MathUtils.clamp((z / LATO / 2 + 0.5) * n - 0.5, 0, n - 1.001);
    const i = Math.floor(pz) * n + Math.floor(px);
    const riga = (k: number) => lerp(dati[k * 4], dati[(k + 1) * 4], px % 1);
    return (lerp(riga(i), riga(i + n), pz % 1) / 255) * 0.075;
  };

  // Altezza della superficie a distanza rho (0 centro, 1 bordo) lungo l'angolo a.
  const cima = (a: number) => CORNICIONE * (1 + 0.16 * Math.sin(a * 5 + 1) + 0.1 * Math.sin(a * 11));
  const altezza = (rho: number, a: number) => {
    const r = Math.min(rho, 0.9) * bordo(a);
    const condimento = alto(Math.cos(a) * r, Math.sin(a) * r) * (1 - smoothstep(rho, 0.72, 0.84));
    const sommita = PASTA + condimento + cima(a) * smoothstep(rho, 0.72, 0.88);
    if (rho <= 0.9) return sommita;
    return PIEGA + (sommita - PIEGA) * Math.sqrt(Math.max(0, 1 - ((rho - 0.9) / 0.1) ** 2));
  };
  const punto = (a: number, rho: number, y: number, foto = rho): Punto => {
    const x = Math.cos(a) * bordo(a);
    const z = Math.sin(a) * bordo(a);
    return [x * rho, y, z * rho, 0.5 + (x * foto) / LATO / 2, 0.5 - (z * foto) / LATO / 2];
  };

  const pizza = new Group();
  const fette = profilo.tagli.map((a0, k) => {
    const a1 = profilo.tagli[k + 1] ?? profilo.tagli[0] + GIRO;
    const medio = (a0 + a1) / 2;
    const cx = Math.cos(medio) * 0.6;
    const cz = Math.sin(medio) * 0.6;

    const superficie = griglia(96, 40, (i, j) => {
      const a = lerp(a0, a1, j);
      if (i <= 0.8) {
        const rho = (i / 0.8) * 0.9;
        return punto(a, rho, altezza(rho, a));
      }
      const f = ((i - 0.8) / 0.2) * (Math.PI / 2 + 0.9);
      const rho = 0.9 + 0.1 * Math.sin(f);
      const y = PIEGA + (f < Math.PI / 2 ? altezza(0.9, a) - PIEGA : PIEGA) * Math.cos(f);
      const s = (i - 0.8) / 0.2;
      return punto(a, rho, y, s < 0.4 ? lerp(0.9, 0.98, s / 0.4) : lerp(0.98, 0.8, (s - 0.4) / 0.6));
    });
    const base = griglia(1, 40, (i, j) => punto(lerp(a0, a1, j), i * 0.963, i * 0.01));
    const parete = (a: number) =>
      griglia(72, 5, (i, j) => {
        const basso = i < 0.963 ? 0 : PIEGA - PIEGA * Math.sqrt(Math.max(0, 1 - ((i - 0.9) / 0.1) ** 2));
        const [x, y, z] = punto(a, i, lerp(basso, altezza(i, a), j));
        return [x, y, z, i, j];
      });

    const fetta = new Group();
    for (const [g, m] of [
      [superficie, sopra],
      [base, materiali.sotto],
      [parete(a0), materiali.taglio],
      [parete(a1), materiali.taglio],
    ] as const) {
      const mesh = new Mesh(g, m);
      mesh.position.set(-cx, 0, -cz);
      mesh.castShadow = mesh.receiveShadow = true;
      fetta.add(mesh);
    }
    pizza.add(fetta);
    return { fetta, cx, cz, medio, k };
  });
  pizza.position.set(-profilo.centro[0], 0, -profilo.centro[1]);

  const perno = new Group();
  perno.add(pizza);

  return {
    perno,
    spezza(quanto: number, tempo: number) {
      for (const { fetta, cx, cz, medio, k } of fette) {
        const onda = Math.sin(tempo * 0.9 + k * 1.7);
        const via = quanto * (0.42 + 0.1 * (k % 3));
        fetta.position.set(
          cx + Math.cos(medio) * via,
          quanto * (0.05 + 0.13 * ((k * 5) % 4) + onda * 0.025),
          cz + Math.sin(medio) * via,
        );
        const inclina = quanto * (0.2 + 0.07 * ((k * 3) % 4) + onda * 0.02);
        fetta.rotation.set(Math.sin(medio) * inclina, quanto * 0.1 * (k % 2 ? 1 : -1), -Math.cos(medio) * inclina);
      }
    },
  };
}

/* Scatola */

const PESO = 400;
// Lo stesso disegno di icon.svg, in un colore solo.
const PEPERONCINO =
  "M36 41C35 78 30 114 6 150C58 138 86 92 75 41C66 35 62 43 56 38C48 44 43 36 36 41ZM34 35C40 25 48 27 52 21C54 11 62 4 74 1L79 8C69 12 63 18 62 24C66 28 74 29 77 36C67 29 62 38 56 32C48 38 42 30 34 35Z";

const META = 1.13;
const PARETE = 0.24;
const ROSSO_STAMPA = "#9c130b";
const KRAFT = "#bea382";
const BIANCO = "#efe8dc";
const INCHIOSTRO = "#322e2c";

/** Carta alimentare sotto la pizza: i lembi salgono lungo le pareti della scatola. */
function creaCarta() {
  const r = dado(31);
  const disegno = tela(1024, 1024, (c) => {
    c.fillStyle = "#f3e3cb";
    c.fillRect(0, 0, 1024, 1024);
    c.fillStyle = ROSSO_STAMPA;
    const passo = 128;
    for (let i = 0; i < 9; i++) {
      for (let j = 0; j < 9; j++) {
        c.save();
        c.translate(i * passo + (j % 2) * (passo / 2), j * passo);
        c.rotate((i + j) % 2 ? 0.5 : -2.4);
        c.scale(0.5, 0.5);
        c.translate(-42, -75);
        c.fill(new Path2D(PEPERONCINO));
        c.restore();
      }
    }
  });
  const onde = Array.from({ length: 4 }, () => r() * GIRO);
  const largo = 1.29;
  const foglio = griglia(72, 72, (i, j) => {
    const u = (i * 2 - 1) * largo;
    const v = (j * 2 - 1) * largo;
    const grinza = Math.sin(u * 5 + v * 3 + onde[0]) * Math.sin(v * 6 - u * 2 + onde[1]);
    // Oltre la parete il foglio si piega in su, con un orlo mosso.
    const muro = META - 0.045;
    const su = Math.max(0, Math.abs(u) - muro) + Math.max(0, Math.abs(v) - muro);
    const orlo = 1 + 0.18 * Math.sin((u + v) * 7 + onde[2]) + 0.1 * Math.sin((u - v) * 13 + onde[3]);
    const dentro = (n: number) => MathUtils.clamp(n, -muro, muro) * (1 - Math.min(su, 0.16) * 0.1);
    const lontano = smoothstep(Math.hypot(u, v), 0.95, 1.25);
    return [dentro(u), 0.003 + lontano * (0.014 + grinza * 0.012) + Math.min(su, 0.17) * orlo, dentro(v), i, j];
  });
  const mesh = new Mesh(foglio, new MeshStandardMaterial({ map: disegno, roughness: 0.75, side: DoubleSide }));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** La scatola vera della pizzeria, ripresa dalle foto. grafica: la stampa del coperchio, su fondo trasparente. */
function creaScatola(grafica: HTMLImageElement, carattere: string) {
  const r = dado(23);
  const fibre = (c: CanvasRenderingContext2D, l: number, h = l, fondo = KRAFT) => {
    c.fillStyle = fondo;
    c.fillRect(0, 0, l, h);
    for (let i = 0; i < (l * h) / 110; i++) {
      c.fillStyle = r() > 0.5 ? `rgba(74,46,20,${r() * 0.16})` : `rgba(255,236,206,${r() * 0.15})`;
      c.fillRect(r() * l, r() * h, 2 + r() * 18, 1 + r());
    }
  };
  // Un po' di luce propria: i lati sono in ombra e le scritte devono restare leggibili.
  const carta = (map: CanvasTexture) =>
    new MeshStandardMaterial({ map, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.16, roughness: 1 });
  const cartone = carta(tela(700, 700, (c) => fibre(c, 700)));
  const bianco = carta(tela(256, 256, (c) => fibre(c, 256, 256, BIANCO)));
  const coperto = carta(
    tela(2048, 2048, (c) => {
      fibre(c, 2048);
      c.drawImage(grafica, 0, 0, 2048, 2048);
    }),
  );
  const LUNGO = 2048;
  const ALTO = Math.round((LUNGO * PARETE) / (META * 2));
  const fianco = carta(
    tela(LUNGO, ALTO, (c) => {
      fibre(c, LUNGO, ALTO);
      c.fillStyle = INCHIOSTRO;
      c.font = `900 ${ALTO * 0.56}px Arial, Helvetica, sans-serif`;
      c.textAlign = "center";
      for (const x of [0.21, 0.5, 0.79]) c.fillText("PIZZA", LUNGO * x, ALTO * 0.72);
    }),
  );
  const fronte = carta(
    tela(LUNGO, ALTO, (c) => {
      fibre(c, LUNGO, ALTO);
      const buco = (x: number, y: number, raggio: number, dentro: string) => {
        c.fillStyle = "#e0bd8c"; // spessore del cartone, in luce sotto
        c.beginPath();
        c.arc(x, y + 3, raggio, 0, GIRO);
        c.fill();
        c.fillStyle = dentro;
        c.beginPath();
        c.arc(x, y, raggio, 0, GIRO);
        c.fill();
      };
      // Sfiati ai due angoli e tacca per aprire, al centro sotto il coperchio.
      buco(LUNGO * 0.085, ALTO * 0.5, ALTO * 0.31, "#1a0f08");
      buco(LUNGO * 0.915, ALTO * 0.5, ALTO * 0.31, "#1a0f08");
      buco(LUNGO * 0.5, 0, ALTO * 0.38, "#7a5630");
    }),
  );
  const interno = new MeshStandardMaterial({
    roughness: 1,
    map: tela(1400, 1400, (c) => {
      fibre(c, 1400, 1400, BIANCO);
      c.fillStyle = c.strokeStyle = ROSSO_STAMPA;
      c.lineWidth = 9;
      c.strokeRect(95, 95, 1210, 1210);
      c.lineWidth = 3;
      c.strokeRect(118, 118, 1164, 1164);
      c.font = `${PESO} 330px ${carattere}`;
      c.fillText("Pizza", 185, 465);
      c.fillText("che", 185, 765);
      c.fillText("pizzica", 185, 1065);
      c.font = `${PESO} 50px ${carattere}`;
      c.fillText("Spezz’ A Pizza, Saluzzo", 195, 1215);
      c.translate(890, 190);
      c.rotate(0.12);
      c.scale(3.6, 3.6);
      c.fill(new Path2D(PEPERONCINO));
    }),
  });

  const pezzo = (l: number, h: number, p: number, x: number, y: number, z: number, m: Material = cartone, raggio = 0.008) => {
    const mesh = new Mesh(new RoundedBoxGeometry(l, h, p, 2, raggio), m);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  };
  const foglio = (l: number, h: number, m: Material, x: number, y: number, z: number, rx: number, ry = 0) => {
    const mesh = new Mesh(new PlaneGeometry(l, h), m);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, 0);
    mesh.receiveShadow = true;
    return mesh;
  };
  const S = 0.022;
  const F = 0.05; // i fianchi sono ripiegati su sé stessi: più spessi, col bordo tondo
  const L = META * 2 + F * 2 - S;
  const P = META * 2 + S;
  const scatola = new Group();
  scatola.add(
    pezzo(L, S, P, 0, -S / 2, 0),
    pezzo(L, PARETE, S, 0, PARETE / 2, -META),
    pezzo(L, PARETE, S, 0, PARETE / 2, META),
    pezzo(F, PARETE, P, -L / 2 + F / 2, PARETE / 2, 0, cartone, 0.02),
    pezzo(F, PARETE, P, L / 2 - F / 2, PARETE / 2, 0, cartone, 0.02),
    foglio(META * 2, META * 2, bianco, 0, 0.001, 0, -Math.PI / 2),
    foglio(META * 2, PARETE - 0.02, bianco, 0, PARETE / 2, -META + S / 2 + 0.001, 0),
    foglio(L - 0.04, PARETE - 0.03, fronte, 0, PARETE / 2, META + S / 2 + 0.001, 0),
    foglio(P - 0.04, PARETE - 0.04, fianco, L / 2 + 0.001, PARETE / 2, 0, 0, Math.PI / 2),
  );

  // Coperchio piatto, appena più largo della scatola: le alette si infilano dentro.
  const coperchio = new Group();
  coperchio.position.set(0, PARETE + S, -META);
  const aletta = 0.07;
  coperchio.add(
    pezzo(L + 0.03, S, P + 0.03, 0, 0, META),
    foglio(L + 0.02, P + 0.02, coperto, 0, S / 2 + 0.001, META, -Math.PI / 2),
    pezzo(META * 1.9, aletta, S / 2, 0, -aletta / 2, META * 2 - 0.05, bianco, 0.004),
    pezzo(S / 2, aletta, META * 1.8, -META + 0.03, -aletta / 2, META, bianco, 0.004),
    pezzo(S / 2, aletta, META * 1.8, META - 0.03, -aletta / 2, META, bianco, 0.004),
  );
  // La stampa interna si legge dritta a scatola aperta.
  const dentro = new Mesh(new PlaneGeometry(META * 2 - 0.02, META * 2 - 0.02), interno);
  dentro.rotation.x = Math.PI / 2;
  dentro.position.set(0, -S / 2 - 0.001, META);
  dentro.receiveShadow = true;
  coperchio.add(dentro);
  scatola.add(coperchio, creaCarta());
  return { scatola, coperchio };
}

/* Regia: valori ai vari punti dello scorrimento (p da 0 a 1), interpolati */

const REGIA = [
  { p: 0, inclina: 0.98, gira: 0, spacco: 0, scatola: 0, chiudi: 0, posa: 0, lontano: 1.06, lato: 0.3 },
  { p: 0.03, inclina: 0.98, gira: 0, spacco: 0, scatola: 0, chiudi: 0, posa: 0, lontano: 1.06, lato: 0.3 },
  { p: 0.24, inclina: 0.88, gira: 0.7, spacco: 1, scatola: 0, chiudi: 0, posa: 0, lontano: 1.46, lato: 0.85 },
  { p: 0.34, inclina: 0.84, gira: 0.9, spacco: 1, scatola: 0, chiudi: 0, posa: 0, lontano: 1.46, lato: 0.85 },
  { p: 0.57, inclina: 0.58, gira: 1.5, spacco: 0, scatola: 1, chiudi: 0, posa: 0, lontano: 1.98, lato: -1.15 },
  { p: 0.68, inclina: 0.58, gira: 1.5, spacco: 0, scatola: 1, chiudi: 0, posa: 0, lontano: 1.98, lato: -1.15 },
  { p: 0.84, inclina: 0.86, gira: 1.5, spacco: 0, scatola: 1, chiudi: 1, posa: 0, lontano: 1.45, lato: 0.9 },
  { p: 0.93, inclina: 0.88, gira: 1.5, spacco: 0, scatola: 1, chiudi: 1, posa: 1, lontano: 1.42, lato: 0.9 },
  { p: 1, inclina: 0.88, gira: 1.5, spacco: 0, scatola: 1, chiudi: 1, posa: 1, lontano: 1.42, lato: 0.9 },
];
type Posa = (typeof REGIA)[number];

function posaA(p: number): Posa {
  const i = Math.max(1, REGIA.findIndex((k) => k.p >= p));
  const [a, b] = [REGIA[i - 1], REGIA[i]];
  const t = smoothstep(p, a.p, b.p);
  return Object.fromEntries(Object.keys(a).map((k) => [k, lerp(a[k as keyof Posa], b[k as keyof Posa], t)])) as Posa;
}

export async function creaScena(canvas: HTMLCanvasElement, titolo: string, carattere: string) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = VSMShadowMap;

  const caricatore = new TextureLoader();
  const [colore, rilievo, grafica] = await Promise.all([
    caricatore.loadAsync(pizzaColore.src),
    caricatore.loadAsync(pizzaRilievo.src),
    caricatore.loadAsync(coperchioStampa.src),
    document.fonts.load(`${PESO} 100px ${carattere}`, titolo),
  ]);
  colore.colorSpace = SRGBColorSpace;
  colore.anisotropy = rilievo.anisotropy = 8;

  const mondo = new Scene();
  mondo.environment = creaStudio(renderer);
  mondo.environmentIntensity = 0.5;

  const sole = new DirectionalLight("#ffe3c4", 2.7);
  sole.position.set(-2.6, 4.2, 3);
  sole.castShadow = true;
  sole.shadow.mapSize.set(1024, 1024);
  sole.shadow.radius = 9;
  sole.shadow.blurSamples = 20;
  sole.shadow.bias = -0.0004;
  sole.shadow.normalBias = 0.012;
  Object.assign(sole.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 1, far: 12 });
  const controluce = new DirectionalLight("#ff5a2c", 2.2);
  controluce.position.set(2.4, 1.6, -4);
  mondo.add(sole, controluce, new HemisphereLight("#ffe0c4", "#c2321a", 0.55));

  // La foto ha già la sua luce: una parte resta emissiva, i riflessi sono tenuti bassi.
  const sopra = new MeshPhysicalMaterial({
    map: colore,
    emissive: "#ffffff",
    emissiveMap: colore,
    emissiveIntensity: 0.3,
    bumpMap: rilievo,
    bumpScale: 1.4,
    roughnessMap: rilievo,
    specularIntensity: 0.12,
    side: DoubleSide,
  });
  const opaco = (map: CanvasTexture) =>
    new MeshStandardMaterial({ map, emissive: "#ffd2a4", emissiveMap: map, emissiveIntensity: 0.4, roughness: 1, side: DoubleSide });
  const taglio = opaco(mollica());
  const sotto = opaco(fondo());
  const pizza = creaPizza(rilievo.image as HTMLImageElement, sopra, { taglio, sotto });
  const { scatola, coperchio } = creaScatola(grafica.image as HTMLImageElement, carattere);

  const peperoncini = creaPeperoncini(mondo.environment);
  const sciame = creaSciame(peperoncini, innerWidth < 700 ? 130 : 240);
  const sigillo = peperoncini.singolo(3, 0.56);
  scatola.add(sigillo);
  // Peperoncini appoggiati sul piano, attorno alla scatola.
  for (const [forma, lungo, x, z, gira] of [[0, 0.85, 1.75, 0.55, 0.5], [2, 0.7, 1.5, 1.35, -1.1], [1, 0.75, -1.45, -0.75, 2.3]]) {
    const sparso = peperoncini.singolo(forma, lungo);
    sparso.position.set(x, 0.05, z);
    sparso.rotation.set(-Math.PI / 2, 0, gira);
    scatola.add(sparso);
  }

  const palco = new Group();
  palco.add(pizza.perno, scatola);
  const ombra = new Mesh(new PlaneGeometry(14, 14), new ShadowMaterial({ opacity: 0.32 }));
  ombra.rotation.x = -Math.PI / 2;
  ombra.position.y = -1.25;
  ombra.receiveShadow = true;
  // Il piano su cui poggia la scatola: si inclina con lei, così l'ombra resta attaccata al cartone.
  const piano = new Mesh(new PlaneGeometry(9, 6), new ShadowMaterial({ opacity: 0 }));
  piano.rotation.x = -Math.PI / 2;
  piano.position.set(0, -0.024, -1.2);
  piano.receiveShadow = true;
  palco.add(piano);
  mondo.add(palco, sciame.gruppo, ombra);

  const camera = new PerspectiveCamera(28, 1, 0.1, 40);
  let larghezza = 1;
  let altezza = 1;
  let quadro = 1;
  let giro = 0;

  // Un primo disegno con tutto in vista, scatola compresa: materiali e texture sono pronti prima di scorrere.
  camera.position.z = 8;
  await renderer.compileAsync(mondo, camera);
  renderer.render(mondo, camera);

  return {
    /** l, h: misure del canvas. vista: altezza su cui è composta la scena, più bassa se il telefono mostra la barra. */
    misura(l: number, h: number, vista: number) {
      larghezza = l;
      altezza = h;
      quadro = vista;
      // Al massimo 3,7 milioni di pixel: oltre, le schede video integrate perdono fluidità.
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(3.7e6 / (l * h))));
      renderer.setSize(l, h, false);
      camera.aspect = l / vista;
    },
    /** p: avanzamento 0..1. mx, my: puntatore -1..1. t: secondi. dt: secondi dall'ultimo fotogramma. */
    disegna(p: number, mx: number, my: number, t: number, dt: number) {
      const k = posaA(p);
      const stretto = larghezza < quadro;
      // In piedi la pizza riempie la larghezza, ma lascia sempre posto ai testi sopra e sotto.
      const distanza = stretto ? Math.max(1.5, 0.918 / camera.aspect) : Math.max(1, 1.5 / camera.aspect);
      const largo = stretto ? (distanza * camera.aspect) / 0.918 : Math.max(1, camera.aspect / 1.6);
      giro += dt * 0.16 * (1 - k.scatola);

      pizza.spezza(k.spacco, t);
      pizza.perno.rotation.y = -(k.gira + giro);
      pizza.perno.position.y = 0.004 + (1 - k.scatola) * Math.sin(t * 0.8) * 0.02;
      scatola.visible = k.scatola > 0.001;
      const poggia = smoothstep(k.scatola, 0.8, 1);
      piano.visible = poggia > 0;
      piano.material.opacity = 0.5 * poggia;
      ombra.material.opacity = 0.32 * (1 - smoothstep(k.scatola, 0, 0.5));
      ombra.visible = ombra.material.opacity > 0;
      // Sale chiusa e girata da sotto l'inquadratura; si apre prima di arrivare, o il coperchio taglierebbe le fette.
      const apri = smoothstep(k.scatola, 0.3, 0.62);
      scatola.position.y = lerp((stretto ? -10 : -8.5) * distanza, 0, k.scatola);
      scatola.rotation.y = 1.1 * (1 - smoothstep(k.scatola, 0, 0.9));
      coperchio.rotation.x = -2.42 * apri * (1 - k.chiudi);
      sigillo.visible = k.posa > 0;
      sigillo.position.set(0.5, PARETE + 0.1 + (1 - k.posa) * 2.4, 0.26); // nello spazio libero, senza coprire la stampa
      sigillo.rotation.set(-Math.PI / 2, (1 - k.posa) * 1.4, 1.15 + (1 - k.posa) * 2);
      sciame.muovi(p, k.spacco, k.scatola, k.chiudi, t, stretto, largo);

      palco.rotation.set(k.inclina + my * 0.06, k.scatola * -0.42 * (1 - k.chiudi * 0.45) + mx * 0.1, 0);

      camera.position.z = 4.75 * k.lontano * distanza;
      const via = Math.min(1, p / 0.2);
      camera.setViewOffset(
        larghezza,
        quadro,
        stretto ? 0 : -k.lato * larghezza * 0.2,
        quadro * (stretto ? lerp(0.04, 0.15 - k.scatola * (1 - k.chiudi) * 0.05, via) : -lerp(0.035, k.scatola * (1 - k.chiudi) * 0.155, via)),
        larghezza,
        altezza,
      );
      renderer.render(mondo, camera);
    },
    distruggi() {
      mondo.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        o.geometry.dispose();
        const m = o.material as MeshStandardMaterial;
        m.map?.dispose();
        m.dispose();
      });
      rilievo.dispose();
      mondo.environment?.dispose();
      renderer.dispose();
    },
  };
}
