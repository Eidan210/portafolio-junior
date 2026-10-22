package live;

/** Formato de printf que TeaVM no implementa. */
public final class Formato {
    private Formato() {
    }

    /**
     * %n es el separador de línea de la plataforma; en el navegador, "\n". "%%" se respeta para que un
     * "%%n" siga siendo el texto "%n", como en el JDK.
     */
    public static String conSaltosDeLinea(String formato) {
        if (formato == null || formato.indexOf('%') < 0) {
            return formato;
        }
        StringBuilder sb = new StringBuilder(formato.length());
        for (int i = 0; i < formato.length(); i++) {
            char c = formato.charAt(i);
            if (c == '%' && i + 1 < formato.length()) {
                char siguiente = formato.charAt(i + 1);
                if (siguiente == 'n') {
                    sb.append('\n');
                    i++;
                    continue;
                }
                if (siguiente == '%') {
                    sb.append("%%");
                    i++;
                    continue;
                }
            }
            sb.append(c);
        }
        return sb.toString();
    }
}
