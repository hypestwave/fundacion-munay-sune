(() => {
  const script = document.currentScript;
  if (script) {
    const image = n => new URL(`observatorio-banners/territorio-${String(n).padStart(2,'0')}.webp`, script.src).href;
    const page = location.pathname.split('/').pop() || 'index.html';
    const pages = ['index.html','fundacion.html','enfoque.html','lineas.html','proyectos.html','observatorio.html','algae-for-human.html'];
    const index = Math.max(0,pages.indexOf(page));
    const hero = document.querySelector('.page-hero, .hero');
    if (hero && page !== 'index.html') {
      const strip = document.createElement('div');
      strip.className = 'editorial-landscape-banner';
      strip.setAttribute('aria-hidden','true');
      strip.style.backgroundImage = `url("${image(index*6+2)}")`;
      hero.insertAdjacentElement('afterend',strip);
    }
    document.querySelectorAll('.page-body .container, .manifesto .container, .principles .container, .projects .container').forEach((container,i) => {
      if (i % 2 || !container.children.length) return;
      const aside = document.createElement('div');
      aside.className = 'editorial-vertical-banner';
      aside.setAttribute('aria-hidden','true');
      aside.style.backgroundImage = `url("${image((index*7+i+4)%52+1)}")`;
      container.appendChild(aside);
      container.classList.add('has-editorial-banner');
    });
  }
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
