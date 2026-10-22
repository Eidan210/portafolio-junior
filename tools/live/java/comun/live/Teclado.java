package live;

import java.nio.charset.StandardCharsets;

/** Lo que escribe el visitante, línea a línea, como bytes de System.in. */
public final class Teclado {
    private static byte[] buffer = new byte[0];
    private static int pos;

    private Teclado() {
    }

    /** Cada ejecución empieza sin restos de la anterior. */
    static void reiniciar() {
        buffer = new byte[0];
        pos = 0;
    }

    private static boolean llenar() {
        if (pos < buffer.length) {
            return true;
        }
        // Lo que el programa imprimió sin salto de línea (un "Ingrese el monto: ") se ve antes de esperar.
        System.out.flush();
        String linea = Consola.leerLinea();
        if (linea == null) {
            return false;
        }
        buffer = (linea + "\n").getBytes(StandardCharsets.UTF_8);
        pos = 0;
        return true;
    }

    public static int leer() {
        return llenar() ? buffer[pos++] & 0xFF : -1;
    }

    public static int leer(byte[] b, int off, int len) {
        if (len == 0) {
            return 0;
        }
        if (!llenar()) {
            return -1;
        }
        int n = Math.min(len, buffer.length - pos);
        System.arraycopy(buffer, pos, b, off, n);
        pos += n;
        return n;
    }

    public static int disponibles() {
        return buffer.length - pos;
    }
}
