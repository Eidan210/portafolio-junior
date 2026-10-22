package live;

import org.teavm.interop.Async;
import org.teavm.interop.AsyncCallback;
import org.teavm.jso.JSBody;
import org.teavm.jso.JSFunctor;
import org.teavm.jso.JSObject;

/** Puente con la terminal del navegador: escribir, esperar una línea y avisar el final. */
final class Consola {
    private Consola() {
    }

    @JSFunctor
    interface Linea extends JSObject {
        void recibir(String linea);
    }

    @JSBody(params = "texto", script = "globalThis.__terminal.write(texto);")
    static native void escribir(String texto);

    @JSBody(params = "callback", script = "globalThis.__terminal.readLine().then(function (l) { callback(l); });")
    private static native void pedirLinea(Linea callback);

    /** Bloquea el programa Java (una corrutina de TeaVM) hasta que el visitante envía una línea. */
    @Async
    static native String leerLinea();

    private static void leerLinea(AsyncCallback<String> callback) {
        pedirLinea(linea -> callback.complete(linea));
    }

    @JSBody(script = "globalThis.__terminal.exit();")
    static native void terminar();
}
