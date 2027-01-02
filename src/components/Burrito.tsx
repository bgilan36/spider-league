/** Lucide has no burrito, so this one is drawn to sit beside its icons. */
const Burrito = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
    <g transform="rotate(45 12 12)">
      <path d="M6.5 10.5V19a3 3 0 0 0 3 3h5a3 3 0 0 0 3-3v-8.5" />
      <path d="M17.5 10.5c2.2-1.7 1.5-5.2-1.2-5.3-.6-4.2-8-4.2-8.6 0-2.7.1-3.4 3.6-1.2 5.3l11 5.5" />
    </g>
  </svg>
);

export default Burrito;
