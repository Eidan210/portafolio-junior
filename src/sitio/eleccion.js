// La elección: dos mitades vivas. A la izquierda el escritorio en pequeño; a la derecha, una tira con lo que hay al bajar.
import { tr } from "./idioma.js";
import { $, $$ } from "./util.js";
import { APPS, ico } from "./os.js";
import { paintWallpaper } from "@/os/wallpapers";

export function montarEleccion(d, abrirOS) {
  const sec = $("#elige"), aparato = $("#aparato"), buddy = $("#arbitro"), con = d.projects.filter((p) => p.image);
  aparato.innerHTML = `<div class="pantA"><canvas width="640" height="400"></canvas>
    <div class="bm"><b style="margin:0">Eidan OS</b><span>${tr("Archivo")}</span><span>${tr("Ventana")}</span><b id="horaA"></b></div>
    <div class="vn v1">${con.slice(0, 5).map((p) => `<i style="background-image:url(proyectos/${p.image})"></i>`).join("")}<i></i></div>
    <div class="vn v2">eidan@os ~ % ${tr("Proyectos").toLowerCase()}\n${d.projects.slice(0, 5).map((p) => p.title).join("\n")}</div>
    <div class="dk">${Object.keys(APPS).map(ico).join("")}</div><div class="rj">${Object.keys(APPS).map(ico).join("")}</div></div>`;
  paintWallpaper($("canvas", aparato).getContext("2d"), 640, 400, "cordillera", true);
  paintWallpaper($("#cieloOS").getContext("2d"), 480, 560, "valle", true);
  const n = new Date(); $("#horaA").textContent = `${n.getHours()}:${String(n.getMinutes()).padStart(2, "0")}`;
  const cinco = (k, m = "") => Array.from({ length: k }, () => `<i${m}></i>`).join("");
  const minis = `<div class="mz mz1"><i></i></div><div class="mz mz2">${cinco(3)}</div><div class="mz mz3"><i></i></div><div class="mz mz4"><div>${cinco(15)}</div></div><div class="mz mz5"><i style="background-image:url(proyectos/${con[0].image})"></i></div><div class="mz mz6"><i></i></div><div class="mz mz7"><i></i></div>`;
  $("#tira").innerHTML = minis + minis;

  // Buddy mira hacia el lado que estás considerando.
  const mira = (l) => { if (sec.dataset.mira === l) return; if (l) sec.dataset.mira = l; else delete sec.dataset.mira; buddy.src = `clawd/clawd${l === "izq" ? "-looking-left" : l === "der" ? "-looking-right" : ""}.png`; };
  for (const l of $$(".lado", sec)) {
    l.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && mira(l.dataset.lado));
    l.addEventListener("focusin", () => mira(l.dataset.lado));
    l.addEventListener("click", (e) => { if (!e.target.closest("a,button")) $(".b1", l).click(); });
  }
  sec.addEventListener("pointerleave", () => mira(null));
  $("#irOS").onclick = () => abrirOS($(".pantA", aparato));
  new IntersectionObserver(([e]) => { sec.toggleAttribute("data-ve", e.isIntersecting); }).observe(sec);
}
