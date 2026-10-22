from tabulate import tabulate
from gastos_data import Gastos

def Listar_gastos():
    while True:
        print("""
=============================================
                Listar Gastos
=============================================
Seleccione una opción para filtrar los gastos:

1. Ver todos los gastos
2. Filtrar por categoría
3. Filtrar por rango de fechas
4. Regresar al menú principal
=============================================
""")
        try:
            opcion = int(input("Ingrese la opción que desea usar: "))
            print("\n")
            if opcion == 1:
                if not Gastos:
                    print("\nNo hay gastos registrados.")
                else:
                    tabla = tabulate(Gastos, headers=["Moneda", "monto original", "Monto Transformado a COP", "Categoría", "Descripción", "Fecha"], tablefmt="fancy_grid", numalign="center", stralign="center")
                    print(tabla)

            elif opcion == 2:
                categoria_buscada = input("Ingrese la categoria que intenta buscar: Comida, Entretenimiento, Transporte, otros: ").capitalize()
                print("\n")
                gastos_filtrados = []

                for gasto in Gastos:
                    if gasto[3] == categoria_buscada:
                        gastos_filtrados.append(gasto)

                    if gastos_filtrados:
                        tabla = tabulate(gastos_filtrados, headers=["Moneda", "monto original", "Monto Transformado a COP", "Categoría", "Descripción", "Fecha"], tablefmt="fancy_grid", numalign="center", stralign="center")
                        print(tabla)
                        break
                    else:
                        print(f"No se encontró ningún gasto con la categoría '{categoria_buscada}'.")

            elif opcion == 3:
                rango_fecha = input("Ingrese la fecha que desea para mostrar los gastos de esa fecha y siguientes a ella: Formato YYYY-MM-DD: ")
                print("\n")

                gastos_filtrados = []

                for gasto in Gastos:
                    if str(gasto[5]) >= rango_fecha:
                        gastos_filtrados.append(gasto)

                if gastos_filtrados:
                    tabla = tabulate(gastos_filtrados, headers=["Moneda", "monto original", "Monto Transformado a COP", "Categoría", "Descripción", "Fecha"], tablefmt="fancy_grid", numalign="center", stralign="center")
                    print(tabla)
                else:
                    print(f"No se encontró ningún gasto desde la fecha '{rango_fecha}'.")

            elif opcion == 4:
                print("Saliendo del menu de listar gastos... ")
                break
        except ValueError:
            print("Opción inválida, intente de nuevo.")
            continue
