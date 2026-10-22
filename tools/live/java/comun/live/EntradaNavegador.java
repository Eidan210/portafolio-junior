package live;

import java.io.InputStream;

/**
 * La consola del navegador como InputStream. TeaVM conecta System.in a un flujo vacío, así que TScanner usa
 * este en su lugar cuando el programa le pasa System.in.
 */
public final class EntradaNavegador extends InputStream {
    public static final EntradaNavegador INSTANCIA = new EntradaNavegador();

    private EntradaNavegador() {
    }

    @Override
    public int read() {
        return Teclado.leer();
    }

    @Override
    public int read(byte[] b, int off, int len) {
        return Teclado.leer(b, off, len);
    }

    @Override
    public int available() {
        return Teclado.disponibles();
    }
}
