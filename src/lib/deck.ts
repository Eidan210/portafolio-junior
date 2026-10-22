/**
 * Baraja para "Sorpréndeme": reparte los datos curiosos en orden aleatorio y
 * no repite ninguno hasta mostrarlos todos. Al empezar otra vuelta evita que
 * el primero sea el último que se vio, así "Otra" siempre cambia el dato.
 *
 * Sin imports de Vite ni alias `@/`: `node --test` carga el módulo tal cual.
 */

export type Deck<T> = { next(): T | undefined };

/** `random` es sustituible en los tests; devuelve un número en [0, 1), como `Math.random`. */
export function createDeck<T>(items: readonly T[], random: () => number = Math.random): Deck<T> {
  let pile: T[] = [];
  let last: T | undefined;

  const shuffle = () => {
    pile = [...items];
    // Fisher-Yates: cada orden posible es igual de probable.
    for (let i = pile.length - 1; i > 0; i--) swap(pile, i, Math.floor(random() * (i + 1)));
    // Se reparte desde el final: si el primero de la vuelta repite el último visto, pasa al fondo.
    const top = pile.length - 1;
    if (top > 0 && pile[top] === last) swap(pile, 0, top);
  };

  return {
    next() {
      if (items.length === 0) return undefined;
      if (pile.length === 0) shuffle();
      last = pile.pop();
      return last;
    },
  };
}

function swap<T>(list: T[], i: number, j: number) {
  const a = list[i];
  const b = list[j];
  if (a === undefined || b === undefined) return;
  list[i] = b;
  list[j] = a;
}
