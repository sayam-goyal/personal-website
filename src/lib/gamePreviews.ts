export function setupGamePreviews(gallery: HTMLElement) {
  const tabbed = matchMedia('(max-width: 610px)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const tabs = gallery.querySelectorAll<HTMLInputElement>('.clip-tabs input');
  const clips = gallery.querySelectorAll<HTMLAnchorElement>('a[data-preview]');
  for (const [index, link] of clips.entries()) {
    const source = link.dataset.preview;
    if (!source) continue;
    const preview = document.createElement('img');
    preview.alt = '';
    preview.className = 'game-preview';
    let visible = false;
    let hovering = false;
    let requested = false;

    const updatePreview = () => {
      const focused = link.matches(':focus-visible');
      const autoplay = tabbed.matches && visible && (requested || !reducedMotion.matches);
      if (!autoplay && !hovering && !(focused && !reducedMotion.matches)) {
        preview.remove();
        return;
      }
      if (!preview.src) preview.src = source;
      if (!preview.isConnected) link.append(preview);
    };

    // Hidden tabs stop intersecting even when the gallery stays on screen.
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) requested = false;
      updatePreview();
    });
    observer.observe(link);

    // A tap on the current tab also requests playback when autoplay is off.
    tabs[index].addEventListener('click', () => {
      requested = true;
      updatePreview();
    });

    link.addEventListener('pointerenter', (event) => {
      hovering = event.pointerType !== 'touch';
      updatePreview();
    });
    const endHover = () => {
      hovering = false;
      updatePreview();
    };
    link.addEventListener('pointerleave', endHover);
    link.addEventListener('pointercancel', endHover);
    link.addEventListener('focus', updatePreview);
    link.addEventListener('blur', updatePreview);
    tabbed.addEventListener('change', updatePreview);
    reducedMotion.addEventListener('change', updatePreview);
  }
}
