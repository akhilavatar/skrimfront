// Reaction set v2 reuses the existing effects under the new names.
// Giggles, Feels, Clap and Nope have their own effects (below).
const EFFECT_FOR: Record<string, string> = { lovii: 'vibe', omg: 'nova', mad: 'blaze' };

/** Keyframes for the newer effects (separate block so it's added once). */
function ensureV2Keyframes(): void {
  if (document.getElementById('skrim-reaction-keyframes-v2')) return;
  const el = document.createElement('style');
  el.id = 'skrim-reaction-keyframes-v2';
  el.innerHTML = `
    @keyframes giggleBounce {
      0%   { transform: translate(-50%, 0) scale(0.4) rotate(0deg); opacity: 0; }
      15%  { transform: translate(-50%, -40px) scale(1.15) rotate(-14deg); opacity: 1; }
      30%  { transform: translate(-50%, -10px) scale(1) rotate(12deg); }
      45%  { transform: translate(-50%, -55px) scale(1.1) rotate(-12deg); }
      60%  { transform: translate(-50%, -25px) scale(1) rotate(10deg); }
      75%  { transform: translate(-50%, -70px) scale(1.05) rotate(-8deg); opacity: 1; }
      100% { transform: translate(-50%, -110px) scale(0.8) rotate(0deg); opacity: 0; }
    }
    @keyframes tearFall {
      0%   { transform: translate(-50%, -20px) scale(0.6); opacity: 0; }
      15%  { transform: translate(-50%, 0) scale(1); opacity: 1; }
      70%  { opacity: 1; }
      100% { transform: translate(-50%, 220px) scale(0.85); opacity: 0; }
    }
    @keyframes clapPop {
      0%   { transform: translate(-50%, -50%) scale(0.2) rotate(-10deg); opacity: 0; }
      25%  { transform: translate(-50%, -50%) scale(1.5) rotate(8deg); opacity: 1; }
      40%  { transform: translate(-50%, -50%) scale(1.1) rotate(-6deg); }
      55%  { transform: translate(-50%, -50%) scale(1.4) rotate(6deg); }
      80%  { transform: translate(-50%, -50%) scale(1.2) rotate(0deg); opacity: 1; }
      100% { transform: translate(-50%, -50%) scale(1.6); opacity: 0; }
    }
    @keyframes nopeShake {
      0%   { transform: translate(-50%, -50%) scale(0.3); opacity: 0; }
      15%  { transform: translate(-50%, -50%) scale(1.3); opacity: 1; }
      25%  { transform: translate(calc(-50% - 22px), -50%) scale(1.2) rotate(-8deg); }
      35%  { transform: translate(calc(-50% + 22px), -50%) scale(1.2) rotate(8deg); }
      45%  { transform: translate(calc(-50% - 18px), -50%) scale(1.2) rotate(-6deg); }
      55%  { transform: translate(calc(-50% + 18px), -50%) scale(1.2) rotate(6deg); }
      65%  { transform: translate(-50%, -50%) scale(1.2) rotate(0deg); opacity: 1; }
      100% { transform: translate(-50%, -30%) scale(0.9); opacity: 0; }
    }
    @keyframes clapSpark {
      0%   { transform: translate(-50%, -50%) scale(0.3); opacity: 1; }
      100% { transform: translate(calc(-50% + var(--tx)), calc(-50% + var(--ty))) scale(1); opacity: 0; }
    }
  `;
  document.head.appendChild(el);
}

export function triggerReactionAnimation(container: HTMLElement, reactionTypeIn: string, emoji: string) {
  if (!container) return;
  const reactionType = EFFECT_FOR[reactionTypeIn] || reactionTypeIn;
  
  // ensure container has position relative and overflow hidden if not already
  const style = window.getComputedStyle(container);
  if (style.position === 'static') {
    container.style.position = 'relative';
  }
  container.style.overflow = 'hidden';

  const createParticle = () => {
    const particle = document.createElement('div');
    particle.style.cssText = `
      position: absolute;
      bottom: 0;
      left: ${Math.random() * 80 + 10}%;
      font-size: ${Math.random() * 16 + 30}px;
      pointer-events: none;
      z-index: 10;
      user-select: none;
    `;
    particle.textContent = emoji;
    container.appendChild(particle);
    return particle;
  };

  const wobble = () => `${Math.random() * 30 - 15}deg`;

  // Inject keyframes globally if not present
  if (!document.getElementById('skrim-reaction-keyframes')) {
    const styleEl = document.createElement('style');
    styleEl.id = 'skrim-reaction-keyframes';
    styleEl.innerHTML = `
      @keyframes floatUp {
        0% { transform: translateY(0) rotate(0deg) scale(1); opacity: 1; }
        50% { transform: translateY(-300%) rotate(var(--wobble)) scale(1.1); opacity: 1; }
        100% { transform: translateY(-600%) rotate(calc(var(--wobble) * 2)) scale(0.7); opacity: 0; }
      }
      @keyframes floatUpFast {
        0% { transform: translateY(0) rotate(0deg) scale(1); opacity: 1; }
        100% { transform: translateY(-800%) rotate(0deg) scale(0.8); opacity: 0; }
      }
      @keyframes flyOutward {
        0% { transform: translate(-50%, -50%) rotate(0deg) scale(0.5); opacity: 1; }
        100% { transform: translate(var(--tx), var(--ty)) rotate(var(--wobble)) scale(1.2); opacity: 0; }
      }
      @keyframes shootStraightUp {
        0% { transform: translate(-50%, 0) scale(1); opacity: 1; bottom: 0; }
        80% { transform: translate(-50%, -100%) scale(1.5); opacity: 1; bottom: 100%; top: auto; }
        100% { transform: translate(-50%, -120%) scale(2); opacity: 0; bottom: 100%; top: auto; }
      }
      @keyframes explodeParticle {
        0% { transform: translate(-50%, -50%) scale(0); opacity: 1; top: 10%; left: 50%; }
        100% { transform: translate(calc(-50% + var(--tx)), calc(-50% + var(--ty))) scale(1); opacity: 0; top: 10%; left: 50%; }
      }
      @keyframes moveCenterFromSide {
        0% { transform: translate(var(--startX), 0) scale(1); opacity: 0; bottom: 50%; }
        20% { opacity: 1; }
        80% { transform: translate(0, 0) scale(1.2); opacity: 1; bottom: 50%; left: 50%; }
        100% { transform: translate(0, -20px) scale(0.8); opacity: 0; bottom: 50%; left: 50%; }
      }
      @keyframes ghostlyFade {
        0% { transform: translate(-50%, -50%) scale(0.8); opacity: 0; left: var(--rx); bottom: var(--ry); }
        30% { transform: translate(-50%, calc(-50% - 20px)) scale(1.1); opacity: 0.8; }
        70% { transform: translate(-50%, calc(-50% - 40px)) scale(1.1); opacity: 0.8; }
        100% { transform: translate(-50%, calc(-50% - 60px)) scale(0.9); opacity: 0; }
      }
      @keyframes fallDownCenter {
        0% { transform: translate(-50%, -50%) scale(1.5) rotate(0deg); opacity: 0; left: 50%; top: 30%; }
        20% { transform: translate(-50%, -50%) scale(2) rotate(-5deg); opacity: 1; top: 30%; }
        40% { transform: translate(-50%, -50%) scale(2) rotate(5deg); opacity: 1; top: 30%; }
        100% { transform: translate(-50%, 150%) scale(1.5) rotate(-10deg); opacity: 0; top: 30%; }
      }
      @keyframes waveHorizontal {
        0% { transform: translate(-50%, 0) scale(1); opacity: 0; left: -10%; bottom: 30%; }
        10% { opacity: 1; }
        90% { opacity: 1; }
        100% { transform: translate(-50%, calc(sin(var(--time)) * 50px)) scale(1); opacity: 0; left: 110%; bottom: 30%; }
      }
    `;
    document.head.appendChild(styleEl);
  }

  const addOverlay = (color: string, duration: number) => {
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position: absolute;
      inset: 0;
      background: ${color};
      pointer-events: none;
      z-index: 5;
      opacity: 1;
      transition: opacity ${duration}ms ease-out;
    `;
    container.appendChild(overlay);
    setTimeout(() => {
      overlay.style.opacity = '0';
      setTimeout(() => overlay.remove(), duration);
    }, 50);
  };

  if (reactionType === 'pulse') {
    // 5x ⚡ Zigzag upward
    container.style.boxShadow = 'inset 0 0 40px rgba(176,38,255,0.5)';
    addOverlay('rgba(176,38,255,0.15)', 200);
    setTimeout(() => { container.style.boxShadow = 'none'; }, 300);

    const delays = [0, 100, 200, 300, 400];
    delays.forEach(delay => {
      setTimeout(() => {
        const p = createParticle();
        p.style.setProperty('--wobble', wobble());
        p.style.animation = 'floatUp 1200ms ease-out forwards';
        setTimeout(() => p.remove(), 1200);
      }, delay);
    });
  } 
  else if (reactionType === 'blaze') {
    // 5x 🔥 Straight up fast
    addOverlay('rgba(255,107,0,0.15)', 400);
    const delays = [0, 80, 160, 240, 320];
    delays.forEach(delay => {
      setTimeout(() => {
        const p = createParticle();
        p.style.animation = 'floatUpFast 800ms ease-in forwards';
        setTimeout(() => p.remove(), 800);
      }, delay);
    });
  }
  else if (reactionType === 'vibe') {
    // 5x 💜 Float outward from center
    addOverlay('rgba(204,68,255,0.1)', 400);
    for (let i = 0; i < 5; i++) {
        const p = createParticle();
        p.style.left = '50%';
        p.style.bottom = '50%';
        p.style.setProperty('--tx', `${Math.random() * 200 - 100}px`);
        p.style.setProperty('--ty', `${Math.random() * 200 - 100}px`);
        p.style.setProperty('--wobble', wobble());
        p.style.animation = 'flyOutward 1000ms ease-out forwards';
        setTimeout(() => p.remove(), 1000);
    }
  }
  else if (reactionType === 'nova') {
    // 1x 🚀 Shoots straight up fast, then ✨
    addOverlay('rgba(255,255,255,0.2)', 200);
    const rocket = document.createElement('div');
    rocket.style.cssText = `
      position: absolute;
      left: 50%;
      bottom: 0;
      font-size: 50px;
      pointer-events: none;
      z-index: 10;
      animation: shootStraightUp 600ms ease-in forwards;
    `;
    rocket.textContent = emoji;
    container.appendChild(rocket);
    
    setTimeout(() => {
      rocket.remove();
      addOverlay('rgba(255,255,255,0.4)', 200);
      for(let i=0; i<8; i++) {
        const spark = document.createElement('div');
        spark.style.cssText = `
          position: absolute;
          font-size: 20px;
          pointer-events: none;
          z-index: 10;
          animation: explodeParticle 600ms ease-out forwards;
        `;
        spark.style.setProperty('--tx', `${Math.random() * 200 - 100}px`);
        spark.style.setProperty('--ty', `${Math.random() * 200 - 100}px`);
        spark.textContent = '✨';
        container.appendChild(spark);
        setTimeout(() => spark.remove(), 600);
      }
    }, 500);
  }
  else if (reactionType === 'slay') {
    // 4x 😤 from both sides toward center
    for(let i=0; i<4; i++) {
      setTimeout(() => {
        const p = createParticle();
        const fromLeft = i % 2 === 0;
        p.style.setProperty('--startX', fromLeft ? '-100vw' : '100vw');
        p.style.animation = 'moveCenterFromSide 800ms ease-out forwards';
        setTimeout(() => p.remove(), 800);
      }, i * 150);
    }
  }
  else if (reactionType === 'haunt') {
    // 5x 👻 ghostly fade
    for(let i=0; i<5; i++) {
      setTimeout(() => {
        const p = createParticle();
        p.style.setProperty('--rx', `${Math.random() * 80 + 10}%`);
        p.style.setProperty('--ry', `${Math.random() * 60 + 20}%`);
        p.style.animation = 'ghostlyFade 2000ms ease-in-out forwards';
        setTimeout(() => p.remove(), 2000);
      }, i * 300);
    }
  }
  else if (reactionType === 'dead') {
    // 3x 💀 fall down
    container.style.transition = 'transform 0.1s';
    container.style.transform = 'translateX(-2px)';
    setTimeout(() => container.style.transform = 'translateX(2px)', 50);
    setTimeout(() => container.style.transform = 'translateX(0)', 100);

    for(let i=0; i<3; i++) {
      setTimeout(() => {
        const p = createParticle();
        p.style.animation = 'fallDownCenter 1500ms ease-in forwards';
        setTimeout(() => p.remove(), 1500);
      }, i * 200);
    }
  }
  else if (reactionType === 'wave') {
    // 5x 🌊 move horizontally
    addOverlay('rgba(0,240,255,0.15)', 800);
    for(let i=0; i<5; i++) {
      setTimeout(() => {
        const p = createParticle();
        p.style.animation = 'waveHorizontal 2000ms linear forwards';
        setTimeout(() => p.remove(), 2000);
      }, i * 200);
    }
  }
  else if (reactionType === 'giggles') {
    // 😂 bounce and wiggle like laughing, a few at once
    ensureV2Keyframes();
    addOverlay('rgba(255,200,61,0.15)', 400);
    [18, 50, 82].forEach((left, i) => {
      setTimeout(() => {
        const p = createParticle();
        p.style.left = `${left}%`;
        p.style.bottom = '18%';
        p.style.animation = `giggleBounce ${1300 + i * 120}ms ease-out forwards`;
        setTimeout(() => p.remove(), 1300 + i * 120);
      }, i * 140);
    });
  }
  else if (reactionType === 'feels') {
    // 😢 fall slowly from the top like tears
    ensureV2Keyframes();
    addOverlay('rgba(111,168,255,0.14)', 900);
    for (let i = 0; i < 5; i++) {
      setTimeout(() => {
        const p = createParticle();
        p.style.bottom = 'auto';
        p.style.top = '6%';
        p.style.left = `${15 + i * 17 + (Math.random() * 6 - 3)}%`;
        p.style.animation = 'tearFall 1700ms cubic-bezier(.45,.05,.55,.95) forwards';
        setTimeout(() => p.remove(), 1700);
      }, i * 160);
    }
  }
  else if (reactionType === 'clap') {
    // 👏 one big clap pops in the middle, with a ring of sparkles
    ensureV2Keyframes();
    addOverlay('rgba(0,217,163,0.15)', 450);
    const clap = document.createElement('div');
    clap.style.cssText = 'position:absolute;left:50%;top:50%;font-size:64px;pointer-events:none;z-index:10;user-select:none;animation:clapPop 1100ms ease-out forwards;';
    clap.textContent = emoji;
    container.appendChild(clap);
    setTimeout(() => clap.remove(), 1100);
    setTimeout(() => {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const s2 = document.createElement('div');
        s2.style.cssText = 'position:absolute;left:50%;top:50%;font-size:18px;pointer-events:none;z-index:10;animation:clapSpark 650ms ease-out forwards;';
        s2.style.setProperty('--tx', `${Math.cos(a) * 90}px`);
        s2.style.setProperty('--ty', `${Math.sin(a) * 90}px`);
        s2.textContent = '✨';
        container.appendChild(s2);
        setTimeout(() => s2.remove(), 650);
      }
    }, 260);
  }
  else if (reactionType === 'nope') {
    // 🙅 one big "no" in the middle that shakes side to side
    ensureV2Keyframes();
    addOverlay('rgba(160,164,184,0.18)', 500);
    const no = document.createElement('div');
    no.style.cssText = 'position:absolute;left:50%;top:50%;font-size:60px;pointer-events:none;z-index:10;user-select:none;animation:nopeShake 1200ms ease-out forwards;';
    no.textContent = emoji;
    container.appendChild(no);
    setTimeout(() => no.remove(), 1200);
  }
  else {
    // Fallback simple upward float
    const delays = [0, 100, 200, 300, 400];
    delays.forEach(delay => {
      setTimeout(() => {
        const p = createParticle();
        p.style.setProperty('--wobble', wobble());
        p.style.animation = 'floatUp 1200ms ease-out forwards';
        setTimeout(() => p.remove(), 1200);
      }, delay);
    });
  }
}
