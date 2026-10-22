package live.build;

import org.teavm.model.BasicBlock;
import org.teavm.model.ClassHolder;
import org.teavm.model.ClassHolderTransformer;
import org.teavm.model.ClassHolderTransformerContext;
import org.teavm.model.MethodHolder;
import org.teavm.model.MethodReference;
import org.teavm.model.Program;
import org.teavm.model.ValueType;
import org.teavm.model.Variable;
import org.teavm.model.instructions.InvocationType;
import org.teavm.model.instructions.InvokeInstruction;
import org.teavm.model.util.InstructionVariableMapper;

/**
 * Se ejecuta al compilar, no en el navegador: enseña %n al Formatter de TeaVM. Antes de formatear, el texto
 * de formato pasa por live.Formato.conSaltosDeLinea. Así printf y String.format funcionan como en el JDK
 * sin tocar el código de los programas.
 */
public class SaltoDeLineaEnFormatter implements ClassHolderTransformer {
    private static final MethodReference NORMALIZAR = new MethodReference("live.Formato", "conSaltosDeLinea",
            ValueType.object("java.lang.String"), ValueType.object("java.lang.String"));

    @Override
    public void transformClass(ClassHolder cls, ClassHolderTransformerContext context) {
        String name = cls.getName();
        if (!name.equals("java.util.Formatter") && !name.equals("org.teavm.classlib.java.util.TFormatter")) {
            return;
        }
        for (MethodHolder method : cls.getMethods()) {
            if (!method.getName().equals("format") || method.parameterCount() != 2
                    || !method.parameterType(0).equals(ValueType.object("java.lang.String"))) {
                continue;
            }
            Program program = method.getProgram();
            if (program == null) {
                continue;
            }
            // Variable 0 es this; la 1, el texto de formato. Todos sus usos pasan a leer el texto normalizado.
            Variable original = program.variableAt(1);
            Variable normalizado = program.createVariable();
            InstructionVariableMapper mapper = new InstructionVariableMapper(v -> v == original ? normalizado : v);
            for (BasicBlock block : program.getBasicBlocks()) {
                mapper.apply(block);
            }
            InvokeInstruction llamada = new InvokeInstruction();
            llamada.setType(InvocationType.SPECIAL);
            llamada.setMethod(NORMALIZAR);
            llamada.setArguments(original);
            llamada.setReceiver(normalizado);
            program.basicBlockAt(0).addFirst(llamada);
        }
    }
}
