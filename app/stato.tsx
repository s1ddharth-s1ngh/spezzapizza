"use client";

import { useSyncExternalStore } from "react";
import { stato } from "./orari";

function ogniTanto(aggiorna: () => void) {
  const id = setInterval(aggiorna, 10_000);
  return () => clearInterval(id);
}

function useStato() {
  const minuto = useSyncExternalStore(ogniTanto, () => Math.floor(Date.now() / 60_000), () => null);
  return minuto === null ? null : stato(new Date(minuto * 60_000));
}

export function ApertoOra({ className }: { className: string }) {
  const s = useStato();
  return (
    <p className={className} data-aperto={s?.aperto}>
      {s?.testo ?? "11–15 e 17–22, chiuso il martedì"}
    </p>
  );
}

export function AvvisoFeste({ className }: { className: string }) {
  return useStato()?.feste ? (
    <p className={className}>Fino al 10 gennaio 2027 siamo aperti tutti i giorni, martedì compreso.</p>
  ) : null;
}
