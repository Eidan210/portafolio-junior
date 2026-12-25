/**
 * Planta del diorama (unidades del mundo; y hacia arriba, la cámara mira desde +x +z): dónde va cada cosa grande. Todo lo
 * que depende de estas medidas (la hierba que no crece sobre la tarima, el suelo plano, las piedras del borde, la guirnalda,
 * los regalos, las sombras del sol) las lee de aquí, así que mover la mesa o la silla es cambiar un número.
 *
 * La mesa es ancha (25,4 × 11): a la izquierda la pantalla vertical, en el centro el monitor principal con el teclado y la
 * alfombrilla delante, luego la taza, la lámpara y, en el extremo derecho, la torre. Clawd se sienta a su derecha, de cara
 * a la cámara, con el árbol detrás.
 */

/** Tapa de la mesa: de `x0` a `x1` y de `z0` (fondo) a `z1` (frente), con la cara de arriba a la altura `top`. */
export const DESK = { x0: -15.2, x1: 10.2, z0: -5.5, z1: 5.5, top: 7 } as const;

/** La tarima de tablas: el rectángulo donde no crece hierba. */
export const DECK = { x0: -19, x1: 23.5, z0: -9, z1: 12 };

/** La alfombra ovalada (centro y semiejes) y el gato que duerme en ella (posición y giro). */
export const RUG = { x: 11.4, z: 3, a: 9, b: 6 };
export const CAT = { x: 6.8, z: 7, yaw: 0.55 };

/** Replantea la tarima, la alfombra y el gato (la portada nueva pone a Buddy frente al teclado). Antes de construir nada. */
export function replantear(p: { deck?: Partial<typeof DECK>; rug?: Partial<typeof RUG>; cat?: Partial<typeof CAT>; tree?: Partial<typeof TREE> }): void {
  Object.assign(DECK, p.deck);
  Object.assign(RUG, p.rug);
  Object.assign(CAT, p.cat);
  Object.assign(TREE, p.tree);
}

/** La silla de Clawd (su centro en el suelo); Clawd va sentado en ella. */
export const CHAIR = { x: 15.6, z: 1.2 } as const;

/** El pie del árbol. */
export const TREE = { x: 21, z: -15 };

/** Monitor principal (centro de la pantalla) y pantalla vertical (centro y giro hacia el puesto). */
export const MONITOR = { x: -3.0, y: 12.8, z: -3.5 } as const;
export const SIDE_SCREEN = { x: -11.3, y: 11.3, z: -2.1, yaw: 0.42 } as const;

/** Torre del PC: centro y medidas (apoyada sobre la mesa, en su extremo derecho). */
export const TOWER = { x: 8.55, y: DESK.top + 3.5, z: -1.6, w: 3.2, h: 7, d: 6 } as const;

/** Regalos de temporada: x, z, lado, color de la caja y de la cinta, altura de apoyo (tarima o suelo) y giro. */
export const GIFTS: readonly (readonly [number, number, number, number, number, number, number])[] = [
  [20.6, -3.6, 2.4, 0xc62828, 0xfaf9f5, 0.35, 0.2],
  [21.7, 0.7, 1.8, 0x2e7d4f, 0xf2c14e, 0.35, -0.3],
  [18.4, -6.4, 1.5, 0x2f6db5, 0xf5ecd9, 0.35, 0.5],
  [18.7, -10.6, 2.0, 0xd9742b, 0xfaf9f5, 0, -0.2],
  [24.6, -10.3, 1.6, 0x7a4fb5, 0xf2c14e, 0, 0.4],
];
