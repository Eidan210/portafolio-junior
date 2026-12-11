/**
 * Piezas navideñas y londinenses que acompañan la ruta de Clawd en escritorio ancho (`XmasRouteForest`): cabina roja,
 * autobús de dos pisos, taxi negro, guardia real, buzón, farola con corona, regalos, muñeco de nieve y bastón de
 * caramelo. Pixel-art sobre cuadrículas de letras (`.` es transparente; cada letra sale de `ROUTE_PALETTE`), sin azar:
 * la misma ruta en cada carga. Todas se apoyan en su última fila, que es nieve o el suelo de la pieza.
 */
import { LON_PALETTE } from "./xmas-london.ts";

/** La paleta de la calle de Londres de Contacto, más los verdes del acebo y la corona. */
export const ROUTE_PALETTE: Record<string, string> = {
  ...LON_PALETTE,
  F: "#4f8a3c",
  f: "#7fb069",
};

export type RouteProp = "phone" | "bus" | "cab" | "guard" | "postbox" | "lamp" | "gifts" | "snowman" | "cane";

export const ROUTE_PROPS: Record<RouteProp, readonly string[]> = {
  // Cabina telefónica con su corona, el rótulo y las ventanas de cuarterones.
  phone: [
    "...G...",
    "..RRR..",
    ".RRRRr.",
    ".RWWWr.",
    ".RRRRr.",
    ".RCRCr.",
    ".RCRCr.",
    ".RRRRr.",
    ".RCRCr.",
    ".RCRCr.",
    ".RRRRr.",
    ".RRRRr.",
    "WWWWWWW",
  ],
  // Autobús de dos pisos mirando a la derecha: nieve en el techo, ventanas encendidas y el faro.
  bus: [
    ".WWWWWWWWWWWWWWW..",
    "RRRRRRRRRRRRRRRRr.",
    "RCACACACACACACCCr.",
    "RRRRRRRRRRRRRRRRr.",
    "RRRRRRRRRRRRRRRRRr",
    "RCACACACACARCCCCRr",
    "RRRRRRRRRRRRRRRRRA",
    "rrrrrrrrrrrrrrrrrr",
    "..KK........KK....",
    "WWWWWWWWWWWWWWWWWW",
  ],
  // Taxi negro con el letrero encendido.
  cab: [
    "....WWYWW....",
    "...KKKKKKK...",
    "..KCCKKCCKK..",
    ".KKKKKKKKKKKA",
    "KKKKKKKKKKKKK",
    ".KlK.....KlK.",
    "WWWWWWWWWWWWW",
  ],
  // Guardia real: gorro de piel, casaca roja con botones dorados y cinturón blanco.
  guard: [
    ".KKK.",
    "KKKKK",
    "KKKKK",
    ".KhK.",
    ".RRR.",
    "RRGRR",
    "RRRRR",
    "hRGRh",
    ".WWW.",
    ".K.K.",
    ".K.K.",
    "KK.KK",
    "WWWWW",
  ],
  // Buzón cilíndrico con nieve encima, la ranura y el emblema.
  postbox: [
    ".WWW.",
    "WWWWW",
    "RRRRr",
    "RKKKr",
    "RRRRr",
    "RRGRr",
    "RRRRr",
    "RRRRr",
    "rrrrr",
    "WWWWW",
  ],
  // Farola victoriana encendida, con una corona de acebo y lazo rojo.
  lamp: [
    "..K..",
    ".KAK.",
    ".AAA.",
    ".KKK.",
    "..K..",
    ".FfF.",
    "FFKFF",
    ".FRF.",
    "..K..",
    "..K..",
    "..K..",
    "..K..",
    ".KKK.",
    "WWWWW",
  ],
  // Dos regalos: uno rojo con cinta dorada y otro azul con cinta blanca.
  gifts: [
    "..G......",
    ".GGG.....",
    "RRGRR..W.",
    "RRGRRuuWu",
    "GGGGGuuWu",
    "RRGRRWWWW",
    "rrGrruuWb",
    "WWWWWWWWW",
  ],
  // Muñeco de nieve pequeño con sombrero, zanahoria y bufanda.
  snowman: [
    "..KKK..",
    "..KKK..",
    ".KKKKK.",
    "..WWW..",
    ".WKWKS.",
    ".WWOWS.",
    ".RRRRR.",
    ".WWWWS.",
    "WWWKWWS",
    "WWWWWWS",
    ".SSSSS.",
  ],
  // Bastón de caramelo clavado en la nieve.
  cane: [
    ".RW.",
    "R..R",
    "W..W",
    "...R",
    "...W",
    "...R",
    "...W",
    "...R",
    "...W",
    "..WW",
  ],
};

/** Orden de las piezas en los cruces entre secciones (los pinos van entre medias, ver `XmasRouteForest`). */
export const CROSSING_CYCLE: readonly (RouteProp | "pine")[] = [
  "pine", "lamp", "phone", "pine", "gifts", "guard", "pine", "bus", "pine", "lamp", "postbox", "pine", "snowman", "cab", "pine", "cane",
];

/** Orden de las piezas que esperan junto a la ruta, en los tramos de cada sección. */
export const LANE_CYCLE: readonly RouteProp[] = ["lamp", "gifts", "guard", "postbox", "snowman", "phone", "cane", "lamp"];

/** Colores de la cadena de luces que acompaña la ruta, en orden. */
export const ROUTE_LIGHTS = ["#e5504f", "#7fb069", "#ffd27a", "#6f9fe0"] as const;
