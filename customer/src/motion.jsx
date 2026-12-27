import React from 'react';
import { motion, useReducedMotion, useSpring } from 'framer-motion';

export function Reveal({ children, className, delay = 0, distance = 16 }) {
  const reduced = useReducedMotion();
  return <motion.div className={className} data-entrance
    initial={reduced ? false : { opacity: 0.35, y: distance }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: false, amount: 0.16 }}
    transition={{ duration: reduced ? 0 : 1.05, ease: [0.22, 1, 0.36, 1], delay: reduced ? 0 : delay }}>
    {children}
  </motion.div>;
}

export function Magnetic({ children, className, innerClassName, strength = 10, as = 'div', ...props }) {
  const reduced = useReducedMotion();
  const spring = { stiffness: 170, damping: 18, mass: 0.55 };
  const x = useSpring(0, spring);
  const y = useSpring(0, spring);
  const Element = as;
  const Inner = as === 'span' ? motion.span : motion.div;

  function move(event) {
    if (reduced || event.pointerType !== 'mouse') return;
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    x.set(((event.clientX - left) / width - 0.5) * strength * 2);
    y.set(((event.clientY - top) / height - 0.5) * strength * 2);
  }

  function reset() {
    x.set(0);
    y.set(0);
  }

  return <Element className={className} onPointerMove={move} onPointerLeave={reset} {...props}>
    <Inner className={innerClassName} style={reduced ? undefined : { x, y }}>{children}</Inner>
  </Element>;
}
