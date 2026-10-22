import json
import os
from tabulate import tabulate
from gastos_data import Gastos

def reporte_diario():
    print("""
=============================================
            Reporte de Gastos Diario
=============================================""")
    decision = input("Desea ver el reporte en archivo json? S/N: ").capitalize()
    if decision == "S":
        fecha_buscar = input("Ingrese la fecha para generar el reporte diario (Formato YYYY-MM-DD): ")

        gastos_diarios_lista = []
        suma_diaria = 0
        for gasto in Gastos:
            if str(gasto[5]) == fecha_buscar:
                gastos_diarios_lista.append({
                "Moneda": gasto[0],
                "monto original": gasto[1],
                "monto Transformado a COP": gasto[2],
                "categoria": gasto[3],
                "descripcion": gasto[4],
                "fecha": str(gasto[5])
                })
                suma_diaria += gasto[2]

        if not gastos_diarios_lista:
            print(f"No se encontraron gastos para la fecha {fecha_buscar}.")
            return

        reporte_final = {
            "fecha_reporte": fecha_buscar,
            "gastos_detallados": gastos_diarios_lista,
            "total_gastado": suma_diaria
        }

        try:
            datos_existentes = []

            if os.path.exists("reporte_diario.json"):
                with open("reporte_diario.json", "r", encoding="utf-8") as archivo_json:
                    try:
                        datos_existentes = json.load(archivo_json)
                        if type(datos_existentes) == dict:
                            datos_existentes = [datos_existentes]
                    except json.JSONDecodeError:
                        print("El archivo JSON estaba corrupto y se recreará.")
                        datos_existentes = []

            datos_existentes.append(reporte_final)

            with open("reporte_diario.json", "w", encoding="utf-8") as archivo_json:
                json.dump(datos_existentes, archivo_json, indent=4, ensure_ascii=False)

            print("\nEl reporte diario fue guardado exitosamente en JSON")

        except Exception as Ex:
            print(f"Ocurrió un error inesperado al guardar el archivo JSON: {Ex}")

    elif decision == "N":
        fecha_buscar = input("Ingrese la fecha para generar el reporte diario (Formato YYYY-MM-DD): ")

        gastos_filtrados = []
        suma_total = 0

        for gasto in Gastos:
            if str(gasto[5]) == fecha_buscar:
                gastos_filtrados.append(gasto)
                suma_total += gasto[2]

        if not gastos_filtrados:
            print(f"No se encontraron gastos para la fecha {fecha_buscar}.")
            return reporte()

        print(f"\nSe mostraran los datos en la terminal a continuacion: \n")
        tabla = tabulate(gastos_filtrados, headers=["Moneda", "monto original", "Monto Transformado a COP", "Categoría", "Descripción", "Fecha"], tablefmt="fancy_grid", numalign="center", stralign="center")
        print(tabla)
        print(f"=============================================")
        print(f"       TOTAL GASTADO EL DÍA: ${suma_total}")
        print(f"=============================================\n")
    else:
        print("Opcion invalida, intentelo denuevo")
        return reporte_diario()


def reporte_semanal():
    print("""
=============================================
            Reporte de Gastos Semanal
=============================================""")
    decision = input("Desea ver el reporte en archivo json? S/N: ").capitalize()
    if decision == "S":
        fecha_inicio = input("Ingrese la fecha de inicio para generar el reporte semanal (Formato YYYY-MM-DD): ")
        fecha_fin = input("Ingrese la fecha de fin para generar el reporte semanal (Formato YYYY-MM-DD): ")

        gastos_semanales_lista = []
        suma_semanal = 0
        for gasto in Gastos:
            if str(gasto[5]) >= fecha_inicio and str(gasto[5]) <= fecha_fin:
                gastos_semanales_lista.append({
                "Moneda": gasto[0],
                "monto original": gasto[1],
                "monto Transformado a COP": gasto[2],
                "categoria": gasto[3],
                "descripcion": gasto[4],
                "fecha": str(gasto[5])
                })
                suma_diaria += gasto[2]

        if not gastos_semanales_lista:
            print(f"No se encontraron gastos para la fecha {fecha_inicio} y {fecha_fin}.")
            return

        reporte_final = {
            "fecha_reporte": fecha_inicio + " a " + fecha_fin,
            "gastos_detallados": gastos_semanales_lista,
            "total_gastado": suma_semanal
        }

        try:
            datos_existentes = []

            if os.path.exists("reporte_semanal.json"):
                with open("reporte_semanal.json", "r", encoding="utf-8") as archivo_json:
                    try:
                        datos_existentes = json.load(archivo_json)
                        if type(datos_existentes) == dict:
                            datos_existentes = [datos_existentes]
                    except json.JSONDecodeError:
                        print("El archivo JSON estaba corrupto y se recreará.")
                        datos_existentes = []

            datos_existentes.append(reporte_final)

            with open("reporte_semanal.json", "w", encoding="utf-8") as archivo_json:
                json.dump(datos_existentes, archivo_json, indent=4, ensure_ascii=False)

            print("\nEl reporte semanal fue guardado exitosamente en JSON")

        except Exception as Ex:
            print(f"Ocurrió un error inesperado al guardar el archivo JSON: {Ex}")

    elif decision == "N":
        fecha_inicio = input("Ingrese la fecha de inicio para generar el reporte semanal (Formato YYYY-MM-DD): ")
        fecha_fin = input("Ingrese la fecha de fin para generar el reporte semanal (Formato YYYY-MM-DD): ")

        gastos_filtrados = []
        suma_total = 0

        for gasto in Gastos:
            if str(gasto[5]) >= fecha_inicio and str(gasto[5]) <= fecha_fin:
                gastos_filtrados.append(gasto)
                suma_total += gasto[2]

        if not gastos_filtrados:
            print(f"No se encontraron gastos para la fecha {fecha_inicio} y {fecha_fin}.")
            return reporte_semanal()

        print(f"\nSe mostraran los datos en la terminal a continuacion: \n")
        tabla = tabulate(gastos_filtrados, headers=["Moneda", "monto original", "Monto Transformado a COP", "Categoría", "Descripción", "Fecha"], tablefmt="fancy_grid", numalign="center", stralign="center")
        print(tabla)
        print(f"=============================================")
        print(f"       TOTAL GASTADO LA SEMANA: ${suma_total}")
        print(f"=============================================\n")
    else:
        print("Opcion invalida, intentelo denuevo")
        return reporte_semanal()


def reporte_mensual():
    print("""
=============================================
            Reporte de Gastos Mensual
=============================================""")
    decision = input("Desea ver el reporte en archivo json? S/N: ").capitalize()
    if decision == "S":
        fecha_inicio = input("Ingrese la fecha de inicio (Formato YYYY-MM-DD): ")
        fecha_fin = input("Ingrese la fecha de fin (Formato YYYY-MM-DD): ")

        gastos_mensuales_lista = []
        suma_mensual = 0
        for gasto in Gastos:
            if str(gasto[5]) >= fecha_inicio and str(gasto[5]) <= fecha_fin:
                gastos_mensuales_lista.append({
                "Moneda": gasto[0],
                "monto original": gasto[1],
                "monto Transformado a COP": gasto[2],
                "categoria": gasto[3],
                "descripcion": gasto[4],
                "fecha": str(gasto[5])
                })
                suma_diaria += gasto[2]

        if not gastos_mensuales_lista:
            print(f"No se encontraron gastos entre {fecha_inicio} y {fecha_fin}.")
            return

        reporte_final = {
            "rango_reporte": f"{fecha_inicio} a {fecha_fin}",
            "gastos_detallados": gastos_mensuales_lista,
            "total_gastado": suma_mensual
        }

        try:
            datos_existentes = []
            if os.path.exists("reporte_mensual.json"):
                with open("reporte_mensual.json", "r", encoding="utf-8") as archivo_json:
                    try:
                        datos_existentes = json.load(archivo_json)
                        if type(datos_existentes) == dict:
                            datos_existentes = [datos_existentes]
                    except json.JSONDecodeError:
                        datos_existentes = []

            datos_existentes.append(reporte_final)

            with open("reporte_mensual.json", "w", encoding="utf-8") as archivo_json:
                json.dump(datos_existentes, archivo_json, indent=4, ensure_ascii=False)

            print("\nEl reporte mensual fue guardado exitosamente en JSON")

        except Exception as Ex:
            print(f"Ocurrió un error inesperado al guardar el archivo JSON: {Ex}")

    elif decision == "N":
        fecha_inicio = input("Ingrese la fecha de inicio (Formato YYYY-MM-DD): ")
        fecha_fin = input("Ingrese la fecha de fin (Formato YYYY-MM-DD): ")

        gastos_filtrados = []
        suma_total = 0

        for gasto in Gastos:
            if str(gasto[5]) >= fecha_inicio and str(gasto[5]) <= fecha_fin:
                gastos_filtrados.append(gasto)
                suma_total += gasto[2]

        if not gastos_filtrados:
            print(f"No se encontraron gastos en ese rango.")
            return reporte_mensual()

        print(f"\nSe mostraran los datos en la terminal a continuacion: \n")
        tabla = tabulate(gastos_filtrados, headers=["Moneda", "monto original", "Monto Transformado a COP", "Categoría", "Descripción", "Fecha"], tablefmt="fancy_grid", numalign="center", stralign="center")
        print(tabla)
        print(f"=============================================")
        print(f"       TOTAL GASTADO EN EL MES: ${suma_total}")
        print(f"=============================================\n")
    else:
        print("Opción inválida")
        return reporte_mensual()


def reporte():
    print("""
=============================================
           Generar Reporte de Gastos
=============================================
Seleccione el tipo de reporte:

1. Reporte diario
2. Reporte semanal
3. Reporte mensual
4. Regresar al menú principal
=============================================""")
    opcion = int(input("Que opcion desea usar: "))
    if opcion == 1:
        reporte_diario()
    elif opcion == 2:
        reporte_semanal()
    elif opcion == 3:
        reporte_mensual()
    elif opcion == 4:
        return
    else:
        raise ValueError("Opcion no elegida o invalida")
