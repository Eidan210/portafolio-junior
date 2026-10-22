#!/usr/bin/env bash
# Regenera lo que ejecuta la terminal en vivo de los proyectos:
#   src/live/java/*.js      programas Java de los repos compilados a JavaScript con TeaVM
#   src/live/python/*/      código Python de los repos, tal cual, para Pyodide
#   src/live/python/*.whl   tabulate, la única dependencia de esos programas
# Cada repo se fija a un commit: lo que corre en el navegador es exactamente ese código.
# Requiere git, Java 21, Maven y curl. Uso: tools/live/build.sh
set -euo pipefail

RAIZ="$(cd "$(dirname "$0")/../.." && pwd)"
HERRAMIENTA="$RAIZ/tools/live"
SALIDA_JAVA="$RAIZ/src/live/java"
SALIDA_PYTHON="$RAIZ/src/live/python"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# repo, commit
CAJERO=(Cajero bea6536aded1de64982a13bbd08978ed7b8da83d)
CAFETERIA=(cafeteria-patrones eb1d8478657ed94a507cb3672a1f03961e443af0)
CAMPUSTECH=(CampusTech-V2.0-Eidan d51a2e514d0fa43576c75f4f9383f84cdba7cb50)
GASTOS=(Moneda 5285df23e7a44ee01ae281eb0b56c60cd094303c)
TABULATE_URL="https://files.pythonhosted.org/packages/99/55/db07de81b5c630da5cbf5c7df646580ca26dfaefa593667fc6f2fe016d2e/tabulate-0.10.0-py3-none-any.whl"
TABULATE_SHA256="f0b0622e567335c8fabaaa659f1b33bcb6ddfe2e496071b743aa113f8774f2d3"

clonar() {
  local repo="$1" commit="$2" destino="$TMP/repos/$1"
  git init -q "$destino"
  git -C "$destino" fetch -q --depth 1 "https://github.com/Eidan210/$repo" "$commit"
  git -C "$destino" checkout -q FETCH_HEAD
}

compilar_java() {
  local programa="$1" repo="$2"
  local proyecto="$TMP/java-$programa"
  mkdir -p "$proyecto/src/main/java"
  cp "$HERRAMIENTA/java/pom.xml" "$proyecto/"
  cp -r "$TMP/repos/$repo/src/main/java/." "$proyecto/src/main/java/"
  cp -r "$HERRAMIENTA/java/comun/." "$proyecto/src/main/java/"
  cp -r "$HERRAMIENTA/java/lanzadores/$programa/." "$proyecto/src/main/java/"
  (cd "$proyecto" && mvn -q -B package -Dlive.programa="$programa")
  cp "$proyecto/target/javascript/$programa.js" "$SALIDA_JAVA/$programa.js"
  echo "java: $programa.js ($(wc -c < "$SALIDA_JAVA/$programa.js") bytes) desde $repo@${3:0:7}"
}

copiar_python() {
  local destino="$SALIDA_PYTHON/$1" repo="$2"
  rm -rf "$destino"
  mkdir -p "$destino"
  # El código y los datos con que arranca el programa; nada más del repo.
  find "$TMP/repos/$repo" -maxdepth 1 -type f \( -name '*.py' -o -name '*.json' \) -exec cp {} "$destino/" \;
  echo "python: $1 ($(ls "$destino" | wc -l) archivos) desde $repo@${3:0:7}"
}

mkdir -p "$SALIDA_JAVA" "$SALIDA_PYTHON"
for r in CAJERO CAFETERIA CAMPUSTECH GASTOS; do
  declare -n par="$r"
  clonar "${par[0]}" "${par[1]}"
done

compilar_java cajero "${CAJERO[0]}" "${CAJERO[1]}"
compilar_java cafeteria "${CAFETERIA[0]}" "${CAFETERIA[1]}"
copiar_python campustech "${CAMPUSTECH[0]}" "${CAMPUSTECH[1]}"
copiar_python gastos "${GASTOS[0]}" "${GASTOS[1]}"

curl -sSfL -o "$TMP/tabulate.whl" "$TABULATE_URL"
echo "$TABULATE_SHA256  $TMP/tabulate.whl" | sha256sum -c --quiet
cp "$TMP/tabulate.whl" "$SALIDA_PYTHON/tabulate-0.10.0-py3-none-any.whl"
echo "python: tabulate 0.10.0 (sha256 verificado)"
