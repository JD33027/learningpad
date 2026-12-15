/**
 * LearningPad GH — Mathematical & Science Vector Diagram Engine
 * Renders exact WAEC/BECE/WASSCE-style SVG diagrams for Browser, PDF Print,
 * and converts them cleanly to high-DPI PNG bytes for Microsoft Word (.docx) ImageRun embedding!
 */

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function wrapSvg(inner, width = 360, height = 220, caption = '') {
  const totalH = caption ? height + 24 : height;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${totalH}" viewBox="0 0 ${width} ${totalH}" style="background:#ffffff;font-family:Arial,Helvetica,sans-serif;">
    <rect x="0.5" y="0.5" width="${width - 1}" height="${totalH - 1}" rx="6" fill="#ffffff" stroke="#cbd5e1" stroke-width="1" />
    ${inner}
    ${
      caption
        ? `<text x="${width / 2}" y="${height + 16}" text-anchor="middle" font-size="11" font-style="italic" fill="#475569">${esc(caption)}</text>`
        : ''
    }
  </svg>`;
}

function drawBearingSvg(spec) {
  const legs = Array.isArray(spec.legs) && spec.legs.length > 0
    ? spec.legs.slice(0, 3)
    : [
        { distance: 12, unit: 'km', bearingDeg: 315, label: '12 km' },
        { distance: 8, unit: 'km', bearingDeg: 45, label: '8 km' },
      ];

  // Compute true mathematical points (0° = North/+Y, clockwise)
  const pts = [{ x: 0, y: 0, name: spec.startLabel || 'A' }];
  const names = ['A', 'B', 'C', 'D'];
  legs.forEach((leg, i) => {
    const prev = pts[pts.length - 1];
    const dist = Math.max(1, Number(String(leg.distance).replace(/[^0-9.]/g, '')) || 10);
    const deg = Number(leg.bearingDeg) || 0;
    const rad = (deg * Math.PI) / 180;
    pts.push({
      x: prev.x + dist * Math.sin(rad),
      y: prev.y + dist * Math.cos(rad),
      name: leg.endLabel || names[i + 1] || `P${i + 1}`,
      bearingDeg: deg,
      label: leg.label || `${dist} ${leg.unit || 'km'}`,
    });
  });

  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const W = 380;
  const H = 230;
  const pad = 46;
  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const scale = Math.min((W - pad * 2) / spanX, (H - pad * 2) / spanY);

  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const toScreen = (p) => ({
    sx: W / 2 + (p.x - cx) * scale,
    sy: H / 2 - (p.y - cy) * scale,
    name: p.name,
    bearingDeg: p.bearingDeg,
    label: p.label,
  });

  const spts = pts.map(toScreen);
  let inner = `
    <defs>
      <marker id="lpArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="#0f172a" />
      </marker>
    </defs>
  `;

  // Draw North lines at each origin/turning point
  spts.slice(0, spts.length - 1).forEach((p) => {
    inner += `
      <line x1="${p.sx.toFixed(1)}" y1="${(p.sy + 18).toFixed(1)}" x2="${p.sx.toFixed(1)}" y2="${(p.sy - 34).toFixed(1)}" stroke="#64748b" stroke-width="1" stroke-dasharray="3,3" />
      <text x="${p.sx.toFixed(1)}" y="${(p.sy - 37).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="bold" fill="#0f766e">N</text>
    `;
  });

  // Draw dashed resultant line if 2+ legs
  if (spts.length >= 3) {
    const first = spts[0];
    const last = spts[spts.length - 1];
    inner += `<line x1="${first.sx.toFixed(1)}" y1="${first.sy.toFixed(1)}" x2="${last.sx.toFixed(1)}" y2="${last.sy.toFixed(1)}" stroke="#2563eb" stroke-width="1.4" stroke-dasharray="5,4" />`;
  }

  // Draw legs with arrowheads & labels
  for (let i = 0; i < spts.length - 1; i++) {
    const p1 = spts[i];
    const p2 = spts[i + 1];
    const mx = (p1.sx + p2.sx) / 2;
    const my = (p1.sy + p2.sy) / 2;
    const degStr = `${String(Math.round(p2.bearingDeg)).padStart(3, '0')}°`;

    inner += `
      <line x1="${p1.sx.toFixed(1)}" y1="${p1.sy.toFixed(1)}" x2="${p2.sx.toFixed(1)}" y2="${p2.sy.toFixed(1)}" stroke="#0f172a" stroke-width="2" marker-end="url(#lpArrow)" />
      <rect x="${(mx - 28).toFixed(1)}" y="${(my - 14).toFixed(1)}" width="56" height="16" rx="3" fill="#ffffff" fill-opacity="0.92" />
      <text x="${mx.toFixed(1)}" y="${(my - 2).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="bold" fill="#0f172a">${esc(p2.label)}</text>
      <text x="${(p1.sx + 12).toFixed(1)}" y="${(p1.sy - 14).toFixed(1)}" font-size="9.5" font-weight="bold" fill="#b45309">${degStr}</text>
    `;
  }

  // Draw points & vertex labels
  spts.forEach((p) => {
    inner += `
      <circle cx="${p.sx.toFixed(1)}" cy="${p.sy.toFixed(1)}" r="3.5" fill="#0f766e" />
      <text x="${(p.sx - 10).toFixed(1)}" y="${(p.sy + 14).toFixed(1)}" font-size="11" font-weight="bold" fill="#0f172a">${esc(p.name)}</text>
    `;
  });

  return wrapSvg(inner, W, H, spec.caption || 'Not drawn to scale — North (N) measured clockwise');
}

function drawRightTriangleSvg(spec) {
  const W = 360;
  const H = 210;
  const x1 = 68;
  const y1 = 172;
  const x2 = 278;
  const y2 = 172;
  const x3 = 278;
  const y3 = 44;

  const baseLbl = spec.base || '4 m';
  const heightLbl = spec.height || 'h';
  const hypLbl = spec.hypotenuse || '';
  const angleLbl = spec.angleDeg ? `${spec.angleDeg}°` : '30°';

  const inner = `
    <polygon points="${x1},${y1} ${x2},${y2} ${x3},${y3}" fill="#f0fdf4" stroke="#0f172a" stroke-width="2" />
    <polyline points="${x2 - 14},${y2} ${x2 - 14},${y2 - 14} ${x2},${y2 - 14}" fill="none" stroke="#0f172a" stroke-width="1.5" />
    <path d="M ${x1 + 36},${y1} A 36 36 0 0 0 ${x1 + 30},${y1 - 19}" fill="none" stroke="#b45309" stroke-width="1.8" />
    <text x="${x1 + 48}" y="${y1 - 8}" font-size="11" font-weight="bold" fill="#b45309">${esc(angleLbl)}</text>
    <text x="${(x1 + x2) / 2}" y="${y1 + 18}" text-anchor="middle" font-size="12" font-weight="bold" fill="#0f172a">${esc(baseLbl)}</text>
    <text x="${x2 + 12}" y="${(y2 + y3) / 2 + 4}" font-size="12" font-weight="bold" fill="#0f172a">${esc(heightLbl)}</text>
    ${
      hypLbl
        ? `<text x="${(x1 + x3) / 2 - 18}" y="${(y1 + y3) / 2 - 8}" text-anchor="middle" font-size="12" font-weight="bold" fill="#1d4ed8">${esc(hypLbl)}</text>`
        : ''
    }
    <text x="${x1 - 12}" y="${y1 + 6}" font-size="11" font-weight="bold" fill="#475569">${esc(spec.vertexA || 'A')}</text>
    <text x="${x2 + 8}" y="${y2 + 6}" font-size="11" font-weight="bold" fill="#475569">${esc(spec.vertexB || 'B')}</text>
    <text x="${x3 + 8}" y="${y3 + 2}" font-size="11" font-weight="bold" fill="#475569">${esc(spec.vertexC || 'C')}</text>
  `;
  return wrapSvg(inner, W, H, spec.caption || 'Not drawn to scale');
}

function drawTriangleSvg(spec) {
  const W = 360;
  const H = 210;
  const A = { x: 64, y: 170 };
  const B = { x: 294, y: 170 };
  const C = { x: 158, y: 42 };

  const inner = `
    <polygon points="${A.x},${A.y} ${B.x},${B.y} ${C.x},${C.y}" fill="#eff6ff" stroke="#0f172a" stroke-width="2" />
    <text x="${A.x - 14}" y="${A.y + 5}" font-size="12" font-weight="bold" fill="#0f172a">A</text>
    <text x="${B.x + 8}" y="${B.y + 5}" font-size="12" font-weight="bold" fill="#0f172a">B</text>
    <text x="${C.x}" y="${C.y - 10}" text-anchor="middle" font-size="12" font-weight="bold" fill="#0f172a">C</text>
    ${spec.angleA ? `<text x="${A.x + 22}" y="${A.y - 10}" font-size="11" font-weight="bold" fill="#b45309">${esc(spec.angleA)}</text>` : ''}
    ${spec.angleB ? `<text x="${B.x - 42}" y="${B.y - 10}" font-size="11" font-weight="bold" fill="#b45309">${esc(spec.angleB)}</text>` : ''}
    ${spec.angleC ? `<text x="${C.x - 8}" y="${C.y + 26}" font-size="11" font-weight="bold" fill="#b45309">${esc(spec.angleC)}</text>` : ''}
    <text x="${(A.x + B.x) / 2}" y="${A.y + 18}" text-anchor="middle" font-size="12" font-weight="bold" fill="#0f172a">${esc(spec.sideC || 'c')}</text>
    <text x="${(A.x + C.x) / 2 - 22}" y="${(A.y + C.y) / 2}" text-anchor="middle" font-size="12" font-weight="bold" fill="#0f172a">${esc(spec.sideB || 'b')}</text>
    <text x="${(B.x + C.x) / 2 + 26}" y="${(B.y + C.y) / 2}" text-anchor="middle" font-size="12" font-weight="bold" fill="#0f172a">${esc(spec.sideA || 'a')}</text>
  `;
  return wrapSvg(inner, W, H, spec.caption || 'Not drawn to scale');
}

function drawRectangleSvg(spec) {
  const W = 360;
  const H = 195;
  const x = 66;
  const y = 44;
  const rw = 228;
  const rh = 108;
  const inner = `
    <rect x="${x}" y="${y}" width="${rw}" height="${rh}" fill="#ecfdf5" stroke="#0f172a" stroke-width="2" />
    <polyline points="${x + 12},${y} ${x + 12},${y + 12} ${x},${y + 12}" fill="none" stroke="#0f172a" stroke-width="1.2" />
    <text x="${x + rw / 2}" y="${y - 10}" text-anchor="middle" font-size="12.5" font-weight="bold" fill="#0f172a">${esc(spec.length || '30 m')}</text>
    <text x="${x + rw + 12}" y="${y + rh / 2 + 4}" font-size="12.5" font-weight="bold" fill="#0f172a">${esc(spec.width || '18 m')}</text>
    ${spec.label ? `<text x="${x + rw / 2}" y="${y + rh / 2 + 4}" text-anchor="middle" font-size="11.5" fill="#0f766e" font-weight="bold">${esc(spec.label)}</text>` : ''}
  `;
  return wrapSvg(inner, W, H, spec.caption || 'Not drawn to scale');
}

function drawCylinderSvg(spec) {
  const W = 360;
  const H = 215;
  const cx = 165;
  const topY = 48;
  const botY = 168;
  const rx = 58;
  const ry = 18;
  const inner = `
    <path d="M ${cx - rx} ${topY} L ${cx - rx} ${botY} A ${rx} ${ry} 0 0 0 ${cx + rx} ${botY} L ${cx + rx} ${topY}" fill="#f0f9ff" stroke="#0f172a" stroke-width="2" />
    <ellipse cx="${cx}" cy="${topY}" rx="${rx}" ry="${ry}" fill="#e0f2fe" stroke="#0f172a" stroke-width="2" />
    <path d="M ${cx - rx} ${botY} A ${rx} ${ry} 0 0 1 ${cx + rx} ${botY}" fill="none" stroke="#64748b" stroke-width="1.4" stroke-dasharray="4,4" />
    <line x1="${cx}" y1="${topY}" x2="${cx + rx}" y2="${topY}" stroke="#b45309" stroke-width="1.8" />
    <circle cx="${cx}" cy="${topY}" r="2.5" fill="#b45309" />
    <text x="${cx + rx / 2}" y="${topY - 6}" text-anchor="middle" font-size="11" font-weight="bold" fill="#b45309">${esc(spec.radius || 'r = 1.2 m')}</text>
    <line x1="${cx + rx + 18}" y1="${topY}" x2="${cx + rx + 18}" y2="${botY}" stroke="#0f766e" stroke-width="1.5" />
    <line x1="${cx + rx + 13}" y1="${topY}" x2="${cx + rx + 23}" y2="${topY}" stroke="#0f766e" stroke-width="1.5" />
    <line x1="${cx + rx + 13}" y1="${botY}" x2="${cx + rx + 23}" y2="${botY}" stroke="#0f766e" stroke-width="1.5" />
    <text x="${cx + rx + 28}" y="${(topY + botY) / 2 + 4}" font-size="11.5" font-weight="bold" fill="#0f766e">${esc(spec.height || 'h = 1.81 m')}</text>
  `;
  return wrapSvg(inner, W, H, spec.caption || 'Not drawn to scale');
}

function drawCircleSvg(spec) {
  const W = 340;
  const H = 205;
  const cx = 170;
  const cy = 102;
  const r = 68;
  const inner = `
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="#f0fdf4" stroke="#0f172a" stroke-width="2" />
    <circle cx="${cx}" cy="${cy}" r="3" fill="#0f172a" />
    <text x="${cx - 12}" y="${cy + 4}" font-size="11" font-weight="bold" fill="#0f172a">O</text>
    <line x1="${cx}" y1="${cy}" x2="${cx + r}" y2="${cy}" stroke="#b45309" stroke-width="2" />
    <text x="${cx + r / 2}" y="${cy - 8}" text-anchor="middle" font-size="11.5" font-weight="bold" fill="#b45309">${esc(spec.radius || spec.diameter || 'r = 7 cm')}</text>
  `;
  return wrapSvg(inner, W, H, spec.caption || 'Not drawn to scale');
}

function drawBarChartSvg(spec) {
  const W = 380;
  const H = 220;
  const bars = Array.isArray(spec.bars) && spec.bars.length > 0
    ? spec.bars.slice(0, 6)
    : [
        { label: 'Mon', value: 12 },
        { label: 'Tue', value: 18 },
        { label: 'Wed', value: 15 },
        { label: 'Thu', value: 22 },
      ];
  const maxVal = Math.max(1, ...bars.map((b) => Number(b.value) || 0));
  const chartL = 48;
  const chartR = 350;
  const chartT = 30;
  const chartB = 176;
  const plotW = chartR - chartL;
  const plotH = chartB - chartT;
  const step = plotW / bars.length;
  const barW = Math.min(38, step * 0.58);
  const colors = ['#0f766e', '#2563eb', '#d97706', '#059669', '#4f46e5', '#ea580c'];

  let inner = `
    <line x1="${chartL}" y1="${chartT}" x2="${chartL}" y2="${chartB}" stroke="#0f172a" stroke-width="1.6" />
    <line x1="${chartL}" y1="${chartB}" x2="${chartR}" y2="${chartB}" stroke="#0f172a" stroke-width="1.6" />
  `;

  bars.forEach((b, i) => {
    const val = Number(b.value) || 0;
    const h = (val / maxVal) * (plotH - 14);
    const x = chartL + i * step + (step - barW) / 2;
    const y = chartB - h;
    inner += `
      <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="${colors[i % colors.length]}" />
      <text x="${(x + barW / 2).toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="bold" fill="#0f172a">${val}</text>
      <text x="${(x + barW / 2).toFixed(1)}" y="${chartB + 15}" text-anchor="middle" font-size="10" fill="#334155">${esc(b.label)}</text>
    `;
  });

  if (spec.yLabel) {
    inner += `<text x="14" y="${(chartT + chartB) / 2}" transform="rotate(-90 14 ${(chartT + chartB) / 2})" text-anchor="middle" font-size="10" font-weight="bold" fill="#475569">${esc(spec.yLabel)}</text>`;
  }

  return wrapSvg(inner, W, H, spec.caption || spec.title || '');
}

/**
 * Main SVG generator — returns clean inline SVG string for any supported diagram spec
 */
export function renderDiagramSvg(spec) {
  if (!spec || typeof spec !== 'object' || !spec.type) return '';
  const t = String(spec.type).toLowerCase();
  if (t === 'bearing') return drawBearingSvg(spec);
  if (t === 'right_triangle') return drawRightTriangleSvg(spec);
  if (t === 'triangle') return drawTriangleSvg(spec);
  if (t === 'rectangle') return drawRectangleSvg(spec);
  if (t === 'cylinder') return drawCylinderSvg(spec);
  if (t === 'circle') return drawCircleSvg(spec);
  if (t === 'bar_chart') return drawBarChartSvg(spec);
  return '';
}

/**
 * Rasterizes any SVG string to high-DPI PNG Uint8Array in the browser for Word (.docx) embedding
 */
export async function svgStringToPngBytes(svgString, outWidth = 420, outHeight = 260) {
  if (!svgString || typeof window === 'undefined') return null;
  return new Promise((resolve) => {
    try {
      const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        try {
          const scale = 2;
          const w = img.naturalWidth || outWidth;
          const h = img.naturalHeight || outHeight;
          const canvas = document.createElement('canvas');
          canvas.width = w * scale;
          canvas.height = h * scale;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.scale(scale, scale);
          ctx.drawImage(img, 0, 0, w, h);
          URL.revokeObjectURL(url);
          canvas.toBlob(async (pngBlob) => {
            if (!pngBlob) return resolve(null);
            const buf = await pngBlob.arrayBuffer();
            resolve({ data: new Uint8Array(buf), width: w, height: h });
          }, 'image/png');
        } catch {
          URL.revokeObjectURL(url);
          resolve(null);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    } catch {
      resolve(null);
    }
  });
}

/**
 * Converts an uploaded School Crest Data URL (PNG/JPG) into Uint8Array for Word (.docx)
 */
export async function imageUrlToPngBytes(srcUrl) {
  if (!srcUrl || typeof window === 'undefined') return null;
  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const size = 140;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, size, size);
          const ratio = Math.min(size / img.naturalWidth, size / img.naturalHeight);
          const dw = img.naturalWidth * ratio;
          const dh = img.naturalHeight * ratio;
          ctx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh);
          canvas.toBlob(async (blob) => {
            if (!blob) return resolve(null);
            const buf = await blob.arrayBuffer();
            resolve({ data: new Uint8Array(buf), width: 64, height: 64 });
          }, 'image/png');
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = srcUrl;
    } catch {
      resolve(null);
    }
  });
}
