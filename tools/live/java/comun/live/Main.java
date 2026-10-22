package live;

import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

/**
 * Punto de entrada que compila TeaVM: conecta la consola del navegador, fija la configuración regional de
 * Colombia (la del equipo donde se escribieron los programas: coma decimal) y arranca el programa del repo
 * sin cambios.
 */
public final class Main {
    private Main() {
    }

    public static void main(String[] args) {
        Locale.setDefault(new Locale("es", "CO"));
        Teclado.reiniciar();
        PrintStream salida = new PrintStream(new SalidaNavegador(), true, StandardCharsets.UTF_8);
        System.setOut(salida);
        System.setErr(salida);
        try {
            Lanzador.ejecutar(args);
        } catch (Throwable t) {
            // Como la JVM: la excepción que nadie atrapa se imprime y el programa termina.
            salida.println("Exception in thread \"main\" " + t);
        } finally {
            salida.flush();
            Consola.terminar();
        }
    }
}
