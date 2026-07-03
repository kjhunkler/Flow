/* Luna · lunar phase engine
   Phase age is computed from a reference new moon (2000-01-06 18:14 UTC)
   and the mean synodic month. Accurate to within a few hours — plenty for
   showing phases and icons. */

const Lunar = (() => {
  const SYNODIC = 29.53058867;                       // days
  const EPOCH = Date.UTC(2000, 0, 6, 18, 14);        // reference new moon
  const DAY = 86400000;

  /** Days since the last new moon, in [0, SYNODIC). */
  function age(date) {
    const d = ((date.getTime() - EPOCH) / DAY) % SYNODIC;
    return d < 0 ? d + SYNODIC : d;
  }

  /** Phase fraction in [0, 1): 0 = new, 0.25 = first quarter, 0.5 = full. */
  function fraction(date) {
    return age(date) / SYNODIC;
  }

  /** Fraction of the disc that is lit, 0..1. */
  function illumination(date) {
    return (1 - Math.cos(2 * Math.PI * fraction(date))) / 2;
  }

  const PHASES = [
    { limit: 1.0,   name: 'New Moon',        emoji: '🌑' },
    { limit: 6.38,  name: 'Waxing Crescent', emoji: '🌒' },
    { limit: 8.38,  name: 'First Quarter',   emoji: '🌓' },
    { limit: 13.77, name: 'Waxing Gibbous',  emoji: '🌔' },
    { limit: 15.77, name: 'Full Moon',       emoji: '🌕' },
    { limit: 21.15, name: 'Waning Gibbous',  emoji: '🌖' },
    { limit: 23.15, name: 'Last Quarter',    emoji: '🌗' },
    { limit: 28.53, name: 'Waning Crescent', emoji: '🌘' },
    { limit: 99,    name: 'New Moon',        emoji: '🌑' },
  ];

  function phase(date) {
    const a = age(date);
    const p = PHASES.find(ph => a < ph.limit);
    return {
      age: a,
      fraction: fraction(date),
      illumination: illumination(date),
      name: p.name,
      emoji: p.emoji,
    };
  }

  /** Next date the moon reaches the given fraction (0 = new, 0.5 = full). */
  function nextPhaseDate(date, targetFraction) {
    let delta = (targetFraction - fraction(date)) * SYNODIC;
    if (delta <= 0.02) delta += SYNODIC;
    return new Date(date.getTime() + delta * DAY);
  }

  /** 'new' | 'full' | null — whether this calendar day contains that moon event. */
  function eventOnDay(date) {
    const start = new Date(date); start.setHours(0, 0, 0, 0);
    const a0 = age(start);
    const a1 = a0 + 1;                             // age one day later
    if (a1 >= SYNODIC) return 'new';               // age wraps → new moon today
    if (a0 <= SYNODIC / 2 && a1 > SYNODIC / 2) return 'full';
    return null;
  }

  /** SVG markup for the moon at a given phase fraction. */
  function svg(frac, size, opts = {}) {
    const lit = opts.lit || '#e8ddb5';
    const shadow = opts.shadow || '#23264a';
    const c = size / 2;
    const r = size / 2 - Math.max(1, size * 0.03);
    const k = Math.cos(2 * Math.PI * frac);        // +1 new … -1 full
    const rx = Math.abs(k) * r;
    const waxing = frac < 0.5;

    let litPath;
    if (Math.abs(k) > 0.995 && (frac < 0.02 || frac > 0.98)) {
      litPath = '';                                 // effectively new — no lit region
    } else if (k < -0.995) {
      litPath = `M ${c} ${c - r} A ${r} ${r} 0 1 1 ${c} ${c + r} A ${r} ${r} 0 1 1 ${c} ${c - r} Z`;
    } else if (waxing) {
      // limb down the right side, terminator back up
      const termSweep = k > 0 ? 0 : 1;
      litPath = `M ${c} ${c - r} A ${r} ${r} 0 0 1 ${c} ${c + r} A ${rx} ${r} 0 0 ${termSweep} ${c} ${c - r} Z`;
    } else {
      // limb down the left side, terminator back up
      const termSweep = k > 0 ? 1 : 0;
      litPath = `M ${c} ${c - r} A ${r} ${r} 0 0 0 ${c} ${c + r} A ${rx} ${r} 0 0 ${termSweep} ${c} ${c - r} Z`;
    }

    return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="Moon phase">
      <circle cx="${c}" cy="${c}" r="${r}" fill="${shadow}"/>
      ${litPath ? `<path d="${litPath}" fill="${lit}"/>` : ''}
      <circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="rgba(240,239,250,0.14)" stroke-width="1"/>
    </svg>`;
  }

  return { age, fraction, illumination, phase, nextPhaseDate, eventOnDay, svg, SYNODIC };
})();
