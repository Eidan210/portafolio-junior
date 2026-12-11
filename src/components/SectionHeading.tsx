import type { ReactNode } from "react";
import { motion, useReducedMotionConfig } from "motion/react";
import { Reveal } from "@/components/interactive";

type Props = { id: string; index: number; eyebrow: string; title: ReactNode; children?: ReactNode };

/**
 * Cabecera de sección: número de capítulo, un filete que se traza al entrar en
 * pantalla y un halo cálido detrás del título. Todo es CSS estático salvo el
 * filete (solo `transform`), para dar presencia a las secciones sin coste.
 */
export function SectionHeading({ id, index, eyebrow, title, children }: Props) {
  const reduce = useReducedMotionConfig();
  return (
    <Reveal className="section-heading relative mb-10 max-w-2xl sm:mb-14">
      <span className="section-aura" aria-hidden="true" />
      <p className="eyebrow mb-3 flex items-center gap-3">
        <span className="section-index" aria-hidden="true">
          {String(index).padStart(2, "0")}
        </span>
        <motion.span
          className="section-rule"
          aria-hidden="true"
          initial={{ scaleX: reduce ? 1 : 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.9, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
        />
        <span>{eyebrow}</span>
      </p>
      <h2 id={id} className="font-display text-3xl leading-tight font-extrabold tracking-tight text-balance sm:text-5xl">
        {title}
      </h2>
      {children && <p className="mt-4 text-base leading-relaxed text-muted sm:text-lg">{children}</p>}
    </Reveal>
  );
}
