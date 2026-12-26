"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import poster from "./foto/pizza-poster.webp";
import s from "./page.module.css";

type Scena = {
  misura(l: number, h: number, vista: number): void;
  disegna(p: number, mx: number, my: number, t: number, dt: number): void;
  distruggi(): void;
};

/**
 * Lega una scena 3D allo scorrimento di un blocco alto più di uno schermo. Si carica quando il blocco si avvicina.
 * trova: il blocco e l'elemento che dà l'altezza su cui la scena è composta.
 */
function useScena(
  carica: () => Promise<(canvas: HTMLCanvasElement) => Promise<Scena>>,
  trova: (palco: HTMLElement) => { racconto: HTMLElement; vista: Element },
) {
  const ref = useRef<HTMLDivElement>(null);
  const [stato, setStato] = useState<"viva" | "ferma">();

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const palco = ref.current!;
    const { racconto, vista } = trova(palco);
    const canvas = document.createElement("canvas");
    let chiuso = false;
    let chiudi = () => {};

    const avvia = () =>
      carica()
        .then((crea) => crea(canvas))
        .then((scena) => {
          if (chiuso) return scena.distruggi();

          const mira = { x: 0, y: 0 };
          const punta = { x: 0, y: 0 };
          let p = -1;
          let prima = 0;
          let id = 0;

          const passo = (ora: number) => {
            id = requestAnimationFrame(passo);
            const dt = Math.min((ora - prima) / 1000, 0.05);
            prima = ora;
            const { top, height } = racconto.getBoundingClientRect();
            const meta = Math.min(1, Math.max(0, -top / (height - innerHeight)));
            const morbido = 1 - Math.exp(-dt * 7);
            p = p < 0 ? meta : p + (meta - p) * morbido;
            punta.x += (mira.x - punta.x) * morbido * 0.6;
            punta.y += (mira.y - punta.y) * morbido * 0.6;
            racconto.style.setProperty("--calore", p.toFixed(4));
            scena.disegna(p, punta.x, punta.y, ora / 1000, dt);
          };
          const muovi = (e: PointerEvent) => {
            if (e.pointerType !== "mouse") return;
            mira.x = (e.clientX / innerWidth) * 2 - 1;
            mira.y = (e.clientY / innerHeight) * 2 - 1;
          };
          const misura = new ResizeObserver(() => scena.misura(palco.clientWidth, palco.clientHeight, vista.clientHeight));
          const visibile = new IntersectionObserver(([e]) => {
            cancelAnimationFrame(id);
            if (e.isIntersecting) id = requestAnimationFrame((ora) => passo((prima = ora)));
          });

          palco.append(canvas);
          misura.observe(palco);
          visibile.observe(racconto);
          addEventListener("pointermove", muovi, { passive: true });
          setStato("viva");

          chiudi = () => {
            cancelAnimationFrame(id);
            misura.disconnect();
            visibile.disconnect();
            removeEventListener("pointermove", muovi);
            canvas.remove();
            scena.distruggi();
          };
        })
        .catch((errore) => {
          console.warn("Scena 3D non disponibile, resta l'immagine:", errore);
          setStato("ferma");
        });

    const vicino = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        vicino.disconnect();
        avvia();
      },
      { rootMargin: "150% 0px" },
    );
    vicino.observe(racconto);

    return () => {
      chiuso = true;
      vicino.disconnect();
      chiudi();
    };
  }, [carica, trova]);

  return [ref, stato] as const;
}

const caricaPizza = () => import("./scena").then((m) => m.creaScena);
const trovaRacconto = (palco: HTMLElement) => ({ racconto: palco.parentElement!, vista: palco.nextElementSibling! });

/** La pizza 3D che segue lo scorrimento. Senza WebGL o con movimento ridotto resta l'immagine ferma. */
export function Palco() {
  const [ref, stato] = useScena(caricaPizza, trovaRacconto);

  return (
    <>
      <div className={s.fondo} />
      <div ref={ref} className={`${s.palco} ${stato ? s[stato] : ""}`} aria-hidden="true">
        <Image src={poster} alt="" preload sizes="(max-width: 799px) 109vw, 67vw" />
      </div>
    </>
  );
}

const caricaVetrina = () => import("./vetrina").then((m) => m.creaVetrina);
const trovaSfilata = (palco: HTMLElement) => ({ racconto: palco.parentElement!.parentElement!, vista: palco });

/** Le pizze della casa in 3D fra i loro nomi. children: titolo, nomi e immagini, che bastano anche senza la scena. */
export function Vetrina({ children }: { children: ReactNode }) {
  const [ref, stato] = useScena(caricaVetrina, trovaSfilata);

  return (
    <div className={`${s.sfilata} ${stato ? s[stato] : ""}`}>
      <div className={s.quadro}>
        {children}
        <div ref={ref} className={s.tavola} aria-hidden="true" />
      </div>
    </div>
  );
}
