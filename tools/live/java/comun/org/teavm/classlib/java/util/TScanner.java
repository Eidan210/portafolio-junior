package org.teavm.classlib.java.util;

import java.io.Closeable;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.text.DecimalFormatSymbols;
import java.util.InputMismatchException;
import java.util.Locale;
import java.util.NoSuchElementException;
import java.util.regex.Pattern;

/**
 * java.util.Scanner para TeaVM, que no lo incluye. Cubre lo que usan los programas del portafolio con la
 * semántica del JDK: tokens separados por espacios en blanco, números según la configuración regional por
 * defecto (en es-CO, coma decimal y punto de miles) y, si el token no es del tipo pedido,
 * InputMismatchException sin consumirlo, para que el programa pueda descartarlo con next().
 */
public class TScanner implements Closeable {
    private final Reader reader;
    private final StringBuilder buffer = new StringBuilder();
    private final char groupSeparator;
    private final char decimalSeparator;
    private final Pattern integerPattern;
    private final Pattern decimalPattern;
    private int position;
    private boolean eof;
    private int tokenStart;
    private int tokenEnd;

    public TScanner(InputStream source) {
        // En TeaVM, System.in es un flujo vacío: el teclado es la terminal del navegador.
        InputStream input = source == System.in ? live.EntradaNavegador.INSTANCIA : source;
        reader = new InputStreamReader(input, StandardCharsets.UTF_8);
        DecimalFormatSymbols symbols = DecimalFormatSymbols.getInstance(Locale.getDefault());
        groupSeparator = symbols.getGroupingSeparator();
        decimalSeparator = symbols.getDecimalSeparator();
        // Los mismos numerales que acepta el JDK: dígitos seguidos o agrupados de tres en tres.
        String group = Pattern.quote(String.valueOf(groupSeparator));
        String decimal = Pattern.quote(String.valueOf(decimalSeparator));
        String numeral = "(?:\\d+|[1-9]\\d?\\d?(?:" + group + "\\d\\d\\d)+)";
        integerPattern = Pattern.compile("[-+]?" + numeral);
        decimalPattern = Pattern.compile("[-+]?(?:" + numeral + "(?:" + decimal + "\\d*)?|" + decimal + "\\d+)(?:[eE][-+]?\\d+)?");
    }

    private boolean fill() {
        if (eof) {
            return false;
        }
        int c;
        try {
            c = reader.read();
        } catch (IOException e) {
            c = -1;
        }
        if (c < 0) {
            eof = true;
            return false;
        }
        buffer.append((char) c);
        return true;
    }

    /** Busca el siguiente token sin consumirlo; espera más entrada si hace falta. */
    private String peekToken() {
        int i = position;
        while (true) {
            while (i < buffer.length() && Character.isWhitespace(buffer.charAt(i))) {
                i++;
            }
            if (i < buffer.length()) {
                break;
            }
            if (!fill()) {
                return null;
            }
        }
        int start = i;
        while (true) {
            while (i < buffer.length() && !Character.isWhitespace(buffer.charAt(i))) {
                i++;
            }
            if (i < buffer.length() || !fill()) {
                break;
            }
        }
        tokenStart = start;
        tokenEnd = i;
        return buffer.substring(start, i);
    }

    private void consumeToken() {
        position = tokenEnd;
        if (position > 4096) {
            buffer.delete(0, position);
            position = 0;
        }
    }

    private String strip(String token) {
        StringBuilder sb = new StringBuilder(token.length());
        for (int i = 0; i < token.length(); i++) {
            char c = token.charAt(i);
            if (c == groupSeparator) {
                continue;
            }
            sb.append(c == decimalSeparator ? '.' : c);
        }
        return sb.toString();
    }

    private Integer toInt(String token) {
        if (token == null || !integerPattern.matcher(token).matches()) {
            return null;
        }
        try {
            return Integer.parseInt(strip(token));
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private Double toDouble(String token) {
        if (token == null || !decimalPattern.matcher(token).matches()) {
            return null;
        }
        try {
            return Double.parseDouble(strip(token));
        } catch (NumberFormatException e) {
            return null;
        }
    }

    public boolean hasNext() {
        return peekToken() != null;
    }

    public String next() {
        String token = peekToken();
        if (token == null) {
            throw new NoSuchElementException();
        }
        consumeToken();
        return token;
    }

    public boolean hasNextInt() {
        return toInt(peekToken()) != null;
    }

    public int nextInt() {
        String token = peekToken();
        if (token == null) {
            throw new NoSuchElementException();
        }
        Integer value = toInt(token);
        if (value == null) {
            throw new InputMismatchException("For input string: \"" + token + "\"");
        }
        consumeToken();
        return value;
    }

    public boolean hasNextDouble() {
        return toDouble(peekToken()) != null;
    }

    public double nextDouble() {
        String token = peekToken();
        if (token == null) {
            throw new NoSuchElementException();
        }
        Double value = toDouble(token);
        if (value == null) {
            throw new InputMismatchException("For input string: \"" + token + "\"");
        }
        consumeToken();
        return value;
    }

    /** El resto de la línea actual, sin el salto de línea, como en el JDK. */
    public String nextLine() {
        int i = position;
        while (true) {
            while (i < buffer.length() && buffer.charAt(i) != '\n') {
                i++;
            }
            if (i < buffer.length()) {
                String line = buffer.substring(position, i);
                position = i + 1;
                return line.endsWith("\r") ? line.substring(0, line.length() - 1) : line;
            }
            if (!fill()) {
                if (position == buffer.length()) {
                    throw new NoSuchElementException("No line found");
                }
                String line = buffer.substring(position);
                position = buffer.length();
                return line;
            }
        }
    }

    @Override
    public void close() {
        try {
            reader.close();
        } catch (IOException e) {
            // System.in del navegador no se cierra
        }
    }
}
