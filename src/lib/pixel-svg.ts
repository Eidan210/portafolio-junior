/**
 * Pixel-art como SVG: convierte una cuadrícula de letras en trazados, un rectángulo por tramo contiguo de cada
 * color. La usan los adornos navideños en línea (árbol y muñeco de nieve). Una letra sin color en la paleta
 * (por ejemplo `.`) es una celda transparente.
 */
export type PixelPath = { fill: string; d: string };

export function pathsByColor(grid: readonly (readonly string[])[], palette: Record<string, string>): PixelPath[] {
  const out = new Map<string, string[]>();
  grid.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x] ?? ".";
      const color = palette[ch];
      if (!color) {
        x++;
        continue;
      }
      const x0 = x;
      while (x < row.length && row[x] === ch) x++;
      const list = out.get(color) ?? [];
      list.push(`M${x0} ${y}h${x - x0}v1h-${x - x0}z`);
      out.set(color, list);
    }
  });
  return [...out.entries()].map(([fill, d]) => ({ fill, d: d.join("") }));
}
