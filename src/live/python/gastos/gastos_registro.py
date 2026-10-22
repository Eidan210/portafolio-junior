from datetime import date
from gastos_data import Gastos, guardar_gastos

def registrar_Nuevo_Gasto():
    print("""
=============================================
            Registrar Nuevo Gasto
=============================================
Ingrese la información del gasto:
""")
    while True:
        try:
            gasto = int(input("Monto del Gasto: "))
            monto_original = gasto
            
            Moneda = input("Que Moneda esta usando (ej. COP, USD, EUR): ").strip().upper()
            Moneda_base = "COP"
            
            if Moneda == "COP":
                tasa_COP = 1
                gasto = tasa_COP * gasto
                
            elif Moneda == "USD":
                tasa_USD = 3800
                gasto = tasa_USD * gasto
                
            elif Moneda == "EUR":
                tasa_EUR = 4000
                gasto = tasa_EUR * gasto
            
            elif not Moneda:
                Moneda_base
                
            else:
                print("No se Selecciono una moneda disponible hasta ahora, vuelvalo a intentar.")
                return
                
            if gasto <= 0:
                print("Gasto invalido, intente denuevo")
                continue
            categoria = input("Categoria (ej. transporte, entretenimiento, comida, etc): ").capitalize()
            descripcion = input("Descripción (opcional): ")
            hoy_fecha = date.today()
            print(f"Fecha: {hoy_fecha}")  # Formato YYYY-MM-DD

            if not descripcion:
                descripcion = "N/A"
            else:
                pass
            if not gasto or not categoria:
                raise ValueError("El gasto y categoria son obligatorios, Intente otra vez.")
            else:
                guardar_o_no = input("Ingrese 'S' para guardar o 'N' para cancelar. ").capitalize()

                if guardar_o_no == "S":
                    lista_Gastos = (Moneda, monto_original, gasto, categoria, descripcion, hoy_fecha)
                    Gastos.append(lista_Gastos)
                    guardar_gastos()
                    print("\n¡El Registro de gastos se realizo con exito!")
                    print("=============================================")
                    volver = input("\n¿Desea volver al menu? S/N: ").capitalize()
                    if volver == "S":
                        return
                    elif volver == "N":
                        continue
                    else:
                        raise ValueError("Opción no elegida o invalida")

                elif guardar_o_no == "N":
                    print("¡La información no se guardo!")
                    print("=============================================")
                    intento = (input("\n¿Desea Intentarlo Denuevo? S/N: ")).capitalize()
                    if intento == "S":
                        continue
                    elif intento == "N":
                        print("=============================================")
                        volver = input("\n¿Desea volver al menu? S/N: ").capitalize()
                        if volver == "S":
                            return
                        elif volver == "N":
                            continue
                        else:
                            raise ValueError("Opción no elegida o invalida")

                else:
                    print("No se escribio nada, eliga la opcion S/N")
                    continue
        except ValueError as ve:
            print(f"Error de Registro: {ve}")
