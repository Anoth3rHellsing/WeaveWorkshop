/* Laboratorio MT5 — lógica pura de la pestaña (sin DOM, sin red).
 * Se carga como <script> en el navegador (window.LabLib) y con require() en los tests (node).
 * El contenido importado se trata siempre como DATOS: el Markdown escapa todo el HTML y
 * ni los enlaces ni las imágenes se cargan solos. */
(function (raiz) {
  'use strict';
  const L = {};

  // ------------------------------------------------------------- texto
  L.escapar = function (s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };

  function enlinea(t) {
    // t ya viene escapado. Código primero (se protege su contenido).
    const codigos = [];
    t = t.replace(/`([^`]+)`/g, function (_, c) { codigos.push(c); return '\u0000' + (codigos.length - 1) + '\u0000'; });
    // Imágenes: nunca se cargan, se muestran como texto.
    t = t.replace(/!\[([^\]]*)\]\(([^)\s]*)\)/g, function (_, alt) { return '<span class="md-img">[imagen: ' + alt + ']</span>'; });
    // Enlaces: solo esquemas web/mailto, abren en otra pestaña y solo al hacer clic.
    t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (_, txt, url) {
      const u = url.replace(/&amp;/g, '&');
      if (/^(https?:\/\/|mailto:)/i.test(u)) {
        return '<a href="' + L.escapar(u) + '" target="_blank" rel="noopener noreferrer nofollow">' + txt + '</a>';
      }
      return txt;
    });
    t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/__([^_]+)__/g, '<strong>$1</strong>');
    t = t.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>').replace(/(^|[^\w])_([^_\s][^_]*)_/g, '$1<em>$2</em>');
    t = t.replace(/~~([^~]+)~~/g, '<del>$1</del>');
    return t.replace(/\u0000(\d+)\u0000/g, function (_, i) { return '<code>' + codigos[+i] + '</code>'; });
  }

  /** Markdown propio y mínimo -> HTML seguro (todo el HTML de entrada queda escapado). */
  L.markdown = function (md) {
    const lineas = L.escapar(md || '').replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    let lista = null, parrafo = [], codigo = null, cita = [];
    function cerrarParrafo() { if (parrafo.length) { out.push('<p>' + enlinea(parrafo.join(' ')) + '</p>'); parrafo = []; } }
    function cerrarLista() { if (lista) { out.push('</' + lista + '>'); lista = null; } }
    function cerrarCita() { if (cita.length) { out.push('<blockquote>' + enlinea(cita.join(' ')) + '</blockquote>'); cita = []; } }
    for (const linea of lineas) {
      if (codigo !== null) {
        if (/^```/.test(linea)) { out.push('<pre><code>' + codigo.join('\n') + '</code></pre>'); codigo = null; }
        else codigo.push(linea);
        continue;
      }
      if (/^```/.test(linea)) { cerrarParrafo(); cerrarLista(); cerrarCita(); codigo = []; continue; }
      let m;
      if ((m = /^(#{1,6})\s+(.*)$/.exec(linea))) {
        cerrarParrafo(); cerrarLista(); cerrarCita();
        out.push('<h' + m[1].length + '>' + enlinea(m[2]) + '</h' + m[1].length + '>');
      } else if (/^\s*(-{3,}|\*{3,})\s*$/.test(linea)) {
        cerrarParrafo(); cerrarLista(); cerrarCita(); out.push('<hr>');
      } else if ((m = /^\s*[-*+]\s+(?:\[([ xX])\]\s+)?(.*)$/.exec(linea))) {
        cerrarParrafo(); cerrarCita();
        if (lista !== 'ul') { cerrarLista(); out.push('<ul>'); lista = 'ul'; }
        const caja = m[1] !== undefined ? (m[1].trim() ? '☑ ' : '☐ ') : '';
        out.push('<li>' + caja + enlinea(m[2]) + '</li>');
      } else if ((m = /^\s*\d+[.)]\s+(.*)$/.exec(linea))) {
        cerrarParrafo(); cerrarCita();
        if (lista !== 'ol') { cerrarLista(); out.push('<ol>'); lista = 'ol'; }
        out.push('<li>' + enlinea(m[1]) + '</li>');
      } else if ((m = /^&gt;\s?(.*)$/.exec(linea))) {
        cerrarParrafo(); cerrarLista(); cita.push(m[1]);
      } else if (!linea.trim()) {
        cerrarParrafo(); cerrarLista(); cerrarCita();
      } else {
        cerrarLista(); cerrarCita(); parrafo.push(linea.trim());
      }
    }
    if (codigo !== null) out.push('<pre><code>' + codigo.join('\n') + '</code></pre>');
    cerrarParrafo(); cerrarLista(); cerrarCita();
    return out.join('\n');
  };

  // ------------------------------------------------------------- puente de datos de Weave
  const CAMPOS_TAREA = ['id', 'titulo', 'estado', 'modelo', 'esfuerzo', 'proyecto', 'coste_usd', 'tokens',
    'creada', 'creado', 'actualizada', 'actualizado', 'terminada', 'terminado', 'inicio', 'fin', 'duracion_s'];

  function recortarTareas(lista) {
    if (!Array.isArray(lista)) return lista;
    return lista.map(function (t) {
      const o = {};
      CAMPOS_TAREA.forEach(function (k) { if (t && t[k] !== undefined) o[k] = t[k]; });
      return o;
    });
  }

  /** Fecha/hora local 'YYYY-MM-DDTHH:MM:SS' (sin zona: se interpreta igual al leerla). */
  L.ahoraLocal = function (d) {
    d = d || new Date();
    const p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
  };

  /**
   * Lee el puente de Weave (solo GET de lectura). Si una ruta falla, usa la última copia
   * guardada y la marca obsoleta con su fecha. Nunca lanza tareas ni gasta.
   * api(ruta) -> Promise; cache = {leer, guardar}; ahora() -> ISO local.
   */
  L.cargarWeave = async function (api, cache, ahora) {
    ahora = ahora || function () { return L.ahoraLocal(); };
    const pedidos = {
      tareas: function () { return api('/api/tareas'); },
      resumen: function () { return api('/api/resumen'); },
      gasto: function () { return api('/api/gasto?dias=90'); },
      proyectos: function () { return api('/api/proyectos'); },
      modelos: function () { return api('/api/modelos'); },
    };
    let previo = null;
    try { previo = await cache.leer(); } catch (e) { previo = null; }
    previo = previo && typeof previo === 'object' ? previo : {};
    const pd = previo.datos || {}, pf = previo.fechas || {};
    const datos = {}, fechas = {}, obsoletos = [], errores = {};
    for (const k of Object.keys(pedidos)) {
      try {
        let v = await pedidos[k]();
        if (v === undefined || v === null) throw new Error('sin datos');
        if (k === 'tareas') v = recortarTareas(Array.isArray(v) ? v : (v.tareas || v.filas || []));
        datos[k] = v;
        fechas[k] = ahora();
      } catch (e) {
        datos[k] = pd[k] !== undefined ? pd[k] : null;
        fechas[k] = pf[k] || null;
        obsoletos.push(k);
        errores[k] = String((e && e.message) || e);
      }
    }
    try { await cache.guardar({ datos: datos, fechas: fechas }); } catch (e) { /* sin cache: se sigue */ }
    const fechasObs = obsoletos.map(function (k) { return fechas[k]; }).filter(Boolean).sort();
    return {
      datos: datos, fechas: fechas, obsoleto: obsoletos.length > 0, campos_obsoletos: obsoletos,
      fecha: obsoletos.length ? (fechasObs[0] || null) : ahora(), errores: errores,
    };
  };

  /** Texto del indicador de frescura de la cabecera. */
  L.frescura = function (fecha, ahoraIso, obsoleto) {
    if (!fecha) return obsoleto ? 'obsoletos: sin copia local' : 'datos de Weave: —';
    const f = new Date(fecha), a = new Date(ahoraIso || L.ahoraLocal());
    if (obsoleto) {
      const p = function (n) { return String(n).padStart(2, '0'); };
      return 'obsoletos: ' + p(f.getDate()) + '/' + p(f.getMonth() + 1) + ' ' + p(f.getHours()) + ':' + p(f.getMinutes());
    }
    const min = Math.max(0, Math.floor((a - f) / 60000));
    if (min < 1) return 'datos de Weave: ahora mismo';
    if (min < 60) return 'datos de Weave: hace ' + min + ' min';
    return 'datos de Weave: hace ' + Math.floor(min / 60) + ' h';
  };

  /** Gasto estimado de un estudio a partir de sus tareas de Weave (null = sin tarea). */
  L.gastoEstudio = function (estudio, tareas) {
    const ids = (estudio && estudio.tareas) || [];
    if (!ids.length) return null;
    const mapa = {};
    (tareas || []).forEach(function (t) { mapa[t.id] = t; });
    let importe = 0, desconocidas = 0;
    ids.forEach(function (id) {
      const t = mapa[id];
      if (t && typeof t.coste_usd === 'number') importe += t.coste_usd; else desconocidas += 1;
    });
    return { importe: Math.round(importe * 1e6) / 1e6, desconocidas: desconocidas };
  };

  /** Horas aproximadas de una tarea (si Weave da fechas); null si no se puede saber. */
  L.horasTarea = function (t) {
    if (!t) return null;
    if (typeof t.duracion_s === 'number') return t.duracion_s / 3600;
    const ini = t.creada || t.creado || t.inicio, fin = t.terminada || t.terminado || t.fin || t.actualizada || t.actualizado;
    if (!ini || !fin) return null;
    const h = (new Date(fin) - new Date(ini)) / 3600000;
    return isFinite(h) && h >= 0 ? h : null;
  };

  L.saldoDe = function (resumen) {
    if (!resumen) return null;
    const s = resumen.saldo;
    if (typeof s === 'number') return s;
    if (s && typeof s === 'object') {
      for (const k of ['usd', 'saldo_usd', 'disponible', 'restante', 'valor', 'total']) if (typeof s[k] === 'number') return s[k];
    }
    if (typeof resumen.saldo_usd === 'number') return resumen.saldo_usd;
    return null;
  };

  // ------------------------------------------------------------- formatos
  L.fmtNum = function (v, dec) {
    if (v === null || v === undefined || v === '' || (typeof v === 'number' && !isFinite(v))) return '—';
    if (typeof v !== 'number') return String(v);
    dec = dec === undefined ? 2 : dec;
    const s = Math.abs(v).toFixed(dec).split('.');
    s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, '\u2009');
    return (v < 0 ? '−' : '') + s.join(',');
  };
  L.fmtUSD = function (v) { return v === null || v === undefined ? '—' : L.fmtNum(v, 2) + ' USD est.'; };
  L.fmtFecha = function (s) { return s ? String(s).slice(0, 10) : '—'; };
  L.fmtFechaHora = function (s) { return s ? String(s).replace('T', ' ').slice(0, 16) : '—'; };

  // ------------------------------------------------------------- tablas
  L.ordenar = function (lista, campo, dir) {
    const desc = dir !== 'asc';
    const con = lista.filter(function (x) { return x[campo] !== null && x[campo] !== undefined && x[campo] !== ''; });
    const sin = lista.filter(function (x) { return !(x[campo] !== null && x[campo] !== undefined && x[campo] !== ''); });
    con.sort(function (a, b) {
      let va = a[campo], vb = b[campo];
      if (typeof va === 'string') va = va.toLowerCase();
      if (typeof vb === 'string') vb = vb.toLowerCase();
      if (Array.isArray(va)) va = va.length;
      if (Array.isArray(vb)) vb = vb.length;
      return (va < vb ? -1 : va > vb ? 1 : 0) * (desc ? -1 : 1);
    });
    return con.concat(sin);
  };

  L.mejorPeor = function (filas, campo, mayorMejor) {
    const vals = filas.filter(function (f) { return typeof f[campo] === 'number'; });
    if (vals.length < 2) return null;
    vals.sort(function (a, b) { return mayorMejor ? b[campo] - a[campo] : a[campo] - b[campo]; });
    if (vals[0][campo] === vals[vals.length - 1][campo]) return null;
    return { mejor: vals[0].id, peor: vals[vals.length - 1].id };
  };

  L.ESTADOS = ['Idea', 'En prueba', 'En demo', 'Validada', 'Superada', 'Descartada'];
  L.ordenEstado = function (e) { const i = L.ESTADOS.indexOf(e); return i < 0 ? 99 : i; };
  L.claseEstado = function (e) {
    return 'est-' + String(e || 'idea').toLowerCase().replace(/\s+/g, '-').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  };

  // ------------------------------------------------------------- gráficos (cálculos)
  L.PALETA = ['#bca0ff', '#5fd0b5', '#f0a35e', '#6fb2ff', '#ff7a9a', '#d8e36a', '#a3a3ff', '#7fe08a',
    '#ffb3f0', '#7ad0e6', '#e6c07a', '#c78bff'];

  /** Escala divergente rojo -> neutro -> verde para t en [0, 1]. */
  L.colorDivergente = function (t) {
    t = Math.max(0, Math.min(1, isFinite(t) ? t : 0.5));
    const a = [214, 76, 96], m = [62, 52, 86], b = [84, 196, 132];
    const c = t < 0.5 ? a.map(function (v, i) { return v + (m[i] - v) * (t / 0.5); })
                      : m.map(function (v, i) { return v + (b[i] - v) * ((t - 0.5) / 0.5); });
    return 'rgb(' + c.map(function (v) { return Math.round(v); }).join(',') + ')';
  };

  function bonito(x, redondo) {
    const e = Math.floor(Math.log10(x)), f = x / Math.pow(10, e);
    let n;
    if (redondo) n = f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10;
    else n = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
    return n * Math.pow(10, e);
  }

  /** Marcas "bonitas" de eje que cubren [min, max]. */
  L.ticks = function (min, max, n) {
    n = n || 5;
    if (!isFinite(min) || !isFinite(max)) return [];
    if (min === max) { min -= 1; max += 1; }
    const paso = bonito((max - min) / Math.max(1, n - 1), false);
    const ini = Math.floor(min / paso) * paso, fin = Math.ceil(max / paso) * paso;
    const out = [];
    for (let v = ini; v <= fin + paso / 2; v += paso) out.push(Math.round(v / paso) * paso);
    return out.map(function (v) { return Math.abs(v) < 1e-12 ? 0 : +v.toPrecision(12); });
  };

  /** Agrupa puntos en celdas de píxel (para dispersión con muchas pasadas). */
  L.binarPuntos = function (puntos, ancho, alto, rx, ry) {
    const celdas = new Map();
    const dx = (rx[1] - rx[0]) || 1, dy = (ry[1] - ry[0]) || 1;
    for (const p of puntos) {
      const i = Math.min(ancho - 1, Math.max(0, Math.floor((p[0] - rx[0]) / dx * (ancho - 1))));
      const j = Math.min(alto - 1, Math.max(0, Math.floor((p[1] - ry[0]) / dy * (alto - 1))));
      const k = j * ancho + i;
      const c = celdas.get(k);
      if (c) { c[2] += p[2]; c[3] += 1; } else celdas.set(k, [i, j, p[2], 1]);
    }
    return Array.from(celdas.values()).map(function (c) { return [c[0], c[1], c[2] / c[3], c[3]]; });
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = L;
  else raiz.LabLib = L;
})(typeof globalThis !== 'undefined' ? globalThis : this);
