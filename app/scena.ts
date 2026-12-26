import {
  CanvasTexture,
  Group,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  ShadowMaterial,
  TextureLoader,
  type Material,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { creaPeperoncini, creaSciame, dado } from "./peperoncini";
import { creaMondo, creaPizza, tela } from "./pizza";
import coperchioStampa from "./foto/coperchio.svg";
import profilo from "./foto/pizza.json";
import pizzaColore from "./foto/pizza.webp";
import pizzaRilievo from "./foto/pizza-rilievo.webp";

const GIRO = Math.PI * 2;
const { smoothstep, lerp } = MathUtils;

/* Scatola */

const META = 1.13;
const PARETE = 0.24;
const KRAFT = "#bea382";
const BIANCO = "#eceef0";
const INCHIOSTRO = "#322e2c";

/** La scatola vera della pizzeria, ripresa dalle foto. grafica: la stampa del coperchio, su fondo trasparente. */
function creaScatola(grafica: HTMLImageElement) {
  const r = dado(23);
  const fibre = (c: CanvasRenderingContext2D, l: number, h = l) => {
    c.fillStyle = KRAFT;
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
  const bianco = new MeshStandardMaterial({ color: BIANCO, emissive: BIANCO, emissiveIntensity: 0.16, roughness: 1 });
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
    foglio(META * 2 - 0.02, META * 2 - 0.02, bianco, 0, -S / 2 - 0.001, META, Math.PI / 2),
    foglio(L + 0.02, P + 0.02, coperto, 0, S / 2 + 0.001, META, -Math.PI / 2),
    pezzo(META * 1.9, aletta, S / 2, 0, -aletta / 2, META * 2 - 0.05, bianco, 0.004),
    pezzo(S / 2, aletta, META * 1.8, -META + 0.03, -aletta / 2, META, bianco, 0.004),
    pezzo(S / 2, aletta, META * 1.8, META - 0.03, -aletta / 2, META, bianco, 0.004),
  );
  scatola.add(coperchio);
  return { scatola, coperchio };
}

/* Regia: valori ai vari punti dello scorrimento (p da 0 a 1), interpolati */

const REGIA = [
  { p: 0, inclina: 0.98, gira: 0, spacco: 0, scatola: 0, chiudi: 0, posa: 0, lontano: 1.06, lato: 0.3 },
  { p: 0.03, inclina: 0.98, gira: 0, spacco: 0, scatola: 0, chiudi: 0, posa: 0, lontano: 1.06, lato: 0.3 },
  { p: 0.24, inclina: 0.88, gira: 0.7, spacco: 1, scatola: 0, chiudi: 0, posa: 0, lontano: 1.46, lato: 0.85 },
  { p: 0.34, inclina: 0.84, gira: 0.9, spacco: 1, scatola: 0, chiudi: 0, posa: 0, lontano: 1.46, lato: 0.85 },
  { p: 0.57, inclina: 0.58, gira: 1.5, spacco: 0, scatola: 1, chiudi: 0, posa: 0, lontano: 2.12, lato: -1.24 },
  { p: 0.68, inclina: 0.58, gira: 1.5, spacco: 0, scatola: 1, chiudi: 0, posa: 0, lontano: 2.12, lato: -1.24 },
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

export async function creaScena(canvas: HTMLCanvasElement) {
  const { renderer, mondo, misura, distruggi } = creaMondo(canvas);
  const [pizza, grafica] = await Promise.all([
    creaPizza(pizzaColore, pizzaRilievo, profilo),
    new TextureLoader().loadAsync(coperchioStampa.src),
  ]);
  const { scatola, coperchio } = creaScatola(grafica.image as HTMLImageElement);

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
      misura(l, h);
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
    distruggi,
  };
}
