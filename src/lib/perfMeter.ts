/**
 * Medidor de fluidez para comprobarla en el equipo de cada quien (`?perf=1`): cuadros por segundo y tiempo entre cuadros del
 * último segundo (mediana, p95 y el peor), cuántos cuadros se saltaron (los que tardaron más de 1,5 veces el intervalo de la
 * pantalla, sea de 60, 120 o 144 Hz) y, donde el navegador las informa, las tareas largas (> 50 ms) del hilo principal en
 * los últimos 10 s. Mide con `requestAnimationFrame`: es lo que se ve, no una estimación.
 *
 * Una etiqueta fija en la esquina, que no recibe clics (`pointer-events: none`) ni la leen los lectores de pantalla. Solo
 * se descarga con el parámetro; sin él no existe.
 */

const WINDOW_MS = 1000;
const LONG_TASK_WINDOW_MS = 10_000;
/** Un hueco mayor (pestaña oculta, depurador) no es un cuadro: no cuenta. */
const GAP_MS = 1000;

const quantile = (sorted: readonly number[], q: number) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;

export function startPerfMeter(): () => void {
  const el = document.createElement("div");
  el.setAttribute("aria-hidden", "true");
  el.dataset.perfMeter = "";
  el.style.cssText = [
    "position:fixed",
    "left:8px",
    "bottom:8px",
    "z-index:2147483647",
    "pointer-events:none",
    "padding:6px 9px",
    "border-radius:9px",
    "background:rgb(10 12 16 / 0.78)",
    "color:#eaf6ec",
    "font:600 11px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",
    "font-variant-numeric:tabular-nums",
    "white-space:pre",
  ].join(";");
  document.body.appendChild(el);

  /** Marcas de tiempo de los cuadros del último segundo. */
  const stamps: number[] = [];
  /** Intervalo de la pantalla: el menor tiempo entre cuadros visto (redondeado a lo que da el navegador). */
  let interval = Infinity;
  const longTasks: number[] = [];
  let observer: PerformanceObserver | null = null;
  try {
    observer = new PerformanceObserver((list) => {
      for (const e of list.getEntries()) longTasks.push(e.startTime + e.duration);
    });
    observer.observe({ type: "longtask", buffered: false });
  } catch {
    observer = null;
  }

  let raf = 0;
  let shownAt = 0;
  const frame = (now: number) => {
    const prev = stamps[stamps.length - 1];
    if (prev !== undefined && now - prev > GAP_MS) stamps.length = 0;
    stamps.push(now);
    while (stamps.length > 0 && (stamps[0] ?? now) < now - WINDOW_MS) stamps.shift();
    if (now - shownAt >= 250) {
      shownAt = now;
      render(now);
    }
    raf = requestAnimationFrame(frame);
  };

  const render = (now: number) => {
    const deltas: number[] = [];
    for (let i = 1; i < stamps.length; i++) deltas.push((stamps[i] ?? 0) - (stamps[i - 1] ?? 0));
    if (deltas.length < 2) return;
    // El intervalo de la pantalla: la mediana más baja vista (con pocos cuadros lentos no sube).
    const sorted = [...deltas].sort((a, b) => a - b);
    interval = Math.min(interval, quantile(sorted, 0.5));
    const span = (stamps[stamps.length - 1] ?? now) - (stamps[0] ?? now);
    const fps = span > 0 ? (deltas.length * 1000) / span : 0;
    const dropped = deltas.reduce((n, d) => n + Math.max(0, Math.round(d / interval) - 1), 0);
    while (longTasks.length > 0 && (longTasks[0] ?? now) < now - LONG_TASK_WINDOW_MS) longTasks.shift();
    const hz = Math.round(1000 / interval);
    const lines = [
      `${fps.toFixed(0).padStart(3)} fps   pantalla ~${hz} Hz`,
      `cuadro ${quantile(sorted, 0.5).toFixed(1)} ms · p95 ${quantile(sorted, 0.95).toFixed(1)} · máx ${(sorted[sorted.length - 1] ?? 0).toFixed(1)}`,
      `saltados ${dropped} (1 s)${observer ? ` · tareas largas ${longTasks.length} (10 s)` : ""}`,
    ];
    // Resolución interna de la escena 3D (la baja y la sube `scene/governor.ts` según el ritmo): píxeles por píxel CSS.
    const canvas = document.querySelector<HTMLCanvasElement>(".scene-canvas");
    if (canvas && canvas.clientWidth > 0) lines.push(`escena 3D ×${(canvas.width / canvas.clientWidth).toFixed(2)} píxeles`);
    el.textContent = lines.join("\n");
    el.style.color = dropped > 2 ? "#ffd8a8" : "#eaf6ec";
  };

  raf = requestAnimationFrame(frame);
  return () => {
    cancelAnimationFrame(raf);
    observer?.disconnect();
    el.remove();
  };
}
