
    (() => {
      const header = document.getElementById('site-header');
      const menu = document.getElementById('menu-toggle');
      const nav = document.getElementById('nav-links');
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      document.getElementById('year').textContent = new Date().getFullYear();
      fetch('/api/deploy-info').then(response => response.ok ? response.json() : null).then(info => {
        if (!info) return;
        document.querySelectorAll('[data-build-version]').forEach(node => { node.textContent = 'v' + info.version + ' · ' + info.commit; });
        document.querySelectorAll('[data-deployment-url]').forEach(node => { node.href = info.deploymentUrl; node.textContent = 'Despliegue Vercel ↗'; });
      }).catch(() => {});

      const updateHeader = () => header.classList.toggle('scrolled', window.scrollY > 24);
      updateHeader();
      window.addEventListener('scroll', updateHeader, { passive: true });

      menu.addEventListener('click', () => {
        const open = header.classList.toggle('menu-open');
        menu.setAttribute('aria-expanded', String(open));
        menu.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
      });
      nav.addEventListener('click', event => {
        if (event.target.closest('a')) {
          header.classList.remove('menu-open');
          menu.setAttribute('aria-expanded', 'false');
          menu.setAttribute('aria-label', 'Abrir menú');
        }
      });

      const revealItems = document.querySelectorAll('.reveal');
      if ('IntersectionObserver' in window && !reducedMotion) {
        document.documentElement.classList.add('motion-effects');
        const observer = new IntersectionObserver(entries => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              entry.target.classList.add('visible');
              observer.unobserve(entry.target);
            }
          });
        }, { threshold: 0.12, rootMargin: '0px 0px -35px 0px' });
        revealItems.forEach(item => observer.observe(item));
      } else {
        revealItems.forEach(item => item.classList.add('visible'));
      }

      const layers = document.querySelectorAll('[data-speed]');
      if (!reducedMotion && layers.length) {
        let ticking = false;
        const paintParallax = () => {
          const y = window.scrollY;
          layers.forEach(layer => {
            const speed = Number(layer.dataset.speed) || 0;
            layer.style.transform = `translate3d(0, ${Math.round(y * speed * -0.28)}px, 0)`;
          });
          const join = document.querySelector('.join');
          if (join) join.style.setProperty('--parallax-y', `${Math.round((window.scrollY - join.offsetTop) * -.07)}px`);
          ticking = false;
        };
        window.addEventListener('scroll', () => {
          if (!ticking) { window.requestAnimationFrame(paintParallax); ticking = true; }
        }, { passive: true });
      }
    })();
