const introSelector = [
  '.services__heading', '.ways-section > .section-intro',
  '.work-intro__text', '.work-request', '.why-section__intro', '.packages-heading',
  '.catalogue-callout__copy',
  '.faq-section__intro', '.inquiry-section__intro',
].join(', ');

export function initHomeMotion(home: HTMLElement) {
  const servicesLink = home.querySelector<HTMLAnchorElement>('.hero__actions .action-button--primary');
  if (servicesLink) {
    servicesLink.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'touch' && event.isPrimary) {
        servicesLink.setAttribute('data-hero-pressed', '');
      }
    });
    const release = (event: PointerEvent) => {
      if (event.isPrimary) servicesLink.removeAttribute('data-hero-pressed');
    };
    servicesLink.addEventListener('pointerup', release);
    servicesLink.addEventListener('pointercancel', release);
  }

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches || !('IntersectionObserver' in window)) return;

  const hero = home.querySelector<HTMLElement>('.hero__accent-text');
  const intros = new Map<HTMLElement, HTMLElement[]>();
  for (const intro of home.querySelectorAll(introSelector)) {
    const heading = intro.querySelector<HTMLElement>('h2, h3');
    if (!heading) continue;
    const group = [...intro.querySelectorAll<HTMLElement>('.section-eyebrow, h2, h3, p')];
    if (intro.matches('.services__heading') && intro.nextElementSibling instanceof HTMLParagraphElement) {
      group.push(intro.nextElementSibling);
    }
    intros.set(heading, group);
  }

  function showIntro(heading: HTMLElement, state: 'enter' | 'seen') {
    for (const part of intros.get(heading) ?? []) part.dataset.homeReveal = state;
    introObserver.unobserve(heading);
  }

  const heroObserver = new IntersectionObserver(entries => {
    if (!hero || hero.dataset.homeReveal || !entries.some(entry => entry.isIntersecting)) return;
    hero.dataset.homeReveal = 'hero';
    heroObserver.unobserve(hero);
  });

  function createIntroObserver() {
    // Root-margin percentages resolve against width, so use the viewport height in pixels.
    const bottom = Math.round(window.innerHeight * 0.18);
    return new IntersectionObserver((entries, observer) => {
      if (observer !== introObserver) return;
      for (const { target, isIntersecting } of entries) {
        const heading = target as HTMLElement;
        if (isIntersecting && !heading.dataset.homeReveal) showIntro(heading, 'enter');
      }
    }, { rootMargin: `0px 0px -${bottom}px 0px` });
  }
  let introObserver = createIntroObserver();

  function showSection(target: Element | null) {
    if (!target) return;
    for (const heading of intros.keys()) {
      if (target.contains(heading) || heading.closest('section')?.contains(target)) showIntro(heading, 'seen');
    }
    if (hero?.closest('section')?.contains(target)) {
      hero.dataset.homeReveal = 'seen';
      heroObserver.unobserve(hero);
    }
  }

  function showFragment() {
    showSection(document.getElementById(location.hash.slice(1)));
  }

  function settleVisibleIntros() {
    for (const heading of intros.keys()) {
      if (heading.getBoundingClientRect().top < window.innerHeight) showIntro(heading, 'seen');
    }
  }

  showFragment();
  settleVisibleIntros();
  for (const heading of intros.keys()) {
    if (!heading.dataset.homeReveal) introObserver.observe(heading);
  }
  if (hero && !hero.dataset.homeReveal) heroObserver.observe(hero);

  window.addEventListener('hashchange', showFragment);
  window.addEventListener('pageshow', event => {
    const [navigation] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
    if (event.persisted || navigation?.type === 'back_forward') settleVisibleIntros();
  });
  window.addEventListener('resize', () => {
    if (reduced.matches) return;
    introObserver.disconnect();
    introObserver = createIntroObserver();
    for (const heading of intros.keys()) {
      if (!heading.dataset.homeReveal) introObserver.observe(heading);
    }
  });
  home.addEventListener('focusin', event => {
    if (event.target instanceof Element) showSection(event.target);
  });
  reduced.addEventListener('change', () => {
    if (!reduced.matches) return;
    heroObserver.disconnect();
    introObserver.disconnect();
    if (hero) hero.dataset.homeReveal = 'seen';
    for (const heading of intros.keys()) showIntro(heading, 'seen');
  });
}
