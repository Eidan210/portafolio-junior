from gastos_calculo import total_gastos
from gastos_registro import registrar_Nuevo_Gasto 
from gastos_reporte import reporte
from gastos_listado import Listar_gastos
from gastos_data import cargar_gastos

def menu_principal():
    cargar_gastos()
    while True:
        print("""
=============================================
        Simulador de Gasto Diario
=============================================
Seleccione una opción:

1. Registrar nuevo gasto
2. Listar gastos
3. Calcular total de gastos
4. Generar reporte de gastos
5. Salir
=============================================""")
        try:
            opcion = int(input("Cual Opcion desea usar hoy: "))
            if opcion == 1:
                registrar_Nuevo_Gasto()
            elif opcion == 2:
                Listar_gastos()
            elif opcion == 3:
                total_gastos()
            elif opcion == 4:
                reporte()
            elif opcion == 5:
                print("saliendo...")
                break
            else: 
                print("Opcion invalida, intentelo denuevo")
        except ValueError:
            print("Eliga una opcion Valida")

if __name__ == "__main__":
    menu_principal()

