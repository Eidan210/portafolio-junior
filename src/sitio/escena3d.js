/** ¿Se dibuja la escena 3D? La misma regla que `@/scene/mode.ts`, sin React: WebGL 2 con aceleración y sin ahorro de datos. `?3d=1` la fuerza (pruebas). */
export function escena3d() {
  const forzada = new URLSearchParams(location.search).get("3d") === "1";
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return false;
    const ext = gl.getExtension("WEBGL_debug_renderer_info"), quien = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? "") : "";
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return forzada || (!/swiftshader|llvmpipe|software|basic render/i.test(quien) && !navigator.connection?.saveData);
  } catch {
    return false;
  }
}
