import { motionEnabled } from './fx';

// Cards lean toward a mouse pointer. Touch screens skip this, because there is no hover.
const hover = matchMedia('(hover: hover) and (pointer: fine)');
export function bindTilt() {
  if (!hover.matches || !motionEnabled()) return;
  document
    .querySelectorAll<HTMLElement>('button.card, button.duel-jewel, button.forger')
    .forEach((el) => {
      el.onpointermove = (e) => {
        const box = el.getBoundingClientRect();
        const x = (e.clientX - box.x) / box.width;
        const y = (e.clientY - box.y) / box.height;
        el.classList.add('tilting');
        el.style.setProperty('--tilt-x', (0.5 - y) * 15 + 'deg');
        el.style.setProperty('--tilt-y', (x - 0.5) * 17 + 'deg');
        el.style.setProperty('--glare-x', x * 100 + '%');
        el.style.setProperty('--glare-y', y * 100 + '%');
      };
      el.onpointerleave = () => el.classList.remove('tilting');
    });
}
