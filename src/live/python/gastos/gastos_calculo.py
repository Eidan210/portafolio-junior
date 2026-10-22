from tabulate import tabulate
from gastos_data import Gastos

def total_gastos():
    while True:
        print("""
=============================================
          Calcular Total de Gastos
=============================================
Seleccione el periodo de cálculo:

1. Calcular total diario
2. Calcular total semanal
3. Calcular total mensual
4. Regresar al menú principal
=============================================
""")
        opcion = int(input("Que Opcion Desea Usar: "))

        if opcion == 1:
            fecha_buscar = input("Ingrese la fecha que desea para mostrar los gastos de esa fecha: Formato YYYY-MM-DD: ")
            suma_diaria = 0

            for gastos_diarios in Gastos:
                if str(gastos_diarios[5]) == fecha_buscar:
                    suma_diaria += gastos_diarios[2]

            if suma_diaria > 0:
                datos_tabla = [[fecha_buscar, suma_diaria]]
                tabla = tabulate(datos_tabla, headers=["Fecha", "Total Gastos Diarios (COP)"], tablefmt="fancy_grid", numalign="center", stralign="center")
                print("\n" + tabla)
                volver = input("\nDesea volver al menu principal? S/N: ").capitalize()
                if volver == "S":
                    return
                elif volver == "N":
                    continue
                else:
                    raise ValueError("Opción no elegida o invalida")
            else:
                print(f"\nNo se encontro ningun gasto en la fecha indicada: {fecha_buscar}")

            volver = input("\nDesea volver al menu? S/N: ").capitalize()
            if volver == "S":
                return
            elif volver == "N":
                continue
            else:
                raise ValueError("Opción no elegida o invalida")

        elif opcion == 2:
            fecha_inicio = input("Ingrese la fecha de inicio: Formato YYYY-MM-DD: ")
            fecha_fin = input("Ingrese la fecha de fin: Formato YYYY-MM-DD: ")
            suma_semanal = 0

            for gastos_semanales in Gastos:
                if str(gastos_semanales[5]) >= fecha_inicio and str(gastos_semanales[5]) <= fecha_fin:
                    suma_semanal += gastos_semanales[2]

            if suma_semanal > 0:
                datos_tabla = [[fecha_inicio, fecha_fin, suma_semanal]]
                tabla = tabulate(datos_tabla, headers=["Fecha Inicio", "Fecha Fin", "Total Gastos Semanales (COP)"], tablefmt="fancy_grid", numalign="center", stralign="center")
                print("\n" + tabla)
                volver = input("\nDesea volver al menu principal? S/N: ").capitalize()
                if volver == "S":
                    return
                elif volver == "N":
                    continue
                else:
                    raise ValueError("Opción no elegida o invalida")
            else:
                print(f"\nNo se encontro ningun gasto en el rango de fechas indicado: {fecha_inicio} - {fecha_fin}")

            volver = input("\nDesea volver al menu? S/N: ").capitalize()
            if volver == "S":
                return
            elif volver == "N":
                continue
            else:
                raise ValueError("Opción no elegida o invalida")

        elif opcion == 3:
            fecha_inicio = input("Ingrese la fecha de inicio: Formato YYYY-MM-DD: ")
            fecha_fin = input("Ingrese la fecha de fin: Formato YYYY-MM-DD: ")
            suma_mensual = 0

            for gastos_mensuales in Gastos:
                if str(gastos_mensuales[5]) >= fecha_inicio and str(gastos_mensuales[5]) <= fecha_fin:
                    suma_mensual += gastos_mensuales[2]

            if suma_mensual > 0:
                datos_tabla = [[fecha_inicio, fecha_fin, suma_mensual]]
                tabla = tabulate(datos_tabla, headers=["Fecha Inicio", "Fecha Fin", "Total Gastos Mensuales (COP)"], tablefmt="fancy_grid", numalign="center", stralign="center")
                print("\n" + tabla)
                volver = input("\nDesea volver al menu principal? S/N: ").capitalize()
                if volver == "S":
                    return
                elif volver == "N":
                    continue
                else:
                    raise ValueError("Opción no elegida o invalida")
            else:
                print(f"\nNo se encontro ningun gasto en el rango de fechas indicado: {fecha_inicio} - {fecha_fin}")

            volver = input("\nDesea volver al menu principal? S/N: ").capitalize()
            if volver == "S":
                return
            elif volver == "N":
                continue
            else:
                raise ValueError("Opción no elegida o invalida")

        elif opcion == 4:
            print("saliendo al menu principal...")
            return
