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
  Scene,
  SRGBColorSpace,
  TextureLoader,
  VSMShadowMap,
  WebGLRenderer,
  type Material,
} from "three";
import { creaStudio, dado } from "./peperoncini";

const GIRO = Math.PI * 2;
const { smoothstep, lerp } = MathUtils;

/* Pizza: raggio 1, appoggiata su y = 0. La foto dall'alto è la texture, il bordo e i tagli sono i suoi. */

const LATO = 1.12; // metà lato della texture, in raggi
const PASTA = 0.03;
const CORNICIONE = 0.105;
const PIEGA = 0.055; // altezza a cui il cornicione è più largo

type Profilo = { centro: number[]; tagli: number[]; bordo: number[] };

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

export function tela(l: number, h: number, disegna: (c: CanvasRenderingContext2D) => void) {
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

function impasta(rilievo: HTMLImageElement, profilo: Profilo, sopra: Material, materiali: { taglio: Material; sotto: Material }) {
  const bordo = (a: number) => {
    const n = profilo.bordo.length;
    const i = ((((a / GIRO) % 1) + 1) % 1) * n;
    const j = Math.floor(i);
    return lerp(profilo.bordo[j % n], profilo.bordo[(j + 1) % n], i - j);
  };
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
    fette,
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

/** Una pizza dalle sue foto: colore e rilievo visti dall'alto, più il profilo del bordo e dei tagli. */
export async function creaPizza(foto: { src: string }, altezze: { src: string }, profilo: Profilo) {
  const caricatore = new TextureLoader();
  const [colore, rilievo] = await Promise.all([caricatore.loadAsync(foto.src), caricatore.loadAsync(altezze.src)]);
  colore.colorSpace = SRGBColorSpace;
  colore.anisotropy = rilievo.anisotropy = 8;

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
  return impasta(rilievo.image as HTMLImageElement, profilo, sopra, { taglio, sotto });
}

/** Disegnatore, mondo e luci uguali per tutte le scene. */
export function creaMondo(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = VSMShadowMap;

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

  return {
    renderer,
    mondo,
    /** Al massimo 3,7 milioni di pixel: oltre, le schede video integrate perdono fluidità. */
    misura(l: number, h: number) {
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(3.7e6 / (l * h))));
      renderer.setSize(l, h, false);
    },
    distruggi() {
      mondo.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        o.geometry.dispose();
        const m = o.material as MeshStandardMaterial;
        m.map?.dispose();
        m.bumpMap?.dispose();
        m.dispose();
      });
      mondo.environment?.dispose();
      renderer.dispose();
    },
  };
}
