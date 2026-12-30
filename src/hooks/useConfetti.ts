import { useCallback } from 'react';
import confetti from 'canvas-confetti';

type ConfettiType = 'victory' | 'champion' | 'badge' | 'milestone' | 'streak';

/** While something needs reading, such as a match recap, confetti is cleared and held back. */
let held = 0;
export const holdConfetti = () => {
  held++;
  confetti.reset();
  return () => { held--; };
};

export const useConfetti = () => {
  const fireConfetti = useCallback((type: ConfettiType = 'victory') => {
    if (held) return;
    const colors = type === 'champion' ? ['#64DAF4', '#F5F8F7', '#FFCF4A'] : ['#64DAF4', '#F5F8F7'];
    const defaults = {
      origin: { y: 0.6 },
      zIndex: 9999,
      disableForReducedMotion: true,
    };

    switch (type) {
      case 'victory':
      case 'champion':
        // Ice and Snow, with gold added only for a Cup champion
        const duration = 3000;
        const end = Date.now() + duration;

        const frame = () => {
          if (held) return;
          confetti({
            ...defaults,
            particleCount: 3,
            angle: 60,
            spread: 55,
            origin: { x: 0 },
            colors
          });
          confetti({
            ...defaults,
            particleCount: 3,
            angle: 120,
            spread: 55,
            origin: { x: 1 },
            colors
          });

          if (Date.now() < end) {
            requestAnimationFrame(frame);
          }
        };
        frame();
        break;

      case 'badge':
        // Starburst effect for badge unlocks
        confetti({
          ...defaults,
          particleCount: 100,
          spread: 70,
          origin: { y: 0.4 },
          colors: ['#fbbf24', '#f59e0b', '#d97706', '#ffffff'],
          shapes: ['star', 'circle'],
          scalar: 1.2
        });
        break;

      case 'milestone':
        // Upward burst for milestones
        confetti({
          ...defaults,
          particleCount: 50,
          spread: 60,
          origin: { y: 0.7 },
          gravity: 0.8,
          colors: ['#10b981', '#34d399', '#6ee7b7']
        });
        break;

      case 'streak':
        // Fire-like effect for streaks
        const fire = () => {
          confetti({
            ...defaults,
            particleCount: 30,
            spread: 30,
            startVelocity: 45,
            origin: { y: 0.9, x: 0.5 },
            colors: ['#f97316', '#ef4444', '#fbbf24', '#dc2626'],
            shapes: ['circle'],
            gravity: 1.2,
            drift: 0
          });
        };
        fire();
        setTimeout(fire, 150);
        setTimeout(fire, 300);
        break;

    }
  }, []);

  return { fireConfetti };
};
