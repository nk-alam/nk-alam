// GSAP 3 + ScrollTrigger + Lenis Smooth Scroll Choreography & Cursor Spotlight
// Respects prefers-reduced-motion and degrades gracefully if CDN is unavailable.

let lenisInstance = null;
let gsapRef = null;
let scrollTriggerRef = null;

export async function initPortfolioAnimations() {
  initSpotlightCards();

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) {
    return;
  }

  try {
    const [{ default: gsap }, { ScrollTrigger }, { default: Lenis }] = await Promise.all([
      import('https://esm.sh/gsap@3.12.7'),
      import('https://esm.sh/gsap@3.12.7/ScrollTrigger'),
      import('https://esm.sh/lenis@1.1.18'),
    ]);

    gsap.registerPlugin(ScrollTrigger);
    gsapRef = gsap;
    scrollTriggerRef = ScrollTrigger;

    // Initialize Lenis synced to GSAP's ticker (no separate RAF loop)
    lenisInstance = new Lenis({
      lerp: 0.1,
      smoothWheel: true,
      autoRaf: false,
    });

    gsap.ticker.add((time) => {
      lenisInstance.raf(time * 1000);
    });
    gsap.ticker.lagSmoothing(0);

    lenisInstance.on('scroll', ScrollTrigger.update);
    ScrollTrigger.addEventListener('refresh', () => lenisInstance.resize());

    // Pause Lenis when any native <dialog> opens
    const dialogObserver = new MutationObserver(() => {
      const anyOpen = Boolean(document.querySelector('dialog[open]'));
      if (anyOpen) lenisInstance.stop();
      else lenisInstance.start();
    });
    dialogObserver.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });

    // Smooth anchor navigation
    document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
      anchor.addEventListener('click', (e) => {
        const id = anchor.getAttribute('href');
        if (!id || id === '#') return;
        const target = document.querySelector(id);
        if (target && lenisInstance) {
          e.preventDefault();
          lenisInstance.scrollTo(target, { offset: -80 });
        }
      });
    });

    // Hero entrance stagger (compositor-only transform + opacity)
    const heroItems = document.querySelectorAll('[data-animate="hero"]');
    if (heroItems.length > 0) {
      gsap.from(heroItems, {
        y: 22,
        opacity: 0,
        duration: 0.7,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    }

    // Section scroll reveals
    document.querySelectorAll('[data-animate="reveal"]').forEach((el) => {
      gsap.from(el, {
        y: 26,
        opacity: 0,
        duration: 0.65,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: el,
          start: 'top 86%',
          once: true,
        },
      });
    });

    ScrollTrigger.refresh();
  } catch {
    // Graceful fallback: page remains 100% visible and functional without CDN animations
  }
}

export function refreshScrollAnimations() {
  if (scrollTriggerRef) {
    scrollTriggerRef.refresh();
  }
}

export function scrollToSection(selector) {
  const target = document.querySelector(selector);
  if (!target) return;
  if (lenisInstance) {
    lenisInstance.scrollTo(target, { offset: -80 });
  } else {
    target.scrollIntoView({ behavior: 'smooth' });
  }
}

function initSpotlightCards() {
  document.addEventListener(
    'pointermove',
    (e) => {
      const card = e.target.closest?.('.bento-card');
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      card.style.setProperty('--my', `${e.clientY - rect.top}px`);
    },
    { passive: true },
  );
}
