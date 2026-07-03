/* Luna · LH history chart. Hand-rolled responsive SVG:
   area wash + 2px line + ringed markers, surge reference line,
   new/full moon marks, crosshair + tooltip. */

const LHChart = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const DAY = 86400000;

  const C = {
    series: '#9285e6',
    seriesWash: 'rgba(146,133,230,0.10)',
    surface: '#151830',
    grid: '#262a4a',
    axis: '#34385c',
    ink: '#f0effa',
    ink2: '#b9b7d4',
    ink3: '#8a88a6',
    moonlight: '#e8ddb5',
    moonShadow: '#23264a',
  };

  const MARGIN = { top: 34, right: 14, bottom: 26, left: 34 };
  const HEIGHT = 260;

  function el(name, attrs = {}, text) {
    const node = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (text != null) node.textContent = text;
    return node;
  }

  const fmtDay = (d) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const fmtTime = (t) => t;

  /** entries: sorted [{date,time,lh,note}]; domain: {start:Date, end:Date}; threshold: number */
  function render(container, tooltipEl, entries, domain, threshold) {
    container.innerHTML = '';

    if (!entries.length) {
      const empty = document.createElement('p');
      empty.className = 'chart-empty';
      empty.textContent = 'No entries in this range yet — your chart will bloom as you log. 🌙';
      container.appendChild(empty);
      return;
    }

    const width = Math.max(280, container.clientWidth || 320);
    const plotW = width - MARGIN.left - MARGIN.right;
    const plotH = HEIGHT - MARGIN.top - MARGIN.bottom;

    const t0 = domain.start.getTime();
    const t1 = domain.end.getTime();
    const span = Math.max(t1 - t0, DAY);

    const points = entries.map(e => ({
      t: new Date(`${e.date}T${e.time || '12:00'}`).getTime(),
      lh: e.lh,
      entry: e,
    }));

    const maxVal = Math.max(threshold + 5, ...points.map(p => p.lh));
    const yMax = Math.ceil(maxVal / 10) * 10;
    const yStep = yMax > 60 ? 20 : 10;

    const x = (t) => MARGIN.left + ((t - t0) / span) * plotW;
    const y = (v) => MARGIN.top + plotH - (v / yMax) * plotH;

    const svg = el('svg', {
      viewBox: `0 0 ${width} ${HEIGHT}`,
      width, height: HEIGHT,
      role: 'img',
      'aria-label': `LH levels from ${fmtDay(domain.start)} to ${fmtDay(domain.end)}. ${points.length} entries. Use the table view for exact values.`,
    });

    // — horizontal gridlines + y tick labels (hairline, solid, recessive)
    for (let v = 0; v <= yMax; v += yStep) {
      svg.appendChild(el('line', {
        x1: MARGIN.left, x2: width - MARGIN.right, y1: y(v), y2: y(v),
        stroke: v === 0 ? C.axis : C.grid, 'stroke-width': 1,
      }));
      if (v > 0) {
        svg.appendChild(el('text', {
          x: MARGIN.left - 7, y: y(v) + 3.5, 'text-anchor': 'end',
          fill: C.ink3, 'font-size': 10.5, 'font-family': 'inherit',
        }, String(v)));
      }
    }

    // — x tick labels (~4, at clean day boundaries)
    const tickCount = Math.min(4, Math.max(2, Math.round(plotW / 90)));
    for (let i = 0; i <= tickCount; i++) {
      const t = t0 + (span * i) / tickCount;
      const d = new Date(t);
      const anchor = i === 0 ? 'start' : i === tickCount ? 'end' : 'middle';
      svg.appendChild(el('text', {
        x: x(t), y: HEIGHT - 8, 'text-anchor': anchor,
        fill: C.ink3, 'font-size': 10.5, 'font-family': 'inherit',
      }, fmtDay(d)));
    }

    // — moon marks: new/full moons along the top of the plot
    if (span <= 190 * DAY) {
      for (let t = t0; t <= t1; t += DAY) {
        const ev = Lunar.eventOnDay(new Date(t));
        if (!ev) continue;
        const cx = x(t + DAY / 2), cy = MARGIN.top - 16;
        if (ev === 'full') {
          svg.appendChild(el('circle', { cx, cy, r: 4.5, fill: C.moonlight, opacity: 0.85 }));
        } else {
          svg.appendChild(el('circle', {
            cx, cy, r: 4, fill: C.moonShadow,
            stroke: C.ink3, 'stroke-width': 1, 'stroke-dasharray': '2 1.6', opacity: 0.9,
          }));
        }
      }
    }

    // — surge threshold reference line
    if (threshold < yMax) {
      const ty = y(threshold);
      svg.appendChild(el('line', {
        x1: MARGIN.left, x2: width - MARGIN.right, y1: ty, y2: ty,
        stroke: C.ink3, 'stroke-width': 1, 'stroke-dasharray': '5 4', opacity: 0.7,
      }));
      svg.appendChild(el('text', {
        x: width - MARGIN.right, y: ty - 5, 'text-anchor': 'end',
        fill: C.ink2, 'font-size': 10.5, 'font-family': 'inherit',
      }, `surge · ${threshold}`));
    }

    // — area wash + line
    const lineD = points.map((p, i) => `${i ? 'L' : 'M'} ${x(p.t).toFixed(1)} ${y(p.lh).toFixed(1)}`).join(' ');
    if (points.length > 1) {
      const areaD = `${lineD} L ${x(points[points.length - 1].t).toFixed(1)} ${y(0)} L ${x(points[0].t).toFixed(1)} ${y(0)} Z`;
      svg.appendChild(el('path', { d: areaD, fill: C.seriesWash }));
      svg.appendChild(el('path', {
        d: lineD, fill: 'none', stroke: C.series,
        'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
      }));
    }

    // — markers: 2px surface ring under an r=4.5 dot (skip dots on very dense ranges)
    const showDots = points.length <= 45;
    if (showDots) {
      for (const p of points) {
        svg.appendChild(el('circle', { cx: x(p.t), cy: y(p.lh), r: 6.5, fill: C.surface }));
        svg.appendChild(el('circle', { cx: x(p.t), cy: y(p.lh), r: 4.5, fill: C.series }));
      }
    }

    // — direct label on the peak value only
    const peak = points.reduce((a, b) => (b.lh > a.lh ? b : a));
    if (points.length > 1) {
      const px = Math.min(Math.max(x(peak.t), MARGIN.left + 14), width - MARGIN.right - 14);
      svg.appendChild(el('text', {
        x: px, y: y(peak.lh) - 12, 'text-anchor': 'middle',
        fill: C.ink, 'font-size': 12, 'font-weight': 650, 'font-family': 'inherit',
      }, String(peak.lh)));
    }

    // — hover layer: crosshair + highlight dot + tooltip
    const crosshair = el('line', {
      x1: 0, x2: 0, y1: MARGIN.top, y2: MARGIN.top + plotH,
      stroke: C.ink3, 'stroke-width': 1, opacity: 0,
    });
    const hoverRing = el('circle', { r: 8, fill: C.surface, opacity: 0 });
    const hoverDot = el('circle', { r: 5.5, fill: C.series, opacity: 0 });
    svg.appendChild(crosshair);
    svg.appendChild(hoverRing);
    svg.appendChild(hoverDot);

    const overlay = el('rect', {
      x: MARGIN.left, y: 0, width: plotW, height: HEIGHT,
      fill: 'transparent',
    });
    svg.appendChild(overlay);

    function nearest(clientX) {
      const rect = svg.getBoundingClientRect();
      const vx = (clientX - rect.left) * (width / rect.width);   // client px → viewBox units
      const t = t0 + ((vx - MARGIN.left) / plotW) * span;
      let best = points[0];
      for (const p of points) if (Math.abs(p.t - t) < Math.abs(best.t - t)) best = p;
      return best;
    }

    function showHover(clientX, clientY) {
      const p = nearest(clientX);
      const cx = x(p.t), cy = y(p.lh);
      crosshair.setAttribute('x1', cx); crosshair.setAttribute('x2', cx);
      crosshair.setAttribute('opacity', 0.35);
      for (const [n, o] of [[hoverRing, 1], [hoverDot, 1]]) {
        n.setAttribute('cx', cx); n.setAttribute('cy', cy); n.setAttribute('opacity', o);
      }
      const d = new Date(p.t);
      const moon = Lunar.phase(d);
      tooltipEl.innerHTML =
        `<div class="tt-date">${fmtDay(d)} · ${fmtTime(p.entry.time || '')} · ${moon.emoji} ${moon.name}</div>` +
        `<div class="tt-val">${p.lh} <small>mIU/mL</small></div>` +
        (p.entry.note ? `<div class="tt-note">${escapeHtml(p.entry.note)}</div>` : '');
      tooltipEl.hidden = false;
      const tw = tooltipEl.offsetWidth, th = tooltipEl.offsetHeight;
      let left = clientX + 14, top = clientY - th - 12;
      if (left + tw > window.innerWidth - 8) left = clientX - tw - 14;
      if (top < 8) top = clientY + 16;
      tooltipEl.style.left = `${left}px`;
      tooltipEl.style.top = `${top}px`;
    }

    function hideHover() {
      crosshair.setAttribute('opacity', 0);
      hoverRing.setAttribute('opacity', 0);
      hoverDot.setAttribute('opacity', 0);
      tooltipEl.hidden = true;
    }

    overlay.addEventListener('pointermove', (e) => showHover(e.clientX, e.clientY));
    overlay.addEventListener('pointerdown', (e) => showHover(e.clientX, e.clientY));
    overlay.addEventListener('pointerleave', hideHover);

    container.appendChild(svg);
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (ch) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
    ));
  }

  return { render };
})();
