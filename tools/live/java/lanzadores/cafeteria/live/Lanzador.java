package live;

/** Cafetería con patrones: la terminal elige entre los dos programas del repo, Main y PatronesPrueba. */
final class Lanzador {
    private Lanzador() {
    }

    static void ejecutar(String[] args) {
        if (args.length > 0 && args[0].equals("PatronesPrueba")) {
            org.example.PatronesPrueba.main(new String[0]);
        } else {
            org.example.Main.main(new String[0]);
        }
    }
}
