import { useEffect, useRef } from 'react';

// Refresh after async collections render; each DOM node enters only once.
export default function useReveal(selector, content) {
  const root = useRef(null);
  useEffect(() => {
    if (!root.current || !window.IntersectionObserver) return;
    const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');
    if (!motion.matches) return;
    const nodes = [...root.current.querySelectorAll(selector)].filter(node => !node.dataset.reveal);
    const observer = new IntersectionObserver(entries => {
      const groups = new Map();
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        const siblings = groups.get(target.parentElement) || 0;
        target.style.setProperty('--reveal-delay', Math.min(siblings, 4) * 70 + 'ms');
        groups.set(target.parentElement, siblings + 1);
        target.dataset.reveal = 'visible';
        observer.unobserve(target);
      }
    });
    for (const node of nodes) {
      node.dataset.reveal = 'pending';
      observer.observe(node);
    }
    function cleanup() {
      observer.disconnect();
      for (const node of nodes) {
        if (node.dataset.reveal === 'pending') delete node.dataset.reveal;
      }
    }
    motion.addEventListener('change', cleanup);
    return () => {
      cleanup();
      motion.removeEventListener('change', cleanup);
    };
  }, [selector, content]);
  return root;
}
