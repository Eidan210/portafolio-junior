#!/usr/bin/env bash
# Copia en public/demos/<proyecto>/app/ las apps web estáticas de los repos, tal cual, para que corran
# dentro del portafolio. Cada repo se fija a un commit: la demo es exactamente ese código. La página de
# entrada de cada demo (public/demos/<proyecto>/index.html) es del portafolio y no se toca aquí.
# Requiere git. Uso: tools/demos/sync.sh
set -euo pipefail

RAIZ="$(cd "$(dirname "$0")/../.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# proyecto, repo, commit, carpeta de la app dentro del repo
EXAMENES=(examenes examen 712cc63f1a476e5895e8072b7a2e71afb2cf110b "ProyectoJavaScript/Proyecto JavaScript")
VIDEOJUEGOS=(videojuegos Control-De-Apis-JS b495f83ab5cc66b8735fafce0e3d18ef36e9dcf8 "Consumo de apis")

copiar() {
  local proyecto="$1" repo="$2" commit="$3" carpeta="$4"
  local origen="$TMP/$repo" destino="$RAIZ/public/demos/$proyecto/app"
  git init -q "$origen"
  git -C "$origen" fetch -q --depth 1 "https://github.com/Eidan210/$repo" "$commit"
  git -C "$origen" checkout -q FETCH_HEAD
  rm -rf "$destino"
  mkdir -p "$destino"
  cp -r "$origen/$carpeta/." "$destino/"
  echo "demo: $proyecto ($(find "$destino" -type f | wc -l) archivos) desde $repo@${commit:0:7}"
}

for d in EXAMENES VIDEOJUEGOS; do
  declare -n demo="$d"
  copiar "${demo[@]}"
done
