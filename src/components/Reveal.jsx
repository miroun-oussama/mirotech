// `m` + LazyMotion(domAnimation) : même rendu que `motion`, pour une fraction du poids JavaScript.
import { LazyMotion, domAnimation, m, useReducedMotion } from "motion/react";

/** Apparition douce au scroll (désactivée si l'utilisateur réduit les animations). */
export default function Reveal({ children, delay = 0, y = 24, className, as = "div" }) {
  const reduce = useReducedMotion();
  const Tag = m[as];
  if (reduce) return <Tag className={className}>{children}</Tag>;
  return (
    <LazyMotion features={domAnimation}>
    <Tag
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -8% 0px" }}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </Tag>
    </LazyMotion>
  );
}
