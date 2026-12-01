/* G13 Scroll Choreography Engine (Apple Vision Pro-inspired 2D/3D scroll-progress motion).
 * Zero external dependencies, compositor-only transforms/opacity, batched geometry reads,
 * slider-safe integration, and automatic low-power / prefers-reduced-motion fallbacks.
 */
(() => {
  const rootEl = document.documentElement;
  const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mobileQuery = window.matchMedia('(max-width: 760px)');
  const finePointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');

  const clamp = (v, min = 0, max = 1) => (v < min ? min : v > max ? max : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const range = (v, start, end) => clamp((v - start) / (end - start || 1), 0, 1);
  const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t), 3);
  const easeInOutCubic = (t) => {
    const x = clamp(t);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  };

  function isConstrainedDevice() {
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn && conn.saveData) return true;
    if (typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 2) {
      return true;
    }
    if (typeof navigator.deviceMemory === 'number' && navigator.deviceMemory > 0 && navigator.deviceMemory <= 2) {
      return true;
    }
    return false;
  }

  function resolveTier() {
    if (reducedQuery.matches) return 'reduced';
    if (mobileQuery.matches || isConstrainedDevice()) return 'lite';
    return 'full';
  }

  // DOM queries (all optional-guarded for safety)
  const railBar = document.getElementById('g13ScrollRail');
  const headerEl = document.getElementById('top');
  const loreEl = document.getElementById('loreWidget');
  const footerEl = document.querySelector('.site-footer');

  const heroSec = document.querySelector('[data-scroll-scene="hero"]');
  const heroEls = heroSec ? {
    backdrop: heroSec.querySelector('.hero-backdrop'),
    copy: heroSec.querySelector('.hero-copy'),
    artWrap: heroSec.querySelector('.hero-art-wrap'),
    bottomRule: heroSec.querySelector('.hero-bottom-rule'),
  } : null;

  const introSec = document.querySelector('[data-scroll-scene="intro"]');
  const introEls = introSec ? {
    stats: Array.from(introSec.querySelectorAll('.intro-stat')),
    statement: introSec.querySelector('.intro-statement'),
  } : null;

  const descentSec = document.querySelector('[data-scroll-scene="descent"]');
  const descentEls = descentSec ? {
    stage: descentSec.querySelector('.g13-scene__stage'),
    bg: descentSec.querySelector('.g13-scene__background'),
    aura: descentSec.querySelector('.g13-scene__aura'),
    ringOuter: descentSec.querySelector('.g13-scene__ring--outer'),
    ringInner: descentSec.querySelector('.g13-scene__ring--inner'),
    glyphA: descentSec.querySelector('.g13-scene__glyph--a'),
    glyphB: descentSec.querySelector('.g13-scene__glyph--b'),
    glyphC: descentSec.querySelector('.g13-scene__glyph--c'),
    tilt: document.getElementById('g13SceneTilt'),
    monolith: document.getElementById('g13SceneMonolith'),
    sheen: descentSec.querySelector('.g13-scene__sheen'),
    cardLeft: descentSec.querySelector('.g13-scene__card--left'),
    cardRight: descentSec.querySelector('.g13-scene__card--right'),
    caption: descentSec.querySelector('.g13-scene__caption'),
    beats: Array.from(descentSec.querySelectorAll('.g13-beat')),
  } : null;

  const worldSec = document.querySelector('[data-scroll-scene="world"]');
  const worldEls = worldSec ? {
    title: worldSec.querySelector('.section-heading > div'),
    intro: worldSec.querySelector('.section-intro'),
    cards: Array.from(worldSec.querySelectorAll('.feature-card')),
    impactRing: worldSec.querySelector('.impact-ring'),
    shardA: worldSec.querySelector('.shard-a'),
    shardB: worldSec.querySelector('.shard-b'),
    shardC: worldSec.querySelector('.shard-c'),
    eyeCore: worldSec.querySelector('.eye-core'),
    eyeScan: worldSec.querySelector('.eye-scan'),
    scaleBeam: worldSec.querySelector('.scale-beam'),
    panLeft: worldSec.querySelector('.pan-left'),
    panRight: worldSec.querySelector('.pan-right'),
    worldSun: worldSec.querySelector('.world-sun'),
    towerOne: worldSec.querySelector('.tower-one'),
    towerTwo: worldSec.querySelector('.tower-two'),
    worldPipe: worldSec.querySelector('.world-pipe'),
  } : null;

  const squadSec = document.querySelector('[data-scroll-scene="squad"]');
  const squadEls = squadSec ? {
    title: squadSec.querySelector('.squad-heading > div'),
    intro: squadSec.querySelector('.squad-heading .section-intro'),
    toolbar: squadSec.querySelector('.slider-toolbar'),
    viewport: squadSec.querySelector('.slider-viewport'),
    portraits: Array.from(squadSec.querySelectorAll('.character-image img')),
    recommender: squadSec.querySelector('.squad-recommender'),
  } : null;

  const combatSec = document.querySelector('[data-scroll-scene="combat"]');
  const combatEls = combatSec ? {
    bg: combatSec.querySelector('.combat-bg'),
    title: combatSec.querySelector('.combat-heading > div'),
    intro: combatSec.querySelector('.combat-heading .section-intro'),
    panel: combatSec.querySelector('.mechanics-panel'),
  } : null;

  const storySec = document.querySelector('[data-scroll-scene="story"]');
  const storyEls = storySec ? {
    archOne: storySec.querySelector('.arch-one'),
    archTwo: storySec.querySelector('.arch-two'),
    lamp: storySec.querySelector('.story-lamp'),
    smoke: storySec.querySelector('.story-smoke'),
    sideMark: storySec.querySelector('.story-side-mark'),
    copyItems: Array.from(storySec.querySelectorAll('.story-copy > *')),
  } : null;

  const pilgrimageSec = document.querySelector('[data-scroll-scene="pilgrimage"]');
  const pilgrimageEls = pilgrimageSec ? {
    title: pilgrimageSec.querySelector('.pilgrimage-heading > div'),
    intro: pilgrimageSec.querySelector('.pilgrimage-heading .section-intro'),
    shell: pilgrimageSec.querySelector('.pilgrimage-shell'),
  } : null;

  const signupSec = document.querySelector('[data-scroll-scene="signup"]');
  const signupEls = signupSec ? {
    ornament: signupSec.querySelector('.signup-ornament'),
    content: signupSec.querySelector('.signup-content'),
    meta: signupSec.querySelector('.signup-meta'),
  } : null;

  // Cached scene geometry (never read layout during scroll rAF!)
  const metrics = {
    vh: window.innerHeight || 800,
    maxScroll: 1,
    footerTop: Infinity,
    scenes: new Map(),
  };

  const sceneNodes = [
    heroSec, introSec, descentSec, worldSec, squadSec, combatSec, storySec, pilgrimageSec, signupSec,
  ].filter(Boolean);

  // Track smoothed scroll progress per scene key
  const state = {
    tier: resolveTier(),
    rail: { cur: 0, target: 0 },
    hero: { cur: 0, target: 0 },
    intro: { cur: 0, target: 0 },
    descentEnter: { cur: 0, target: 0 },
    descentSticky: { cur: 0, target: 0 },
    descentExit: { cur: 0, target: 0 },
    worldEnter: { cur: 0, target: 0 },
    worldTravel: { cur: 0, target: 0 },
    squadEnter: { cur: 0, target: 0 },
    squadTravel: { cur: 0, target: 0 },
    combatEnter: { cur: 0, target: 0 },
    combatTravel: { cur: 0, target: 0 },
    storySticky: { cur: 0, target: 0 },
    storyEnter: { cur: 0, target: 0 },
    pilgrimageEnter: { cur: 0, target: 0 },
    signupEnter: { cur: 0, target: 0 },
    signupTravel: { cur: 0, target: 0 },
    pointer: { x: 0, y: 0, tx: 0, ty: 0 },
    activeKeys: new Set(['hero']),
    rafId: 0,
    lastTime: 0,
    needsSnap: true,
    lastScrollY: window.scrollY || window.pageYOffset || 0,
    scrollDirAccum: 0,
    headerScrolled: false,
    headerHidden: false,
    lastLoreLift: -1,
  };

  // --- Clear inline styles cleanly when switching down to lite/reduced ---
  function resetElementStyle(el) {
    if (!el) return;
    el.style.transform = '';
    el.style.opacity = '';
    el.style.removeProperty('--portrait-y');
    el.style.removeProperty('--pointer-x');
    el.style.removeProperty('--pointer-y');
  }

  function resetGroup(group) {
    if (!group) return;
    for (const val of Object.values(group)) {
      if (Array.isArray(val)) {
        val.forEach((el) => {
          el.classList.remove('is-active', 'is-passed', 'is-settled');
          resetElementStyle(el);
        });
      } else {
        resetElementStyle(val);
      }
    }
  }

  function resetAllFullStyles() {
    if (railBar) railBar.style.transform = '';
    [heroEls, introEls, descentEls, worldEls, squadEls, combatEls, storyEls, pilgrimageEls, signupEls].forEach(resetGroup);
    if (headerEl) headerEl.classList.remove('is-hidden');
  }

  // --- Batched layout measurement ---
  function measureAll() {
    const sy = window.scrollY || window.pageYOffset || 0;
    const vh = window.innerHeight || document.documentElement.clientHeight || 800;
    metrics.vh = Math.max(1, vh);
    metrics.maxScroll = Math.max(1, document.documentElement.scrollHeight - metrics.vh);
    metrics.footerTop = footerEl ? footerEl.getBoundingClientRect().top + sy : Infinity;

    for (const el of sceneNodes) {
      const rect = el.getBoundingClientRect();
      metrics.scenes.set(el.dataset.scrollScene, {
        top: rect.top + sy,
        height: Math.max(1, rect.height),
      });
    }
  }

  // --- Scene update functions (GPU transforms & opacity only) ---
  function updateRail(p) {
    if (railBar) {
      railBar.style.transform = `scaleX(${p.toFixed(4)})`;
    }
  }

  function updateHeader(sy, snap) {
    if (!headerEl) return;
    const scrolled = sy > 48;
    if (scrolled !== state.headerScrolled) {
      state.headerScrolled = scrolled;
      headerEl.classList.toggle('is-scrolled', scrolled);
    }

    if (state.tier === 'reduced') {
      if (state.headerHidden) {
        state.headerHidden = false;
        headerEl.classList.remove('is-hidden');
      }
      return;
    }

    if (snap) {
      state.lastScrollY = sy;
      state.scrollDirAccum = 0;
      if (state.headerHidden && sy <= 110) {
        state.headerHidden = false;
        headerEl.classList.remove('is-hidden');
      }
      return;
    }

    const delta = sy - state.lastScrollY;
    state.lastScrollY = sy;
    if ((delta > 0 && state.scrollDirAccum < 0) || (delta < 0 && state.scrollDirAccum > 0)) {
      state.scrollDirAccum = 0;
    }
    state.scrollDirAccum += delta;

    const menuOpen = rootEl.classList.contains('g13-menu-open');
    const modalOpen = document.body.classList.contains('modal-open');
    const hasFocus = headerEl.contains(document.activeElement);

    let nextHidden = state.headerHidden;
    if (sy <= 110 || menuOpen || modalOpen || hasFocus) {
      nextHidden = false;
    } else if (state.scrollDirAccum > 18) {
      nextHidden = true;
    } else if (state.scrollDirAccum < -14) {
      nextHidden = false;
    }

    if (nextHidden !== state.headerHidden) {
      state.headerHidden = nextHidden;
      headerEl.classList.toggle('is-hidden', nextHidden);
    }
  }

  function updateLoreDock(sy) {
    if (!loreEl) return;
    const isOpen = loreEl.classList.contains('open');
    const overlap = !isOpen && Number.isFinite(metrics.footerTop)
      ? Math.max(0, sy + metrics.vh - metrics.footerTop)
      : 0;
    const lift = overlap > 0 ? Math.round(overlap + 12) : 0;
    if (lift !== state.lastLoreLift) {
      state.lastLoreLift = lift;
      loreEl.style.transform = lift > 0 ? `translate3d(0, ${-lift}px, 0)` : '';
    }
  }

  function updateHero(p) {
    if (!heroEls) return;
    const eased = easeOutCubic(p);
    if (heroEls.backdrop) {
      heroEls.backdrop.style.transform = `translate3d(0, ${(p * 64).toFixed(1)}px, 0) scale(${(1.02 + p * 0.11).toFixed(4)})`;
    }
    if (heroEls.copy) {
      const copyOpacity = 1 - range(p, 0.28, 0.96) * 0.8;
      heroEls.copy.style.transform = `translate3d(0, ${(-eased * 56).toFixed(1)}px, 0) scale(${(1 - p * 0.04).toFixed(4)})`;
      heroEls.copy.style.opacity = copyOpacity.toFixed(3);
    }
    if (heroEls.artWrap) {
      const artOpacity = 1 - range(p, 0.45, 1) * 0.65;
      heroEls.artWrap.style.transform = `translate3d(0, ${(-p * 88).toFixed(1)}px, 0) scale(${(1 + p * 0.07).toFixed(4)})`;
      heroEls.artWrap.style.opacity = artOpacity.toFixed(3);
    }
    if (heroEls.bottomRule) {
      heroEls.bottomRule.style.opacity = (1 - range(p, 0.02, 0.32)).toFixed(3);
      heroEls.bottomRule.style.transform = `translate3d(0, ${(p * 24).toFixed(1)}px, 0)`;
    }
  }

  function updateIntro(enter) {
    if (!introEls) return;
    introEls.stats.forEach((stat, idx) => {
      const sp = easeOutCubic(range(enter, idx * 0.12, 0.62 + idx * 0.12));
      stat.style.opacity = sp.toFixed(3);
      stat.style.transform = `translate3d(0, ${((1 - sp) * 26).toFixed(1)}px, 0)`;
    });
    if (introEls.statement) {
      const st = easeOutCubic(range(enter, 0.18, 0.95));
      introEls.statement.style.opacity = st.toFixed(3);
      introEls.statement.style.transform = `translate3d(${((1 - st) * 32).toFixed(1)}px, 0, 0) scale(${(0.96 + st * 0.04).toFixed(4)})`;
    }
  }

  function updateDescent(enter, sticky, exit) {
    if (!descentEls) return;

    const eIn = easeOutCubic(enter);
    const eOut = easeInOutCubic(exit);

    // Background & furnace aura depth
    if (descentEls.bg) {
      const bgScale = lerp(1.18, 1.02, clamp(enter * 0.4 + sticky * 0.6));
      const bgY = lerp(36, -34, sticky) - exit * 24;
      descentEls.bg.style.transform = `translate3d(0, ${bgY.toFixed(1)}px, 0) scale(${bgScale.toFixed(4)})`;
    }
    if (descentEls.aura) {
      const auraScale = 0.72 + eIn * 0.22 + sticky * 0.28 - eOut * 0.18;
      const auraOp = clamp(0.2 + eIn * 0.5 + sticky * 0.25 - eOut * 0.5, 0, 0.95);
      descentEls.aura.style.transform = `scale(${auraScale.toFixed(4)})`;
      descentEls.aura.style.opacity = auraOp.toFixed(3);
    }

    // Concentric brass depth rings
    if (descentEls.ringOuter) {
      const rScale = 0.62 + eIn * 0.26 + sticky * 0.28;
      const rRot = -42 + eIn * 24 + sticky * 48;
      const rOp = clamp(eIn * 0.65 + sticky * 0.3 - eOut * 0.65, 0, 0.9);
      descentEls.ringOuter.style.transform = `rotate(${rRot.toFixed(2)}deg) scale(${rScale.toFixed(4)})`;
      descentEls.ringOuter.style.opacity = rOp.toFixed(3);
    }
    if (descentEls.ringInner) {
      const iScale = 0.56 + eIn * 0.3 + sticky * 0.32;
      const iRot = 36 - eIn * 22 - sticky * 64;
      const iOp = clamp(eIn * 0.5 + sticky * 0.38 - eOut * 0.65, 0, 0.85);
      descentEls.ringInner.style.transform = `rotate(${iRot.toFixed(2)}deg) scale(${iScale.toFixed(4)})`;
      descentEls.ringInner.style.opacity = iOp.toFixed(3);
    }

    // Floating Z-depth glyphs
    if (descentEls.glyphA) {
      const op = clamp(eIn * 0.5 + sticky * 0.45 - eOut * 0.7, 0, 0.85);
      descentEls.glyphA.style.transform = `translate3d(${(-sticky * 28).toFixed(1)}px, ${(30 - sticky * 64).toFixed(1)}px, 0)`;
      descentEls.glyphA.style.opacity = op.toFixed(3);
    }
    if (descentEls.glyphB) {
      const op = clamp(eIn * 0.45 + sticky * 0.5 - eOut * 0.7, 0, 0.9);
      descentEls.glyphB.style.transform = `translate3d(${(sticky * 26).toFixed(1)}px, ${(24 - sticky * 58).toFixed(1)}px, 0) rotate(${(sticky * 45).toFixed(1)}deg)`;
      descentEls.glyphB.style.opacity = op.toFixed(3);
    }
    if (descentEls.glyphC) {
      const op = clamp(eIn * 0.4 + sticky * 0.5 - eOut * 0.7, 0, 0.8);
      descentEls.glyphC.style.transform = `translate3d(${(sticky * 20).toFixed(1)}px, ${(44 - sticky * 76).toFixed(1)}px, 0)`;
      descentEls.glyphC.style.opacity = op.toFixed(3);
    }

    // Central 3D Monolith (continuous across enter -> sticky -> exit)
    if (descentEls.monolith) {
      const mScale = 0.74 + eIn * 0.16 + easeInOutCubic(sticky) * 0.24 - eOut * 0.1;
      const mY = (1 - eIn) * 58 - sticky * 10 - eOut * 42;
      const mZ = -170 + eIn * 110 + sticky * 125 - eOut * 60;
      const mRx = 11 - eIn * 6 - sticky * 7;
      const mRy = -14 + eIn * 8 + sticky * 12;
      const mOp = clamp(0.24 + eIn * 0.68 + range(sticky, 0, 0.25) * 0.08 - eOut * 0.68, 0, 1);

      descentEls.monolith.style.transform =
        `perspective(1200px) translate3d(0, ${mY.toFixed(1)}px, ${mZ.toFixed(1)}px) ` +
        `rotateX(${mRx.toFixed(2)}deg) rotateY(${mRy.toFixed(2)}deg) scale(${mScale.toFixed(4)})`;
      descentEls.monolith.style.opacity = mOp.toFixed(3);
    }

    // Specular sheen sweep
    if (descentEls.sheen) {
      const sweep = -110 + sticky * 210 + state.pointer.x * 16;
      const sheenOp = clamp(Math.sin(clamp(sticky, 0.05, 0.95) * Math.PI) * 0.95, 0, 0.95);
      descentEls.sheen.style.transform = `translate3d(${sweep.toFixed(1)}%, 0, 0)`;
      descentEls.sheen.style.opacity = sheenOp.toFixed(3);
    }

    // Side spatial cards (staggered Beat 2 arrival, outward Beat 3 drift)
    if (descentEls.cardLeft) {
      const c1 = easeOutCubic(range(sticky, 0.14, 0.56));
      const drift1 = range(sticky, 0.6, 1);
      const x1 = lerp(-125, 0, c1) - drift1 * 18;
      const y1 = lerp(58, 0, c1) - drift1 * 16 - eOut * 28;
      const z1 = lerp(-130, 58, c1) + drift1 * 32;
      const ry1 = lerp(22, 9, c1);
      const op1 = clamp(c1 * (1 - eOut * 0.72), 0, 1);
      descentEls.cardLeft.style.transform =
        `perspective(1100px) translate3d(${x1.toFixed(1)}px, ${y1.toFixed(1)}px, ${z1.toFixed(1)}px) rotateY(${ry1.toFixed(2)}deg)`;
      descentEls.cardLeft.style.opacity = op1.toFixed(3);
    }

    if (descentEls.cardRight) {
      const c2 = easeOutCubic(range(sticky, 0.24, 0.66));
      const drift2 = range(sticky, 0.65, 1);
      const x2 = lerp(125, 0, c2) + drift2 * 18;
      const y2 = lerp(68, 0, c2) - drift2 * 18 - eOut * 28;
      const z2 = lerp(-130, 68, c2) + drift2 * 34;
      const ry2 = lerp(-22, -9, c2);
      const op2 = clamp(c2 * (1 - eOut * 0.72), 0, 1);
      descentEls.cardRight.style.transform =
        `perspective(1100px) translate3d(${x2.toFixed(1)}px, ${y2.toFixed(1)}px, ${z2.toFixed(1)}px) rotateY(${ry2.toFixed(2)}deg)`;
      descentEls.cardRight.style.opacity = op2.toFixed(3);
    }

    // Caption & 3-beat progress bar
    if (descentEls.caption) {
      const capIn = easeOutCubic(clamp(enter * 0.65 + range(sticky, 0, 0.25) * 0.35));
      const capY = lerp(38, 0, capIn) - eOut * 26;
      const capScale = lerp(0.95, 1.03, sticky);
      const capOp = clamp(capIn * (1 - eOut * 0.75), 0, 1);
      descentEls.caption.style.transform = `translate3d(0, ${capY.toFixed(1)}px, 0) scale(${capScale.toFixed(4)})`;
      descentEls.caption.style.opacity = capOp.toFixed(3);
    }

    if (descentEls.beats.length) {
      const activeIndex = sticky < 0.33 ? 0 : sticky < 0.68 ? 1 : 2;
      descentEls.beats.forEach((beat, idx) => {
        beat.classList.toggle('is-active', idx === activeIndex);
        beat.classList.toggle('is-passed', idx < activeIndex);
      });
    }
  }

  function updateWorld(enter, travel) {
    if (!worldEls) return;
    const hIn = easeOutCubic(range(enter, 0, 0.55));
    if (worldEls.title) {
      worldEls.title.style.opacity = hIn.toFixed(3);
      worldEls.title.style.transform = `translate3d(0, ${((1 - hIn) * 34).toFixed(1)}px, 0) scale(${(0.97 + hIn * 0.03).toFixed(4)})`;
    }
    if (worldEls.intro) {
      const iIn = easeOutCubic(range(enter, 0.1, 0.68));
      worldEls.intro.style.opacity = iIn.toFixed(3);
      worldEls.intro.style.transform = `translate3d(0, ${((1 - iIn) * 42).toFixed(1)}px, 0)`;
    }

    // Staggered card arrivals (settles cleanly at p >= 0.995 so CSS :hover stays alive)
    worldEls.cards.forEach((card, idx) => {
      const start = 0.08 + idx * 0.1;
      const cp = easeOutCubic(range(enter, start, start + 0.45));
      if (cp >= 0.995) {
        if (!card.classList.contains('is-settled')) {
          card.classList.add('is-settled');
          card.style.transform = '';
          card.style.opacity = '';
        }
      } else {
        card.classList.remove('is-settled');
        const y = (1 - cp) * 46;
        const rx = (1 - cp) * 7;
        const s = 0.95 + cp * 0.05;
        card.style.opacity = clamp(0.15 + cp * 0.85, 0, 1).toFixed(3);
        card.style.transform =
          `perspective(1100px) translate3d(0, ${y.toFixed(1)}px, 0) rotateX(${rx.toFixed(2)}deg) scale(${s.toFixed(4)})`;
      }
    });

    // Continuous 60 FPS internal art parallax inside World cards
    const pCentered = travel - 0.5;
    if (worldEls.impactRing) {
      worldEls.impactRing.style.transform = `translate(-50%, -50%) rotate(${(pCentered * 46).toFixed(1)}deg) scale(${(0.96 + travel * 0.1).toFixed(4)})`;
    }
    if (worldEls.shardA) {
      worldEls.shardA.style.transform = `translate3d(${(-pCentered * 18).toFixed(1)}px, ${(pCentered * -22).toFixed(1)}px, 0) rotate(${(30 + pCentered * 20).toFixed(1)}deg)`;
    }
    if (worldEls.shardB) {
      worldEls.shardB.style.transform = `translate3d(${(pCentered * 20).toFixed(1)}px, ${(pCentered * -16).toFixed(1)}px, 0) rotate(${(155 - pCentered * 18).toFixed(1)}deg)`;
    }
    if (worldEls.shardC) {
      worldEls.shardC.style.transform = `translate3d(${(pCentered * 12).toFixed(1)}px, ${(pCentered * 20).toFixed(1)}px, 0) rotate(${(82 + pCentered * 24).toFixed(1)}deg)`;
    }
    if (worldEls.eyeCore) {
      worldEls.eyeCore.style.transform = `translate(-50%, -50%) scale(${(0.94 + Math.sin(travel * Math.PI) * 0.12).toFixed(4)})`;
    }
    if (worldEls.eyeScan) {
      worldEls.eyeScan.style.transform = `translate(-50%, calc(-50% + ${(pCentered * 28).toFixed(1)}px))`;
    }
    if (worldEls.scaleBeam) {
      worldEls.scaleBeam.style.transform = `rotate(${(-9 + pCentered * 16).toFixed(2)}deg)`;
    }
    if (worldEls.panLeft) {
      worldEls.panLeft.style.transform = `translate3d(0, ${(-pCentered * 14).toFixed(1)}px, 0) rotate(${(-8 + pCentered * 6).toFixed(1)}deg)`;
    }
    if (worldEls.panRight) {
      worldEls.panRight.style.transform = `translate3d(0, ${(pCentered * 14).toFixed(1)}px, 0) rotate(${(8 - pCentered * 6).toFixed(1)}deg)`;
    }
    if (worldEls.worldSun) {
      worldEls.worldSun.style.transform = `translate3d(0, ${((0.5 - travel) * 32).toFixed(1)}px, 0) scale(${(0.92 + travel * 0.18).toFixed(4)})`;
    }
    if (worldEls.towerOne) {
      worldEls.towerOne.style.transform = `translate3d(${(-pCentered * 14).toFixed(1)}px, 0, 0)`;
    }
    if (worldEls.towerTwo) {
      worldEls.towerTwo.style.transform = `translate3d(${(pCentered * 16).toFixed(1)}px, 0, 0)`;
    }
    if (worldEls.worldPipe) {
      worldEls.worldPipe.style.transform = `translate3d(${(pCentered * 26).toFixed(1)}px, 0, 0) skewY(-10deg)`;
    }
  }

  function updateSquad(enter, travel) {
    if (!squadEls) return;
    const hIn = easeOutCubic(range(enter, 0, 0.55));
    if (squadEls.title) {
      squadEls.title.style.opacity = hIn.toFixed(3);
      squadEls.title.style.transform = `translate3d(0, ${((1 - hIn) * 32).toFixed(1)}px, 0)`;
    }
    if (squadEls.intro) {
      const iIn = easeOutCubic(range(enter, 0.1, 0.65));
      squadEls.intro.style.opacity = iIn.toFixed(3);
      squadEls.intro.style.transform = `translate3d(0, ${((1 - iIn) * 38).toFixed(1)}px, 0)`;
    }
    if (squadEls.toolbar) {
      const tbIn = easeOutCubic(range(enter, 0.16, 0.7));
      squadEls.toolbar.style.opacity = tbIn.toFixed(3);
      squadEls.toolbar.style.transform = `translate3d(0, ${((1 - tbIn) * 24).toFixed(1)}px, 0)`;
    }
    // IMPORTANT: Never apply scale() to #sliderViewport or .character-card
    // so script.js card width measurements stay 100% exact!
    if (squadEls.viewport) {
      const vpIn = easeOutCubic(range(enter, 0.22, 0.8));
      squadEls.viewport.style.opacity = clamp(0.2 + vpIn * 0.8, 0, 1).toFixed(3);
      squadEls.viewport.style.transform = `translate3d(0, ${((1 - vpIn) * 34).toFixed(1)}px, 0)`;
    }

    // Subtle portrait depth inside each character card
    const py = (0.5 - travel) * 20;
    for (const img of squadEls.portraits) {
      img.style.setProperty('--portrait-y', `${py.toFixed(1)}px`);
    }

    if (squadEls.recommender) {
      const rIn = easeOutCubic(range(travel, 0.28, 0.62));
      squadEls.recommender.style.opacity = clamp(0.25 + rIn * 0.75, 0, 1).toFixed(3);
      squadEls.recommender.style.transform = `translate3d(0, ${((1 - rIn) * 36).toFixed(1)}px, 0)`;
    }
  }

  function updateCombat(enter, travel) {
    if (!combatEls) return;
    if (combatEls.bg) {
      combatEls.bg.style.transform = `translate3d(0, ${((0.5 - travel) * 44).toFixed(1)}px, 0) scale(${(1 + travel * 0.08).toFixed(4)})`;
    }
    const hIn = easeOutCubic(range(enter, 0, 0.58));
    if (combatEls.title) {
      combatEls.title.style.opacity = hIn.toFixed(3);
      combatEls.title.style.transform = `translate3d(0, ${((1 - hIn) * 34).toFixed(1)}px, 0)`;
    }
    if (combatEls.intro) {
      const iIn = easeOutCubic(range(enter, 0.1, 0.66));
      combatEls.intro.style.opacity = iIn.toFixed(3);
      combatEls.intro.style.transform = `translate3d(0, ${((1 - iIn) * 40).toFixed(1)}px, 0)`;
    }
    if (combatEls.panel) {
      const pIn = easeOutCubic(range(enter, 0.18, 0.85));
      const y = (1 - pIn) * 48;
      const rx = (1 - pIn) * 6.5;
      const s = 0.96 + pIn * 0.04;
      combatEls.panel.style.opacity = clamp(0.2 + pIn * 0.8, 0, 1).toFixed(3);
      combatEls.panel.style.transform =
        `perspective(1400px) translate3d(0, ${y.toFixed(1)}px, 0) rotateX(${rx.toFixed(2)}deg) scale(${s.toFixed(4)})`;
    }
  }

  function updateStory(sticky, enter) {
    if (!storyEls) return;
    const p = clamp(sticky * 0.7 + enter * 0.3);
    if (storyEls.archOne) {
      storyEls.archOne.style.transform = `translate3d(0, ${((0.5 - p) * 28).toFixed(1)}px, 0) scale(${(0.98 + p * 0.06).toFixed(4)})`;
    }
    if (storyEls.archTwo) {
      storyEls.archTwo.style.transform = `translate3d(0, ${((0.5 - p) * 52).toFixed(1)}px, 0) scale(${(0.96 + p * 0.1).toFixed(4)})`;
    }
    if (storyEls.lamp) {
      const glow = 0.9 + Math.sin(p * Math.PI) * 0.35;
      storyEls.lamp.style.transform = `translate3d(0, ${((0.5 - p) * 24).toFixed(1)}px, 0) scale(${glow.toFixed(3)})`;
    }
    if (storyEls.smoke) {
      storyEls.smoke.style.transform = `translate3d(${((p - 0.5) * 24).toFixed(1)}px, ${((0.5 - p) * 30).toFixed(1)}px, 0) scale(${(1 + p * 0.12).toFixed(4)})`;
    }
    if (storyEls.sideMark) {
      storyEls.sideMark.style.transform = `translateY(calc(-50% + ${((p - 0.5) * 60).toFixed(1)}px))`;
    }
    storyEls.copyItems.forEach((item, idx) => {
      const start = idx * 0.09;
      const ip = easeOutCubic(range(enter, start, start + 0.48));
      item.style.opacity = clamp(0.15 + ip * 0.85, 0, 1).toFixed(3);
      item.style.transform = `translate3d(0, ${((1 - ip) * 28).toFixed(1)}px, 0)`;
    });
  }

  function updatePilgrimage(enter) {
    if (!pilgrimageEls) return;
    const hIn = easeOutCubic(range(enter, 0, 0.42));
    if (pilgrimageEls.title) {
      pilgrimageEls.title.style.opacity = clamp(0.45 + hIn * 0.55, 0, 1).toFixed(3);
      pilgrimageEls.title.style.transform = `translate3d(0, ${((1 - hIn) * 26).toFixed(1)}px, 0)`;
    }
    if (pilgrimageEls.intro) {
      const iIn = easeOutCubic(range(enter, 0.04, 0.48));
      pilgrimageEls.intro.style.opacity = clamp(0.45 + iIn * 0.55, 0, 1).toFixed(3);
      pilgrimageEls.intro.style.transform = `translate3d(0, ${((1 - iIn) * 30).toFixed(1)}px, 0)`;
    }
    if (pilgrimageEls.shell) {
      const sIn = easeOutCubic(range(enter, 0.06, 0.5));
      pilgrimageEls.shell.style.opacity = clamp(0.55 + sIn * 0.45, 0, 1).toFixed(3);
      pilgrimageEls.shell.style.transform = `translate3d(0, ${((1 - sIn) * 24).toFixed(1)}px, 0)`;
    }
  }

  function updateSignup(enter, travel) {
    if (!signupEls) return;
    if (signupEls.ornament) {
      signupEls.ornament.style.transform = `translate3d(0, ${((0.5 - travel) * 80).toFixed(1)}px, 0) scale(${(0.94 + travel * 0.1).toFixed(4)})`;
    }
    if (signupEls.content) {
      const cIn = easeOutCubic(range(enter, 0, 0.45));
      signupEls.content.style.opacity = clamp(0.6 + cIn * 0.4, 0, 1).toFixed(3);
      signupEls.content.style.transform = `translate3d(0, ${((1 - cIn) * 24).toFixed(1)}px, 0)`;
    }
    if (signupEls.meta) {
      const mIn = easeOutCubic(range(enter, 0.15, 0.65));
      signupEls.meta.style.opacity = clamp(0.55 + mIn * 0.45, 0, 1).toFixed(3);
      signupEls.meta.style.transform = `translate3d(0, ${((1 - mIn) * 18).toFixed(1)}px, 0)`;
    }
  }

  // --- Compute raw scroll targets from cached metrics ---
  function computeTargets() {
    const sy = window.scrollY || window.pageYOffset || 0;
    const vh = metrics.vh;

    state.rail.target = clamp(sy / metrics.maxScroll, 0, 1);

    const heroM = metrics.scenes.get('hero');
    if (heroM) {
      state.hero.target = clamp((sy - heroM.top) / Math.max(heroM.height * 0.9, 1), 0, 1);
    }

    const introM = metrics.scenes.get('intro');
    if (introM) {
      state.intro.target = clamp((sy + vh * 0.94 - introM.top) / Math.min(vh * 0.55, 420), 0, 1);
    }

    const descM = metrics.scenes.get('descent');
    if (descM) {
      const stickySpan = Math.max(descM.height - vh, 1);
      state.descentEnter.target = clamp((sy + vh - descM.top) / vh, 0, 1);
      state.descentSticky.target = clamp((sy - descM.top) / stickySpan, 0, 1);
      state.descentExit.target = clamp((sy - (descM.top + stickySpan)) / vh, 0, 1);
    }

    const worldM = metrics.scenes.get('world');
    if (worldM) {
      state.worldEnter.target = clamp((sy + vh * 0.92 - worldM.top) / Math.min(worldM.height * 0.85, vh * 1.15), 0, 1);
      state.worldTravel.target = clamp((sy + vh - worldM.top) / (worldM.height + vh), 0, 1);
    }

    const squadM = metrics.scenes.get('squad');
    if (squadM) {
      state.squadEnter.target = clamp((sy + vh * 0.92 - squadM.top) / Math.min(vh * 0.85, squadM.height * 0.6), 0, 1);
      state.squadTravel.target = clamp((sy + vh - squadM.top) / (squadM.height + vh), 0, 1);
    }

    const combatM = metrics.scenes.get('combat');
    if (combatM) {
      state.combatEnter.target = clamp((sy + vh * 0.92 - combatM.top) / Math.min(vh * 0.8, combatM.height * 0.72), 0, 1);
      state.combatTravel.target = clamp((sy + vh - combatM.top) / (combatM.height + vh), 0, 1);
    }

    const storyM = metrics.scenes.get('story');
    if (storyM) {
      const storySpan = Math.max(storyM.height - vh, 1);
      state.storySticky.target = clamp((sy - storyM.top) / storySpan, 0, 1);
      state.storyEnter.target = clamp((sy + vh * 0.9 - storyM.top) / Math.min(vh * 0.9, storyM.height * 0.75), 0, 1);
    }

    const pilgM = metrics.scenes.get('pilgrimage');
    if (pilgM) {
      state.pilgrimageEnter.target = clamp((sy + vh * 0.92 - pilgM.top) / Math.min(vh * 0.85, pilgM.height * 0.65), 0, 1);
    }

    const signupM = metrics.scenes.get('signup');
    if (signupM) {
      state.signupEnter.target = clamp((sy + vh * 0.92 - signupM.top) / Math.min(vh * 0.75, signupM.height * 0.75), 0, 1);
      state.signupTravel.target = clamp((sy + vh - signupM.top) / (signupM.height + vh), 0, 1);
    }
  }

  function tick(now) {
    state.rafId = 0;

    if (document.hidden) return;
    const sy = window.scrollY || window.pageYOffset || 0;

    if (state.tier === 'reduced') {
      updateHeader(sy, true);
      updateLoreDock(sy);
      return;
    }

    const dt = state.lastTime ? clamp((now - state.lastTime) / 1000, 0.001, 0.05) : 0.016;
    state.lastTime = now;
    const alpha = 1 - Math.exp(-13 * dt);
    const snap = state.needsSnap;
    state.needsSnap = false;

    updateHeader(sy, snap);
    updateLoreDock(sy);
    computeTargets();

    let moving = false;
    const step = (pair) => {
      const settled = snap || Math.abs(pair.target - pair.cur) < 0.0004;
      if (settled) {
        const changed = pair.cur !== pair.target;
        pair.cur = pair.target;
        return changed || snap;
      }
      pair.cur = lerp(pair.cur, pair.target, alpha);
      moving = true;
      return true;
    };
    const stepMany = (...pairs) => {
      let dirty = false;
      for (const pair of pairs) {
        if (step(pair)) dirty = true;
      }
      return dirty;
    };

    if (step(state.rail)) updateRail(state.rail.cur);

    if (state.tier === 'lite') {
      if (moving) scheduleTick();
      else state.lastTime = 0;
      return;
    }

    const active = state.activeKeys;

    if (step(state.hero) || (snap && active.has('hero'))) updateHero(state.hero.cur);
    if (step(state.intro) || (snap && active.has('intro'))) updateIntro(state.intro.cur);

    const descentDirty = stepMany(state.descentEnter, state.descentSticky, state.descentExit);
    let pointerMoved = false;
    if (descentEls && descentEls.tilt) {
      const pAlpha = 1 - Math.exp(-10 * dt);
      if (Math.abs(state.pointer.tx - state.pointer.x) >= 0.001 || Math.abs(state.pointer.ty - state.pointer.y) >= 0.001) {
        state.pointer.x = lerp(state.pointer.x, state.pointer.tx, pAlpha);
        state.pointer.y = lerp(state.pointer.y, state.pointer.ty, pAlpha);
        descentEls.tilt.style.setProperty('--pointer-x', `${(state.pointer.x * 7.5).toFixed(2)}deg`);
        descentEls.tilt.style.setProperty('--pointer-y', `${(state.pointer.y * -5.5).toFixed(2)}deg`);
        pointerMoved = true;
        moving = true;
      }
    }
    if (descentDirty || pointerMoved || snap) {
      updateDescent(state.descentEnter.cur, state.descentSticky.cur, state.descentExit.cur);
    }

    if (stepMany(state.worldEnter, state.worldTravel) || snap) updateWorld(state.worldEnter.cur, state.worldTravel.cur);
    if (stepMany(state.squadEnter, state.squadTravel) || snap) updateSquad(state.squadEnter.cur, state.squadTravel.cur);
    if (stepMany(state.combatEnter, state.combatTravel) || snap) updateCombat(state.combatEnter.cur, state.combatTravel.cur);
    if (stepMany(state.storySticky, state.storyEnter) || snap) updateStory(state.storySticky.cur, state.storyEnter.cur);
    if (step(state.pilgrimageEnter) || snap) updatePilgrimage(state.pilgrimageEnter.cur);
    if (stepMany(state.signupEnter, state.signupTravel) || snap) updateSignup(state.signupEnter.cur, state.signupTravel.cur);

    if (moving) {
      scheduleTick();
    } else {
      state.lastTime = 0;
    }
  }

  function scheduleTick() {
    if (!state.rafId) {
      state.rafId = window.requestAnimationFrame(tick);
    }
  }

  // --- Lite mode IntersectionObserver reveals ---
  let liteObserver = null;
  const liteTargets = [
    ...(descentEls ? [descentEls.caption, descentEls.monolith, descentEls.cardLeft, descentEls.cardRight] : []),
    ...(worldEls ? worldEls.cards : []),
    ...(squadEls ? [squadEls.viewport, squadEls.recommender] : []),
    ...(combatEls ? [combatEls.panel] : []),
    ...(storyEls ? storyEls.copyItems : []),
  ].filter(Boolean);

  function enableLiteReveals() {
    disableLiteReveals();
    if (!('IntersectionObserver' in window)) {
      liteTargets.forEach((el) => el.classList.add('is-revealed'));
      return;
    }
    liteObserver = new IntersectionObserver((entries, obs) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          obs.unobserve(entry.target);
        }
      }
    }, { threshold: 0.01, rootMargin: '120px 0px 120px 0px' });

    for (const el of liteTargets) {
      el.setAttribute('data-lite-reveal', '');
      liteObserver.observe(el);
    }
  }

  function disableLiteReveals() {
    if (liteObserver) {
      liteObserver.disconnect();
      liteObserver = null;
    }
    for (const el of liteTargets) {
      el.removeAttribute('data-lite-reveal');
      el.classList.remove('is-revealed');
    }
  }

  // --- Tier switching & initialization ---
  function applyTier(nextTier) {
    state.tier = nextTier;
    rootEl.classList.remove('g13-motion-active', 'g13-motion-lite', 'g13-motion-reduced');

    if (state.rafId) {
      window.cancelAnimationFrame(state.rafId);
      state.rafId = 0;
    }

    if (nextTier === 'reduced') {
      rootEl.classList.add('g13-motion-reduced');
      disableLiteReveals();
      resetAllFullStyles();
      measureAll();
      scheduleTick();
      return;
    }

    if (nextTier === 'lite') {
      rootEl.classList.add('g13-motion-lite');
      resetAllFullStyles();
      enableLiteReveals();
      measureAll();
      state.needsSnap = true;
      scheduleTick();
      return;
    }

    rootEl.classList.add('g13-motion-active');
    disableLiteReveals();
    measureAll();
    state.needsSnap = true;
    scheduleTick();
  }

  // --- Observers & event wiring ---
  if ('IntersectionObserver' in window) {
    const activeObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const key = entry.target.dataset.scrollScene;
        if (!key) continue;
        if (entry.isIntersecting) state.activeKeys.add(key);
        else state.activeKeys.delete(key);
      }
    }, { rootMargin: '280px 0px' });
    sceneNodes.forEach((el) => activeObserver.observe(el));
  }

  let resizeRaf = 0;
  function requestMeasure(snap = false) {
    if (resizeRaf) return;
    resizeRaf = window.requestAnimationFrame(() => {
      resizeRaf = 0;
      measureAll();
      if (snap) state.needsSnap = true;
      scheduleTick();
    });
  }

  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(() => requestMeasure(false));
    ro.observe(document.body);
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) scheduleTick();
  });

  if (loreEl) {
    const loreToggleBtn = document.getElementById('loreToggle');
    const loreCloseBtn = document.getElementById('loreClose');
    if (loreToggleBtn) loreToggleBtn.addEventListener('click', () => window.requestAnimationFrame(scheduleTick));
    if (loreCloseBtn) loreCloseBtn.addEventListener('click', () => window.requestAnimationFrame(scheduleTick));
  }

  window.addEventListener('scroll', scheduleTick, { passive: true });
  window.addEventListener('resize', () => {
    const nextTier = resolveTier();
    if (nextTier !== state.tier) applyTier(nextTier);
    else requestMeasure(true);
  }, { passive: true });

  window.addEventListener('load', () => requestMeasure(true), { once: true });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => requestMeasure(false));
  }

  function syncTier() {
    const nextTier = resolveTier();
    if (nextTier !== state.tier) applyTier(nextTier);
  }

  reducedQuery.addEventListener('change', syncTier);
  mobileQuery.addEventListener('change', syncTier);

  // Pointer tilt for sticky 3D monolith (desktop fine pointer only)
  if (descentEls && descentEls.stage && descentEls.tilt) {
    descentEls.stage.addEventListener('pointermove', (event) => {
      if (state.tier !== 'full' || !finePointerQuery.matches || event.pointerType === 'touch') return;
      const rect = descentEls.stage.getBoundingClientRect();
      state.pointer.tx = clamp((event.clientX - rect.left) / (rect.width || 1) - 0.5, -0.5, 0.5) * 2;
      state.pointer.ty = clamp((event.clientY - rect.top) / (rect.height || 1) - 0.5, -0.5, 0.5) * 2;
      scheduleTick();
    }, { passive: true });

    descentEls.stage.addEventListener('pointerleave', () => {
      state.pointer.tx = 0;
      state.pointer.ty = 0;
      scheduleTick();
    }, { passive: true });
  }

  // Slider sync: keep portrait depth and active focus crisp when user navigates carousel
  if (squadEls && squadEls.viewport) {
    squadEls.viewport.addEventListener('g13:slider-change', () => {
      if (state.tier === 'full') scheduleTick();
    });
  }

  // Boot
  applyTier(resolveTier());
})();
