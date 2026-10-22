package live;

/** Taller de Java (repo Cajero): el menú principal del programa. */
final class Lanzador {
    private Lanzador() {
    }

    static void ejecutar(String[] args) {
        com.mycompany.cajero.Cajero.main(args);
    }
}
