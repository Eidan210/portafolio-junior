import { cpSync, createReadStream, readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import type { Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/**
 * Precarga las fuentes del primer pintado (subconjunto latin, que cubre tildes
 * y eñes). Sin esto el navegador no las pide hasta que React pinta el texto,
 * tras descargar y ejecutar el JS, y el primer render sale con la fuente de
 * respaldo.
 */
function preloadFonts(patterns: readonly RegExp[]): Plugin {
  return {
    name: "preload-fonts",
    apply: "build",
    // `post`: corre con el bundle ya generado, cuando existen los nombres con hash de las fuentes.
    transformIndexHtml: {
      order: "post",
      handler(_html, ctx) {
        // Las páginas que viven en una carpeta (clasico/, resumen/, summary/) suben un nivel para llegar a los archivos.
        const raiz = "../".repeat(ctx.path.split("/").length - 2) || "./";
        const quieren = /^\/(resumen|summary)\//.test(ctx.path) ? patterns.filter((p) => !p.source.startsWith("silkscreen")) : patterns;
        return Object.keys(ctx.bundle ?? {})
          .filter((file) => quieren.some((p) => p.test(file)))
          .map((file) => ({
            tag: "link",
            attrs: { rel: "preload", as: "font", type: "font/woff2", href: `${raiz}${file}`, crossorigin: "" },
            injectTo: "head" as const,
          }));
      },
    },
  };
}

const PYODIDE_TYPES: Record<string, string> = {
  ".mjs": "text/javascript",
  ".wasm": "application/wasm",
  ".zip": "application/zip",
  ".json": "application/json",
};

/**
 * Publica el núcleo de Pyodide en `clasico/pyodide/` del propio sitio, sin CDN: la terminal en vivo de los
 * proyectos en Python lo descarga solo al abrirse (`src/live/python.ts`). Son los archivos que pide
 * `loadPyodide`; en desarrollo se sirven desde node_modules y en el build se copian a `dist/clasico/pyodide/`.
 */
function pyodideCore(files: readonly string[]): Plugin {
  const dir = fileURLToPath(new URL("./node_modules/pyodide/", import.meta.url));
  return {
    name: "pyodide-core",
    configureServer(server) {
      server.middlewares.use("/clasico/pyodide", (req, res, next) => {
        const file = (req.url ?? "").split("?")[0]?.replace(/^\//, "") ?? "";
        if (!files.includes(file)) return next();
        res.setHeader("Content-Type", PYODIDE_TYPES[extname(file)] ?? "application/octet-stream");
        createReadStream(join(dir, file)).pipe(res);
      });
    },
    generateBundle() {
      for (const file of files) this.emitFile({ type: "asset", fileName: `clasico/pyodide/${file}`, source: readFileSync(join(dir, file)) });
    },
  };
}

/**
 * La versión anterior sigue completa en `clasico/` (inglés, temas, terminales en vivo). Pide sus imágenes, demos y CV con
 * rutas relativas a su propia página, así que `public/` también se sirve desde allí: una copia en el build y, en desarrollo,
 * los mismos archivos.
 */
function publicInClasico(): Plugin {
  const root = (path: string) => fileURLToPath(new URL(path, import.meta.url));
  let build = false;
  return {
    name: "public-in-clasico",
    configResolved(config) {
      build = config.command === "build";
    },
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const file = /^\/clasico\/((?:clawd|cv|demos|img|proyectos)\/.*|favicon[\w-]*\.svg.*|404\.html.*)$/.exec(req.url ?? "")?.[1];
        if (file) req.url = `/${file}`;
        next();
      });
    },
    closeBundle() {
      if (build) cpSync(root("./public"), root("./dist/clasico"), { recursive: true });
    },
  };
}

// `base: "./"` deja el build portable: sirve igual en un dominio raíz que en
// un subpath de GitHub Pages sin reconfigurar.
export default defineConfig({
  base: "./",
  plugins: [
    react(),
    tailwindcss(),
    preloadFonts([/inter-latin-wght-normal-[\w-]+\.woff2$/, /plus-jakarta-sans-latin-wght-normal-[\w-]+\.woff2$/, /silkscreen-latin-400-normal-[\w-]+\.woff2$/]),
    pyodideCore(["pyodide.mjs", "pyodide.asm.mjs", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"]),
    publicInClasico(),
  ],
  // Mapas de fuentes publicados: el código ya es público en GitHub y así los errores del sitio se leen con su fuente.
  build: {
    sourcemap: true,
    rolldownOptions: {
      input: {
        sitio: fileURLToPath(new URL("./index.html", import.meta.url)),
        clasico: fileURLToPath(new URL("./clasico/index.html", import.meta.url)),
        // El resumen rápido, una página por idioma.
        resumen: fileURLToPath(new URL("./resumen/index.html", import.meta.url)),
        summary: fileURLToPath(new URL("./summary/index.html", import.meta.url)),
      },
    },
  },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
});
