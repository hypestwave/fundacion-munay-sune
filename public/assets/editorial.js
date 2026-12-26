(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const scenes = [...document.querySelectorAll('.scene-photo')];
  if (!scenes.length) return;
  let pending = false;
  const render = () => {
    scenes.forEach(scene => {
      const rect = scene.parentElement.getBoundingClientRect();
      const shift = Math.max(-75, Math.min(75, -rect.top * 0.18));
      scene.style.setProperty('--photo-shift', `${shift}px`);
    });
    pending = false;
  };
  const requestRender = () => {
    if (!pending) { pending = true; window.requestAnimationFrame(render); }
  };
  window.addEventListener('scroll', requestRender, {passive:true});
  window.addEventListener('resize', requestRender);
  render();
})();
