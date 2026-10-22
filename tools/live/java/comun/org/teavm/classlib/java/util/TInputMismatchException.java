package org.teavm.classlib.java.util;

/** java.util.InputMismatchException, que TeaVM no incluye: la lanza TScanner cuando el token no es del tipo pedido. */
public class TInputMismatchException extends TNoSuchElementException {
    public TInputMismatchException() {
        super();
    }

    public TInputMismatchException(String message) {
        super(message);
    }
}
