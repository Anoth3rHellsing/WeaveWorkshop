/* Laboratorio MT5 — gráficos en <canvas> propio (sin librerías): ejes, rejilla, leyenda y tooltip. */
(function (raiz) {
  'use strict';
  const L = raiz.LabLib;
  const G = {};

  function css(nombre, defecto) {
    try {
      const v = getComputedStyle(document.documentElement).getPropertyValue(nombre).trim();
      return v || defecto;
    } catch (e) { return defecto; }
  }
  function colores() {
    return { fondo: css('--bg', '#07050c'), panel: css('--panel', '#0f0b18'), texto: css('--texto', '#dad4ea'),
      tenue: css('--tenue', '#8a81a6'), rejilla: css('--rejilla', '#241c38'), acento: css('--acento', '#bca0ff') };
  }

  function preparar(canvas, altoCss) {
    const dpr = Math.max(1, (raiz.devicePixelRatio || 1));
    const w = Math.max(240, canvas.clientWidth || (canvas.parentNode && canvas.parentNode.clientWidth) || 600);
    const h = altoCss || canvas.clientHeight || 260;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.height = h + 'px';
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    return { ctx: ctx, w: w, h: h };
  }

  function tooltipDe(canvas) {
    const padre = canvas.parentNode;
    let t = padre.querySelector(':scope > .tooltip');
    if (!t) {
      t = document.createElement('div');
      t.className = 'tooltip';
      t.hidden = true;
      padre.appendChild(t);
    }
    return t;
  }
  function mostrarTooltip(t, x, y, lineas) {
    t.textContent = '';
    lineas.forEach(function (l) { const d = document.createElement('div'); d.textContent = l; t.appendChild(d); });
    t.hidden = false;
    const pw = t.parentNode.clientWidth;
    t.style.left = Math.min(Math.max(0, x + 12), Math.max(0, pw - t.offsetWidth - 4)) + 'px';
    t.style.top = Math.max(0, y - 10) + 'px';
  }

  function fmtEje(v, paso) {
    const a = Math.abs(v);
    if (paso) {   // precisión según el paso entre marcas, para que no se repitan etiquetas
      const dec = Math.max(0, Math.min(6, -Math.floor(Math.log10(Math.abs(paso)) + 1e-9)));
      return L.fmtNum(v, dec);
    }
    if (a >= 1e6) return (v / 1e6).toFixed(1) + 'M';
    if (a >= 1e4) return (v / 1e3).toFixed(1) + 'k';
    if (a >= 100) return v.toFixed(0);
    if (a >= 1) return v.toFixed(2).replace(/\.?0+$/, '');
    return v.toPrecision(2);
  }
  function fmtFechaCorta(ms) {
    const d = new Date(ms);
    return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getFullYear()).slice(2);
  }

  /**
   * Curvas (saldo/equity) superpuestas. series: [{id, nombre, color, puntos: [[t, v]], visible}]
   * opts: {alto, tiempo (bool), leyenda (elemento), etiquetaY, sinDatos}
   */
  G.lineas = function (canvas, series, opts) {
    opts = opts || {};
    const tiempo = opts.tiempo !== false;
    function xDe(p, i) { return tiempo ? Date.parse(p[0]) : (typeof p[0] === 'number' ? p[0] : i); }
    series.forEach(function (s, k) {
      s.color = s.color || L.PALETA[k % L.PALETA.length];
      if (s.visible === undefined) s.visible = true;
      s._xy = (s.puntos || []).map(function (p, i) { return [xDe(p, i), p[1]]; })
        .filter(function (p) { return isFinite(p[0]) && typeof p[1] === 'number'; });
    });
    const tip = tooltipDe(canvas);
    let geo = null;

    function dibujar() {
      const g = preparar(canvas, opts.alto || 260), ctx = g.ctx, c = colores();
      ctx.clearRect(0, 0, g.w, g.h);
      const vis = series.filter(function (s) { return s.visible && s._xy.length; });
      const m = { l: 62, r: 14, t: 12, b: 26 };
      const pw = g.w - m.l - m.r, ph = g.h - m.t - m.b;
      if (!vis.length) {
        ctx.fillStyle = c.tenue;
        ctx.fillText(opts.sinDatos || 'Curva no disponible en los datos importados', m.l, g.h / 2);
        geo = null;
        return;
      }
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      vis.forEach(function (s) { s._xy.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }); });
      if (x0 === x1) { x0 -= 1; x1 += 1; }
      const ty = L.ticks(y0, y1, 5);
      y0 = Math.min(y0, ty[0]); y1 = Math.max(y1, ty[ty.length - 1]);
      if (y0 === y1) { y0 -= 1; y1 += 1; }
      const sx = function (x) { return m.l + (x - x0) / (x1 - x0) * pw; };
      const sy = function (y) { return m.t + ph - (y - y0) / (y1 - y0) * ph; };
      ctx.strokeStyle = c.rejilla; ctx.fillStyle = c.tenue; ctx.lineWidth = 1;
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      const pasoY = ty.length > 1 ? ty[1] - ty[0] : null;
      ty.forEach(function (v) {
        const y = Math.round(sy(v)) + 0.5;
        ctx.beginPath(); ctx.moveTo(m.l, y); ctx.lineTo(m.l + pw, y); ctx.stroke();
        ctx.fillText(fmtEje(v, pasoY), m.l - 6, y);
      });
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      for (let i = 0; i <= 4; i++) {
        const xv = x0 + (x1 - x0) * i / 4, x = Math.round(sx(xv)) + 0.5;
        ctx.beginPath(); ctx.moveTo(x, m.t); ctx.lineTo(x, m.t + ph); ctx.stroke();
        ctx.fillText(tiempo ? fmtFechaCorta(xv) : fmtEje(xv), x, m.t + ph + 6);
      }
      ctx.strokeStyle = c.tenue;
      ctx.strokeRect(m.l + 0.5, m.t + 0.5, pw, ph);
      vis.forEach(function (s) {
        ctx.strokeStyle = s.color; ctx.lineWidth = 1.6; ctx.beginPath();
        s._xy.forEach(function (p, i) { const x = sx(p[0]), y = sy(p[1]); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
        ctx.stroke();
      });
      if (opts.etiquetaY) { ctx.fillStyle = c.tenue; ctx.textAlign = 'left'; ctx.fillText(opts.etiquetaY, m.l + 4, m.t + 2); }
      geo = { sx: sx, sy: sy, x0: x0, x1: x1, m: m, pw: pw, vis: vis };
    }

    function cercano(xy, x) {
      let lo = 0, hi = xy.length - 1;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (xy[mid][0] < x) lo = mid; else hi = mid; }
      return Math.abs(xy[lo][0] - x) <= Math.abs(xy[hi][0] - x) ? xy[lo] : xy[hi];
    }
    canvas.onmousemove = function (ev) {
      if (!geo) return;
      const r = canvas.getBoundingClientRect(), px = ev.clientX - r.left, py = ev.clientY - r.top;
      if (px < geo.m.l || px > geo.m.l + geo.pw) { tip.hidden = true; return; }
      const x = geo.x0 + (px - geo.m.l) / geo.pw * (geo.x1 - geo.x0);
      const lineas = [tiempo ? new Date(x).toISOString().slice(0, 16).replace('T', ' ') : fmtEje(x)];
      geo.vis.forEach(function (s) { const p = cercano(s._xy, x); lineas.push(s.nombre + ': ' + L.fmtNum(p[1], 2)); });
      mostrarTooltip(tip, px, py, lineas);
    };
    canvas.onmouseleave = function () { tip.hidden = true; };

    if (opts.leyenda) {
      opts.leyenda.textContent = '';
      series.forEach(function (s) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'leyenda-item' + (s.visible ? '' : ' apagado');
        const muestra = document.createElement('span');
        muestra.className = 'muestra';
        muestra.style.background = s.color;
        b.appendChild(muestra);
        b.appendChild(document.createTextNode(s.nombre));
        b.title = 'Mostrar/ocultar';
        b.onclick = function () { s.visible = !s.visible; b.classList.toggle('apagado', !s.visible); dibujar(); };
        opts.leyenda.appendChild(b);
      });
    }
    dibujar();
    return { redibujar: dibujar };
  };

  /** Mapa 2D de la optimización: color = métrica (escala divergente), celdas vacías rayadas, meseta con contorno. */
  G.heatmap = function (canvas, hm, opts) {
    opts = opts || {};
    const tip = tooltipDe(canvas);
    const nx = hm.x.valores.length, ny = hm.y.valores.length;
    let geo = null;
    const meseta = new Set((hm.meseta ? hm.meseta.celdas : []).map(function (c) { return c[0] + ',' + c[1]; }));
    const top5 = (hm.top5 || []).map(function (c) { return c[0] + ',' + c[1]; });

    function valorT(v) {
      if (!hm.rango || v === null || v === undefined) return null;
      const t = (v - hm.rango[0]) / ((hm.rango[1] - hm.rango[0]) || 1);
      return hm.mayor_es_mejor ? t : 1 - t;
    }

    function dibujar() {
      const g = preparar(canvas, opts.alto || 360), ctx = g.ctx, c = colores();
      ctx.clearRect(0, 0, g.w, g.h);
      const m = { l: 64, r: 74, t: 10, b: 40 };
      const pw = g.w - m.l - m.r, ph = g.h - m.t - m.b;
      const cw = Math.max(4, pw / nx), ch = Math.max(4, ph / ny);   // mínimo 4x4 px por celda
      const W = cw * nx, H = ch * ny;
      // patrón rayado para "no probada"
      const pat = document.createElement('canvas');
      pat.width = pat.height = 6;
      const pc = pat.getContext('2d');
      pc.fillStyle = '#1a1526'; pc.fillRect(0, 0, 6, 6);
      pc.strokeStyle = '#3a3150'; pc.beginPath(); pc.moveTo(0, 6); pc.lineTo(6, 0); pc.stroke();
      const rayado = ctx.createPattern(pat, 'repeat');
      for (let j = 0; j < ny; j++) {
        for (let i = 0; i < nx; i++) {
          const v = hm.matriz[j][i];
          const x = m.l + i * cw, y = m.t + (ny - 1 - j) * ch;
          ctx.fillStyle = v === null || v === undefined ? rayado : L.colorDivergente(valorT(v));
          ctx.fillRect(x, y, Math.ceil(cw), Math.ceil(ch));
        }
      }
      // contorno de la meseta
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      meseta.forEach(function (k) {
        const p = k.split(',').map(Number), i = p[0], j = p[1];
        const x = m.l + i * cw, y = m.t + (ny - 1 - j) * ch;
        ctx.beginPath();
        if (!meseta.has((i - 1) + ',' + j)) { ctx.moveTo(x, y); ctx.lineTo(x, y + ch); }
        if (!meseta.has((i + 1) + ',' + j)) { ctx.moveTo(x + cw, y); ctx.lineTo(x + cw, y + ch); }
        if (!meseta.has(i + ',' + (j + 1))) { ctx.moveTo(x, y); ctx.lineTo(x + cw, y); }
        if (!meseta.has(i + ',' + (j - 1))) { ctx.moveTo(x, y + ch); ctx.lineTo(x + cw, y + ch); }
        ctx.stroke();
      });
      if (hm.meseta && hm.meseta.centro_celda) {
        const cc = hm.meseta.centro_celda;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(m.l + (cc[0] + 0.5) * cw, m.t + (ny - 1 - cc[1] + 0.5) * ch, Math.min(cw, ch) / 4 + 1, 0, 7); ctx.fill();
      }
      ctx.strokeStyle = '#ffd36a'; ctx.lineWidth = 2;
      top5.forEach(function (k, n) {
        const p = k.split(',').map(Number);
        const x = m.l + (p[0] + 0.5) * cw, y = m.t + (ny - 1 - p[1] + 0.5) * ch;
        ctx.beginPath(); ctx.arc(x, y, Math.max(3, Math.min(cw, ch) / 2 - 1), 0, 7); ctx.stroke();
        ctx.fillStyle = '#ffd36a'; ctx.fillText(String(n + 1), x + 4, y - 4);
      });
      // ejes
      ctx.fillStyle = c.tenue; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      const pasoX = Math.max(1, Math.ceil(nx / Math.max(1, Math.floor(W / 46))));
      for (let i = 0; i < nx; i += pasoX) ctx.fillText(fmtEje(hm.x.valores[i]), m.l + (i + 0.5) * cw, m.t + H + 4);
      ctx.fillText(hm.x.param, m.l + W / 2, m.t + H + 20);
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      const pasoY = Math.max(1, Math.ceil(ny / Math.max(1, Math.floor(H / 16))));
      for (let j = 0; j < ny; j += pasoY) ctx.fillText(fmtEje(hm.y.valores[j]), m.l - 6, m.t + (ny - 1 - j + 0.5) * ch);
      ctx.save(); ctx.translate(12, m.t + H / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'center';
      ctx.fillText(hm.y.param, 0, 0); ctx.restore();
      // leyenda numérica
      if (hm.rango) {
        const lx = m.l + W + 18, lh = Math.min(H, 220);
        for (let k = 0; k < lh; k++) {
          const t = 1 - k / lh;
          ctx.fillStyle = L.colorDivergente(hm.mayor_es_mejor ? t : 1 - t);
          ctx.fillRect(lx, m.t + k, 12, 1);
        }
        ctx.fillStyle = c.texto; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(fmtEje(hm.rango[1]), lx + 16, m.t + 4);
        ctx.fillText(fmtEje((hm.rango[0] + hm.rango[1]) / 2), lx + 16, m.t + lh / 2);
        ctx.fillText(fmtEje(hm.rango[0]), lx + 16, m.t + lh - 4);
        ctx.fillStyle = rayado; ctx.fillRect(lx, m.t + lh + 10, 12, 12);
        ctx.fillStyle = c.tenue; ctx.fillText('no', lx + 16, m.t + lh + 16);
      }
      geo = { m: m, cw: cw, ch: ch };
    }
    canvas.onmousemove = function (ev) {
      if (!geo) return;
      const r = canvas.getBoundingClientRect(), px = ev.clientX - r.left, py = ev.clientY - r.top;
      const i = Math.floor((px - geo.m.l) / geo.cw), jv = Math.floor((py - geo.m.t) / geo.ch), j = ny - 1 - jv;
      if (i < 0 || i >= nx || j < 0 || j >= ny) { tip.hidden = true; return; }
      const v = hm.matriz[j][i];
      const l = [hm.x.param + ' = ' + fmtEje(hm.x.valores[i]), hm.y.param + ' = ' + fmtEje(hm.y.valores[j]),
        hm.metrica + ': ' + (v === null ? 'no probada' : L.fmtNum(v, 4)), 'pasadas: ' + hm.conteo[j][i]];
      if (hm.operaciones && hm.operaciones[j][i] !== null) l.push('operaciones (mediana): ' + L.fmtNum(hm.operaciones[j][i], 0));
      if (hm.forward && hm.forward[j][i] !== null && hm.forward[j][i] !== undefined) l.push('forward: ' + L.fmtNum(hm.forward[j][i], 4));
      if (meseta.has(i + ',' + j)) l.push('▣ meseta robusta');
      mostrarTooltip(tip, px, py, l);
    };
    canvas.onmouseleave = function () { tip.hidden = true; };
    dibujar();
    return { redibujar: dibujar };
  };

  /** Dispersión coloreada por métrica. Con más de 20 000 puntos se agrupa en un Worker local. */
  G.dispersion = function (canvas, datos, opts) {
    opts = opts || {};
    const tip = tooltipDe(canvas);
    const pts = datos.puntos || [];
    let geo = null, celdas = null;
    const ms = pts.map(function (p) { return p[2]; });
    const mmin = Math.min.apply(null, ms.length ? ms : [0]), mmax = Math.max.apply(null, ms.length ? ms : [1]);
    const mayor = opts.mayorEsMejor !== false;
    function tDe(v) { const t = (v - mmin) / ((mmax - mmin) || 1); return mayor ? t : 1 - t; }

    function rangos() {
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      pts.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
      if (x0 === x1) { x0 -= 1; x1 += 1; }
      if (y0 === y1) { y0 -= 1; y1 += 1; }
      return [x0, x1, y0, y1];
    }
    function dibujar() {
      const g = preparar(canvas, opts.alto || 300), ctx = g.ctx, c = colores();
      ctx.clearRect(0, 0, g.w, g.h);
      const m = { l: 62, r: 14, t: 12, b: 34 };
      const pw = g.w - m.l - m.r, ph = g.h - m.t - m.b;
      if (!pts.length) { ctx.fillStyle = c.tenue; ctx.fillText('Sin pasadas con esos campos', m.l, g.h / 2); return; }
      const r = rangos();
      const sx = function (x) { return m.l + (x - r[0]) / (r[1] - r[0]) * pw; };
      const sy = function (y) { return m.t + ph - (y - r[2]) / (r[3] - r[2]) * ph; };
      ctx.strokeStyle = c.rejilla; ctx.fillStyle = c.tenue; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      L.ticks(r[2], r[3], 5).forEach(function (v) { if (v < r[2] || v > r[3]) return; const y = sy(v); ctx.beginPath(); ctx.moveTo(m.l, y); ctx.lineTo(m.l + pw, y); ctx.stroke(); ctx.fillText(fmtEje(v), m.l - 6, y); });
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      L.ticks(r[0], r[1], 6).forEach(function (v) { if (v < r[0] || v > r[1]) return; const x = sx(v); ctx.beginPath(); ctx.moveTo(x, m.t); ctx.lineTo(x, m.t + ph); ctx.stroke(); ctx.fillText(fmtEje(v), x, m.t + ph + 4); });
      ctx.fillText(datos.x, m.l + pw / 2, m.t + ph + 18);
      ctx.save(); ctx.translate(12, m.t + ph / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(datos.y, 0, 0); ctx.restore();
      if (celdas) {
        celdas.forEach(function (cc) {
          ctx.fillStyle = L.colorDivergente(tDe(cc[2]));
          ctx.fillRect(m.l + cc[0] / Math.max(1, Math.floor(pw / 4) - 1) * pw - 2, m.t + ph - cc[1] / Math.max(1, Math.floor(ph / 4) - 1) * ph - 2, 4, 4);
        });
      } else {
        pts.forEach(function (p) {
          ctx.fillStyle = L.colorDivergente(tDe(p[2]));
          ctx.beginPath(); ctx.arc(sx(p[0]), sy(p[1]), 2.5, 0, 7); ctx.fill();
        });
      }
      geo = { sx: sx, sy: sy, m: m, pw: pw, ph: ph, r: r };
    }
    canvas.onmousemove = function (ev) {
      if (!geo || celdas) return;
      const rc = canvas.getBoundingClientRect(), px = ev.clientX - rc.left, py = ev.clientY - rc.top;
      let mejor = null, d = 81;
      for (const p of pts) {
        const dx = geo.sx(p[0]) - px, dy = geo.sy(p[1]) - py, dd = dx * dx + dy * dy;
        if (dd < d) { d = dd; mejor = p; }
      }
      if (!mejor) { tip.hidden = true; return; }
      mostrarTooltip(tip, px, py, ['pasada ' + mejor[3], datos.x + ': ' + L.fmtNum(mejor[0], 4), datos.y + ': ' + L.fmtNum(mejor[1], 4), datos.metrica + ': ' + L.fmtNum(mejor[2], 4)]);
    };
    canvas.onmouseleave = function () { tip.hidden = true; };

    if (pts.length > 20000) {
      const g = { w: Math.max(240, canvas.clientWidth || 600), h: opts.alto || 300 };
      const ancho = Math.max(2, Math.floor((g.w - 76) / 4)), alto = Math.max(2, Math.floor((g.h - 46) / 4));
      const r = rangos();
      const terminar = function (cs) { celdas = cs; if (opts.progreso) opts.progreso(1); dibujar(); };
      try {
        const w = new Worker('worker.js');
        w.onmessage = function (ev) {
          if (ev.data.progreso !== undefined && opts.progreso) opts.progreso(ev.data.progreso);
          if (ev.data.hecho) { terminar(ev.data.celdas); w.terminate(); }
        };
        w.onerror = function () { w.terminate(); terminar(L.binarPuntos(pts, ancho, alto, [r[0], r[1]], [r[2], r[3]])); };
        w.postMessage({ puntos: pts, ancho: ancho, alto: alto, rx: [r[0], r[1]], ry: [r[2], r[3]] });
      } catch (e) {
        terminar(L.binarPuntos(pts, ancho, alto, [r[0], r[1]], [r[2], r[3]]));
      }
    } else {
      dibujar();
    }
    return { redibujar: dibujar };
  };

  /** PNG (data URL) de una curva de saldo para incrustarla en el informe exportado. */
  G.pngCurva = function (curva, nombre) {
    const cv = document.createElement('canvas');
    cv.style.width = '720px';
    const cont = document.createElement('div');
    cont.style.cssText = 'position:absolute;left:-9999px;top:0;width:720px';
    cont.appendChild(cv);
    document.body.appendChild(cont);
    try {
      G.lineas(cv, [{ nombre: nombre || 'saldo', puntos: curva, color: '#bca0ff' }], { alto: 260 });
      const ctx = cv.getContext('2d');
      ctx.globalCompositeOperation = 'destination-over';
      ctx.fillStyle = '#07050c';
      ctx.fillRect(0, 0, cv.width, cv.height);
      return cv.toDataURL('image/png');
    } finally {
      document.body.removeChild(cont);
    }
  };

  raiz.LabGraficos = G;
})(typeof globalThis !== 'undefined' ? globalThis : this);
