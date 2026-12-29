// El color del código de las pruebas: un repaso por palabras, suficiente para leer Java, SQL, JS, Python, JSON, HTML y CSS.
const PAL = {
  java: "abstract|boolean|case|catch|class|continue|else|enum|extends|false|final|for|if|implements|implementation|int|compileOnly|runtimeOnly|developmentOnly|interface|long|new|null|private|protected|public|return|static|super|switch|this|throw|true|try|void|while|double|dependencies",
  js: "async|await|case|catch|class|const|continue|else|export|extends|false|for|function|if|import|let|new|null|of|return|super|this|throw|true|try|undefined|while",
  sql: "ACTIVE|AND|AS|BIGINT|BIGSERIAL|BY|CHECK|CONSTRAINT|CREATE|CURRENT_TIMESTAMP|DATE|DECIMAL|DEFAULT|EXISTS|FOREIGN|FROM|IF|IN|INDEX|INT|INTEGER|JOIN|KEY|LEFT|NOT|NULL|ON|OR|ORDER|PRIMARY|REFERENCES|SELECT|SET|TABLE|TIMESTAMP|TIME|UNIQUE|UPDATE|VARCHAR|WHERE|WITH|ZONE|ENGINE|AUTO_INCREMENT",
  py: "and|as|class|continue|def|elif|else|except|False|for|from|global|if|import|in|is|not|None|or|raise|return|True|try|while|with",
  json: "true|false|null", css: "", html: "", log: "",
};
const COMUN = [["c", String.raw`\/\/.*$|\/\*.*?\*\/|<!--.*?-->`], ["s", String.raw`"(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'?|` + "`(?:[^`\\\\]|\\\\.)*`?"], ["a", String.raw`@\w+`], ["n", String.raw`(?<![\w#.-])\d[\d_.]*[LlFf]?\b`]];
const REGLA = {
  py: [["c", String.raw`#.*$`], ...COMUN.slice(1)], sql: [["c", String.raw`--.*$`], ...COMUN.slice(1)],
  html: [COMUN[0], ["s", String.raw`"[^"]*"`], ["p", String.raw`<\/?[\w-]+|\/?>`], ["f", String.raw`[\w-]+(?==)`]],
  css: [["c", String.raw`\/\*.*?\*\/`], ["a", String.raw`@[\w-]+`], ["f", String.raw`[\w-]+(?=\s*:)`], ["n", String.raw`#[0-9a-f]{3,8}\b|\b\d[\d.]*(?:px|fr|rem|em|%|s)?`], ["p", String.raw`\.[a-zA-Z][\w-]*`]],
  log: [["n", String.raw`^[0-9a-f]{7}`], ["p", String.raw`(?<=^\w{7} )\w+(?:\([^)]*\))?(?=:)`]],
  json: [["f", String.raw`"(?:[^"\\]|\\.)*"(?=\s*:)`], ...COMUN.slice(1)],
};
const hechas = {};
function regla(l) {
  return (hechas[l] ??= (() => { const r = [...(REGLA[l] ?? COMUN)]; if (PAL[l]) r.push(["p", String.raw`\b(?:${PAL[l]})\b`]); if (["java", "js", "py"].includes(l)) r.push(["f", String.raw`\b[a-zA-Z_]\w*(?=\()`], ["t", String.raw`\b[A-Z]\w*[a-z]\w*\b`]); return { x: new RegExp(r.map(([, e]) => `(${e})`).join("|"), l === "sql" ? "gi" : "g"), k: r.map(([k]) => k) }; })());
}
/** Una línea partida en [clase, texto]; la clase "" es texto sin color. */
export function trozos(linea, l) {
  const { x, k } = regla(l), out = []; let i = 0; x.lastIndex = 0;
  for (let m; (m = x.exec(linea)); ) { if (!m[0]) { x.lastIndex++; continue; } if (m.index > i) out.push(["", linea.slice(i, m.index)]); out.push([k[m.slice(1).findIndex((g) => g !== undefined)], m[0]]); i = m.index + m[0].length; }
  if (i < linea.length) out.push(["", linea.slice(i)]); return out;
}
/** Los mismos colores para la página y para la pantalla que se enciende dentro del cubo. */
export const TINTA = { "": "#e9e2d4", c: "#968d80", s: "#b7cc98", n: "#ecbf73", a: "#dba4c6", p: "#f0a183", f: "#9cc3e8", t: "#9fd0c5" };
