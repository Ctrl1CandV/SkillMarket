/* frontend-craft Kit · 零依赖出版级 SVG 图表积木 (v2.0.0)
 * 特点：
 *  1) 全部按容器真实像素宽度绘制（不靠 viewBox 等比硬缩），保证手机端 SVG 字号永不小于 12px；
 *  2) 自动配齐坐标留白、预警虚线、末端直标与悬停准星，弱模型直接拷函数填数据即可出出版级图表；
 *  3) 全部颜色读取 CSS 变量，自动兼容浅色与暗色主题。
 */

export function renderLineChart(container, opts) {
  const {
    labels = [],
    series = [], // [{ id, name, color, values: number[], dashed?: boolean, active?: boolean }]
    yMin = 0,
    yMax = 100,
    unit = '%',
    threshold = null, // { value: 75, label: '目标预警线 75%', color: '#b42318' }
    height = 290,
    onHover = null
  } = opts;

  function draw() {
    const W = Math.max(280, Math.round(container.clientWidth || 640));
    const compact = W < 520;
    const maxEndChars = series.reduce((m, s) => Math.max(m, (`${s.name} 100.0${unit}`).length), 8);
    const rightPad = compact ? 18 : Math.min(180, Math.max(128, Math.round(maxEndChars * 9.5)));
    const pad = { top: 20, right: rightPad, bottom: 34, left: compact ? 42 : 52 };
    const H = height;
    const iw = W - pad.left - pad.right;
    const ih = H - pad.top - pad.bottom;
    const xAt = (i) => pad.left + (labels.length > 1 ? (i / (labels.length - 1)) * iw : iw / 2);
    const yAt = (v) => pad.top + ih - ((Math.max(yMin, Math.min(yMax, v)) - yMin) / Math.max(1e-6, yMax - yMin)) * ih;

    const ticks = 4;
    let gridHtml = '';
    for (let k = 0; k <= ticks; k++) {
      const val = yMin + ((yMax - yMin) * k) / ticks;
      const y = yAt(val);
      gridHtml += `<line x1="${pad.left}" y1="${y}" x2="${W - pad.right}" y2="${y}" stroke="var(--fc-line)" stroke-width="1"/>`;
      gridHtml += `<text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" font-size="12" fill="var(--fc-ink-2)">${Math.round(val)}${unit}</text>`;
    }

    const xStep = compact ? Math.ceil(labels.length / 4) : Math.ceil(labels.length / 8);
    let xAxisHtml = '';
    labels.forEach((lb, i) => {
      if (i % xStep === 0 || i === labels.length - 1) {
        xAxisHtml += `<text x="${xAt(i)}" y="${H - 10}" text-anchor="middle" font-size="12" fill="var(--fc-ink-2)">${lb}</text>`;
      }
    });

    let thrHtml = '';
    if (threshold && threshold.value >= yMin && threshold.value <= yMax) {
      const ty = yAt(threshold.value);
      thrHtml = `<line x1="${pad.left}" y1="${ty}" x2="${W - pad.right}" y2="${ty}" stroke="${threshold.color || 'var(--fc-danger)'}" stroke-width="1.5" stroke-dasharray="5 4"/>
        <text x="${W - pad.right - 4}" y="${ty - 6}" text-anchor="end" font-size="12" font-weight="600" fill="${threshold.color || 'var(--fc-danger)'}">${threshold.label}</text>`;
    }

    let linesHtml = '';
    const endLabels = [];
    series.forEach((s) => {
      const pts = s.values.map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(' ');
      const sw = s.active === false ? 1.4 : 2.4;
      const op = s.active === false ? 0.28 : 1;
      linesHtml += `<polyline fill="none" stroke="${s.color}" stroke-width="${sw}" opacity="${op}" ${s.dashed ? 'stroke-dasharray="4 4"' : ''} stroke-linejoin="round" stroke-linecap="round" points="${pts}"/>`;
      const lastI = s.values.length - 1;
      if (lastI >= 0 && s.active !== false) {
        const lx = xAt(lastI), ly = yAt(s.values[lastI]);
        linesHtml += `<circle cx="${lx}" cy="${ly}" r="4" fill="var(--fc-surface)" stroke="${s.color}" stroke-width="2.2"/>`;
        if (!compact) endLabels.push({ y: ly, text: `${s.name} ${s.values[lastI]}${unit}`, color: s.color });
      }
    });

    // De-overlap right-side direct labels
    endLabels.sort((a, b) => a.y - b.y);
    for (let i = 1; i < endLabels.length; i++) {
      if (endLabels[i].y - endLabels[i - 1].y < 16) endLabels[i].y = endLabels[i - 1].y + 16;
    }
    const endHtml = endLabels.map((e) => `<text x="${W - pad.right + 8}" y="${e.y + 4}" font-size="12" font-weight="600" fill="${e.color}">${e.text}</text>`).join('');

    container.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="多序列趋势对比图" style="display:block;max-width:100%;font-family:var(--fc-font-mono)">
      ${gridHtml}${xAxisHtml}${thrHtml}${linesHtml}${endHtml}
      <line class="fc-cross" x1="0" y1="${pad.top}" x2="0" y2="${H - pad.bottom}" stroke="var(--fc-ink-3)" stroke-width="1" stroke-dasharray="3 3" visibility="hidden"/>
      <rect class="fc-hit" x="${pad.left}" y="${pad.top}" width="${iw}" height="${ih}" fill="transparent" style="cursor:crosshair"/>
    </svg>`;

    const hit = container.querySelector('.fc-hit');
    const cross = container.querySelector('.fc-cross');
    if (hit && labels.length > 1) {
      hit.addEventListener('pointermove', (ev) => {
        const rect = hit.getBoundingClientRect();
        const frac = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
        const idx = Math.round(frac * (labels.length - 1));
        const cx = xAt(idx);
        cross.setAttribute('x1', cx); cross.setAttribute('x2', cx); cross.setAttribute('visibility', 'visible');
        if (onHover) onHover(idx, labels[idx]);
      });
      hit.addEventListener('pointerleave', () => {
        cross.setAttribute('visibility', 'hidden');
        if (onHover) onHover(-1, null);
      });
    }
  }

  draw();
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => draw());
    ro.observe(container);
    return () => ro.disconnect();
  }
  return () => {};
}

export function renderBulletBars(container, items) {
  // items: [{ name, meta, value, target, max, statusColor, display }]
  container.innerHTML = items.map((it) => {
    const pct = Math.max(0, Math.min(100, (it.value / (it.max || 100)) * 100));
    const tPct = it.target != null ? Math.max(0, Math.min(100, (it.target / (it.max || 100)) * 100)) : null;
    return `<div style="display:grid;gap:0.35rem;padding:0.75rem 0;border-bottom:1px solid var(--fc-line)">
      <div style="display:flex;justify-content:space-between;align-items:baseline;gap:0.75rem;flex-wrap:wrap">
        <div><strong style="font-size:0.9rem">${it.name}</strong> <span style="font-size:0.8rem;color:var(--fc-ink-2);margin-left:0.4rem">${it.meta || ''}</span></div>
        <strong class="fc-num" style="font-size:0.95rem;color:${it.statusColor || 'var(--fc-ink)'}">${it.display}</strong>
      </div>
      <div style="position:relative;height:0.65rem;border-radius:99px;background:var(--fc-surface-sub);overflow:visible">
        <div style="height:100%;width:${pct.toFixed(1)}%;border-radius:99px;background:${it.statusColor || 'var(--fc-accent)'};transition:width 0.3s var(--fc-ease)"></div>
        ${tPct != null ? `<span title="目标预警线 ${it.target}%" style="position:absolute;left:${tPct.toFixed(1)}%;top:-3px;bottom:-3px;width:2px;background:var(--fc-danger)"></span>` : ''}
      </div>
    </div>`;
  }).join('');
}

export function renderStackedBar(container, segments) {
  // segments: [{ label, value, color, detail }]
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  container.innerHTML = `
    <div style="display:flex;height:0.95rem;border-radius:0.45rem;overflow:hidden;gap:2px;background:var(--fc-surface-sub)">
      ${segments.map((s) => `<div style="width:${((s.value / total) * 100).toFixed(2)}%;background:${s.color};transition:width 0.3s var(--fc-ease)" title="${s.label}: ${s.detail || s.value}"></div>`).join('')}
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:0.75rem 1.25rem;margin-top:0.75rem;font-size:0.82rem;color:var(--fc-ink-2)">
      ${segments.map((s) => `<span style="display:inline-flex;align-items:center;gap:0.4rem"><i style="width:0.65rem;height:0.65rem;border-radius:2px;background:${s.color};display:inline-block"></i>${s.label} <strong class="fc-num" style="color:var(--fc-ink)">${s.detail || ((s.value / total) * 100).toFixed(1) + '%'}</strong></span>`).join('')}
    </div>`;
}
