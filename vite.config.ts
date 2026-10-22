import { createReadStream, readFileSync } from "node:fs";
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
        return Object.keys(ctx.bundle ?? {})
          .filter((file) => patterns.some((p) => p.test(file)))
          .map((file) => ({
            tag: "link",
            attrs: { rel: "preload", as: "font", type: "font/woff2", href: `./${file}`, crossorigin: "" },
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
 * Publica el núcleo de Pyodide en `pyodide/` del propio sitio, sin CDN: la terminal en vivo de los
 * proyectos en Python lo descarga solo al abrirse (`src/live/python.ts`). Son los archivos que pide
 * `loadPyodide`; en desarrollo se sirven desde node_modules y en el build se copian a `dist/pyodide/`.
 */
function pyodideCore(files: readonly string[]): Plugin {
  const dir = fileURLToPath(new URL("./node_modules/pyodide/", import.meta.url));
  return {
    name: "pyodide-core",
    configureServer(server) {
      server.middlewares.use("/pyodide", (req, res, next) => {
        const file = (req.url ?? "").split("?")[0]?.replace(/^\//, "") ?? "";
        if (!files.includes(file)) return next();
        res.setHeader("Content-Type", PYODIDE_TYPES[extname(file)] ?? "application/octet-stream");
        createReadStream(join(dir, file)).pipe(res);
      });
    },
    generateBundle() {
      for (const file of files) this.emitFile({ type: "asset", fileName: `pyodide/${file}`, source: readFileSync(join(dir, file)) });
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
  ],
  // Mapas de fuentes publicados: el código ya es público en GitHub y así los errores del sitio se leen con su fuente.
  build: { sourcemap: true },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
});
