package live;

import java.io.ByteArrayOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** System.out del programa: junta bytes y los entrega a la terminal por líneas o al vaciarse. */
final class SalidaNavegador extends OutputStream {
    private final ByteArrayOutputStream pendiente = new ByteArrayOutputStream();

    @Override
    public void write(int b) {
        pendiente.write(b);
        if (b == '\n') {
            flush();
        }
    }

    @Override
    public void flush() {
        if (pendiente.size() > 0) {
            Consola.escribir(new String(pendiente.toByteArray(), StandardCharsets.UTF_8));
            pendiente.reset();
        }
    }
}
