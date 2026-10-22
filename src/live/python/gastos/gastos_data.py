import json
import os

ARCHIVO_GASTOS = "gastos.json"
Gastos = []

def cargar_gastos():
    """Carga los gastos desde el archivo JSON al iniciar el programa."""
    global Gastos
    try:
        if os.path.exists(ARCHIVO_GASTOS):
            with open(ARCHIVO_GASTOS, "r") as archivo:
                try:
                    datos = json.load(archivo)
                    Gastos.clear()
                    Gastos.extend([
                        (g["Moneda"],g["monto original"],g["monto Transformado a COP"], g["categoria"], g["descripcion"], g["fecha"])
                        for g in datos
                    ])
                    print(f"Se cargaron {len(Gastos)} gasto(s) desde '{ARCHIVO_GASTOS}'.")
                except json.JSONDecodeError:
                    print(f"El archivo '{ARCHIVO_GASTOS}' estaba corrupto. Se iniciará con lista vacía.")
                    Gastos.clear()
        else:
            Gastos.clear()
    except Exception as ex:
        print(f"Error inesperado al cargar los gastos: {ex}")
        Gastos.clear()


def guardar_gastos():
    """Guarda la lista global Gastos en el archivo JSON."""
    try:
        datos = [
            {
                "Moneda": g[0],
                "monto original": g[1],
                "monto Transformado a COP": g[2],
                "categoria": g[3],
                "descripcion": g[4],
                "fecha": str(g[5])
            }
            for g in Gastos
        ]
        with open(ARCHIVO_GASTOS, "w") as archivo:
            json.dump(datos, archivo, indent=4)
    except Exception as ex:
        print(f"Error inesperado al guardar los gastos: {ex}")
