import { Group, MathUtils, Mesh, PerspectiveCamera, PlaneGeometry, ShadowMaterial } from "three";
import { creaPeperoncini, creaSciame } from "./peperoncini";
import { creaMondo, creaPizza } from "./pizza";
import gorgonzola from "./foto/gorgonzola.json";
import gorgonzolaRilievo from "./foto/gorgonzola-rilievo.webp";
import gorgonzolaSopra from "./foto/gorgonzola-sopra.webp";
import vegetariana from "./foto/vegetariana.json";
import vegetarianaRilievo from "./foto/vegetariana-rilievo.webp";
import vegetarianaSopra from "./foto/vegetariana-sopra.webp";

const { smoothstep, lerp } = MathUtils;

/** Le due pizze della casa: scorrendo, una rotola via e l'altra prende il suo posto. */
export async function creaVetrina(canvas: HTMLCanvasElement) {
  const { renderer, mondo, misura, distruggi } = creaMondo(canvas);
  const pizze = await Promise.all([
    creaPizza(gorgonzolaSopra, gorgonzolaRilievo, gorgonzola),
    creaPizza(vegetarianaSopra, vegetarianaRilievo, vegetariana),
  ]);
  for (const p of pizze) p.spezza(0, 0); // tutti gli spicchi al loro posto: poi se ne muove uno solo
  const sciame = creaSciame(creaPeperoncini(mondo.environment), innerWidth < 700 ? 90 : 180);

  const palco = new Group();
  const ombra = new Mesh(new PlaneGeometry(16, 10), new ShadowMaterial({ opacity: 0.4 }));
  ombra.rotation.x = -Math.PI / 2;
  ombra.position.y = -0.3;
  ombra.receiveShadow = true;
  palco.add(ombra, ...pizze.map((p) => p.perno));
  mondo.add(palco, sciame.gruppo);

  const camera = new PerspectiveCamera(28, 1, 0.1, 40);
  let larghezza = 1;
  let altezza = 1;
  camera.position.z = 8;
  await renderer.compileAsync(mondo, camera);

  return {
    misura(l: number, h: number) {
      larghezza = l;
      altezza = h;
      misura(l, h);
      camera.aspect = l / h;
    },
    disegna(p: number, mx: number, my: number, t: number) {
      const stretto = larghezza < altezza;
      const distanza = stretto ? Math.max(5.9, 3.55 / camera.aspect ** 0.9) : Math.max(4.15, 6.6 / camera.aspect);
      const meta = Math.tan(MathUtils.degToRad(14)) * distanza * camera.aspect;
      // Stessi tempi dei nomi, che seguono --avanti nel CSS.
      const avanti = MathUtils.clamp((p - 0.34) / 0.32, 0, 1);

      pizze.forEach(({ perno, fette }, n) => {
        const via = n - avanti; // 0 al centro, ±1 di lato
        const aperta = n ? smoothstep(p, 0.6, 0.92) : lerp(0.35, 1, smoothstep(p, 0, 0.28));
        perno.position.set(via * (meta + (stretto ? 1.1 : 0.62)), Math.sin(t * 0.8 + n * 2) * 0.02, Math.abs(via) * 0.35);
        // Il terzo spicchio esce a sinistra, verso chi guarda; mentre si sposta, la pizza rotola nel verso giusto.
        perno.rotation.y = fette[2].medio - (stretto ? 0.62 : 0.84) * Math.PI - via * 2.4 + Math.sin(t * 0.25 + n) * 0.05;
        const { fetta, cx, cz, medio } = fette[2];
        const fuori = aperta * (0.34 + Math.sin(t * 0.9) * 0.012);
        fetta.position.set(cx + Math.cos(medio) * fuori, aperta * 0.2, cz + Math.sin(medio) * fuori);
        fetta.rotation.set(-Math.sin(medio) * aperta * 0.12, 0, Math.cos(medio) * aperta * 0.12);
      });
      sciame.muovi(p * 0.6, 0.15, 0, 0, t, stretto, Math.max(1, camera.aspect / 1.6));

      palco.rotation.set(0.92 + my * 0.06, mx * 0.09, 0);
      camera.position.z = distanza;
      camera.setViewOffset(larghezza, altezza, 0, altezza * (stretto ? -0.01 : -0.14), larghezza, altezza);
      renderer.render(mondo, camera);
    },
    distruggi,
  };
}
