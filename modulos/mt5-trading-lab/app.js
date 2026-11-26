/* Laboratorio MT5 — pestaña de Weave.
 * Lee el puente de Weave (solo GET) y habla con su backend.py local. No lanza tareas, no gasta,
 * no ejecuta backtests, no conecta con MT5 y no hace ninguna petición a internet.
 * Todo coste de Weave es una estimación: se muestra siempre con «est.». */
(function () {
  'use strict';
  const L = window.LabLib, G = window.LabGraficos;
  const MENOR_MEJOR = ['dd_saldo_dinero', 'dd_saldo_pct', 'dd_equidad_dinero', 'dd_equidad_pct', 'dd_pct', 'dd_dinero', 'caida_r'];
  const NOMBRES = {
    n_operaciones: 'Nº ops', beneficio_neto: 'Beneficio neto', profit_factor: 'PF', sharpe: 'Sharpe',
    dd_saldo_dinero: 'Caída saldo', dd_saldo_pct: 'Caída saldo %', dd_equidad_dinero: 'Caída equidad',
    dd_equidad_pct: 'Caída equidad %', win_rate: 'Win rate %', expectativa: 'Expectativa', factor_recuperacion: 'F. recuperación',
  };
  const S = {
    tab: 'estudios', weave: null, stats: null, salud: null, estudios: [], todos: [],
    filtros: { estrategia: '', simbolo: '', timeframe: '', estado: '', fuente: '', desde: '', hasta: '',
      solo_no_duplicados: false, mostrar_descartadas: false, papelera: false },
    orden: { campo: 'fecha_estudio', dir: 'desc' }, seleccion: new Set(), comparar: new Set(),
    filtrosComparar: { estrategia: '', simbolo: '', timeframe: '', estado: '' },
    optId: null, estrategiaNotas: '', importacion: null, resumenImport: null, detalleId: null,
  };

  // ------------------------------------------------------------- utilidades DOM
  function h(tag, attrs) {
    const el = document.createElement(tag);
    const a = attrs || {};
    Object.keys(a).forEach(function (k) {
      const v = a[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;            // solo para HTML ya saneado (Markdown propio, SVG fijo)
      else if (k === 'value') el.value = v;
      else if (k === 'checked') el.checked = !!v;
      else if (k === 'style') el.style.cssText = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    });
    for (let i = 2; i < arguments.length; i++) anadir(el, arguments[i]);
    return el;
  }
  function anadir(el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { anadir(el, x); }); return; }
    el.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c)));
  }
  function $(sel) { return document.querySelector(sel); }
  function opciones(lista, actual, vacio) {
    const out = vacio !== undefined ? [h('option', { value: '' }, vacio)] : [];
    lista.forEach(function (o) {
      const v = typeof o === 'object' ? o.v : o, t = typeof o === 'object' ? o.t : o;
      out.push(h('option', { value: v, selected: String(v) === String(actual) }, t));
    });
    return out;
  }
  function toast(msg, tipo) {
    const t = $('#toast');
    const d = h('div', { class: 'aviso ' + (tipo || '') }, msg);
    t.appendChild(d);
    setTimeout(function () { d.remove(); }, tipo === 'error' ? 9000 : 4000);
  }
  /* Diálogo propio en la página. La pestaña vive en un iframe aislado, donde los diálogos nativos del
     navegador pueden estar bloqueados (devuelven «cancelar» sin mostrarse): nunca se usan.
     Devuelve true/false, o el texto escrito/null si opts.entrada. */
  function preguntar(texto, opts) {
    opts = opts || {};
    return new Promise(function (resolver) {
      const entrada = opts.entrada ? h('textarea', { rows: 3, placeholder: opts.marcador || '' }) : null;
      if (entrada) entrada.value = opts.valor || '';
      const cancelado = entrada ? null : false;
      function cerrar(valor) { document.removeEventListener('keydown', tecla, true); fondo.remove(); resolver(valor); }
      function tecla(ev) { if (ev.key === 'Escape') { ev.stopPropagation(); cerrar(cancelado); } }
      const ok = h('button', { type: 'button', class: 'primario', onclick: function () { cerrar(entrada ? entrada.value : true); } }, opts.aceptar || 'Aceptar');
      const fondo = h('div', { class: 'modal-fondo', role: 'dialog', 'aria-modal': 'true' },
        h('div', { class: 'modal' }, h('div', { class: 'modal-texto' }, texto), entrada,
          h('div', { class: 'barra' }, ok, h('button', { type: 'button', onclick: function () { cerrar(cancelado); } }, 'Cancelar'))));
      document.addEventListener('keydown', tecla, true);
      document.body.appendChild(fondo);
      (entrada || ok).focus();
    });
  }
  function cargando(el, texto) { el.textContent = ''; el.appendChild(h('div', { class: 'tenue' }, texto || 'Cargando…')); }
  function estadoChip(e) { return h('span', { class: 'estado ' + L.claseEstado(e) }, e || '—'); }
  function num(v, d) { return L.fmtNum(v, d); }
  function numM(k, v) { return L.fmtNum(v, k === 'n_operaciones' ? 0 : 2); }   // los recuentos van sin decimales
  function claseSigno(v) { return typeof v === 'number' ? (v > 0 ? 'positivo' : v < 0 ? 'negativo' : '') : ''; }
  function nombreEst(e) { return ((e.estrategia || '—') + ' ' + (e.version || '')).trim(); }
  function qs(o) {
    const p = Object.keys(o).filter(function (k) { return o[k] !== '' && o[k] !== false && o[k] !== null && o[k] !== undefined; })
      .map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(o[k] === true ? '1' : o[k]); });
    return p.length ? '?' + p.join('&') : '';
  }
  function descargarB64(nombre, mime, b64) {
    const bin = atob(b64), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([bytes], { type: mime || 'application/octet-stream' }));
    const a = h('a', { href: url, download: nombre });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
  }
  function blobDe(b64, mime) {
    const bin = atob(b64), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return URL.createObjectURL(new Blob([bytes], { type: mime }));
  }

  // ------------------------------------------------------------- backend y Weave
  async function be(metodo, ruta, cuerpo) {
    const w = window.weave;
    if (!w || typeof w.backend !== 'function') throw new Error('El backend del módulo no está disponible (¿aprobado en Weave?)');
    let m = metodo, c = cuerpo;
    if (metodo === 'PATCH') { m = 'POST'; c = Object.assign({ _metodo: 'PATCH' }, cuerpo || {}); }
    if (metodo === 'DELETE') { m = 'POST'; ruta = ruta + '/delete'; }
    const r = await w.backend(m, ruta, c === undefined ? null : c);
    if (r && r.ok === false) { const e = new Error(r.error || 'Error del backend'); e.datos = r; throw e; }
    return r;
  }
  async function intentar(fn, okMsg) {
    try { const r = await fn(); if (okMsg) toast(okMsg, 'ok'); return r; }
    catch (e) { toast(String((e && e.message) || e), 'error'); return null; }
  }

  const cacheWeave = {
    leer: async function () {
      try { const d = await window.weave.datos.leer(); if (d && d.cacheWeave) return d.cacheWeave; } catch (e) { /* sigue */ }
      try { return JSON.parse(localStorage.getItem('mt5lab.cacheWeave') || 'null'); } catch (e) { return null; }
    },
    guardar: async function (c) {
      let ok = false;
      try {
        const d = (await window.weave.datos.leer()) || {};
        d.cacheWeave = c;
        await window.weave.datos.guardar(d);
        ok = true;
      } catch (e) { ok = false; }
      if (!ok) { try { localStorage.setItem('mt5lab.cacheWeave', JSON.stringify(c)); } catch (e) { /* lleno */ } }
    },
  };

  async function cargarWeave() {
    const api = function (ruta) {
      if (!window.weave || typeof window.weave.api !== 'function') return Promise.reject(new Error('puente de Weave no disponible'));
      return window.weave.api(ruta);
    };
    S.weave = await L.cargarWeave(api, cacheWeave);
  }
  function tareasWeave() { return (S.weave && S.weave.datos.tareas) || []; }
  function saldoWeave() { return S.weave ? L.saldoDe(S.weave.datos.resumen) : null; }
  function snapshotWeave() {
    const t = {};
    tareasWeave().forEach(function (x) { t[x.id] = { titulo: x.titulo, coste_usd: x.coste_usd, horas: L.horasTarea(x) }; });
    return { obsoleto: !!(S.weave && S.weave.obsoleto), fecha: S.weave && S.weave.fecha,
      campos_obsoletos: (S.weave && S.weave.campos_obsoletos) || [], tareas: t };
  }

  function pintarCabecera() {
    const f = $('#frescura');
    if (S.weave) {
      const fecha = S.weave.obsoleto ? S.weave.fecha : (S.weave.fechas && S.weave.fechas.tareas);
      f.textContent = L.frescura(fecha, L.ahoraLocal(), S.weave.obsoleto);
      f.classList.toggle('obsoleto', S.weave.obsoleto);
      f.title = S.weave.obsoleto ? 'Weave no respondió en: ' + S.weave.campos_obsoletos.join(', ') + '. Se usa la última copia local.' : '';
    }
    $('#activos').textContent = 'estudios activos: ' + (S.stats ? S.stats.activos : '—');
    const b = $('#estado-backend');
    b.textContent = S.salud ? 'backend v' + S.salud.version + (S.salud.aviso_almacen ? ' · almacenamiento > 80 %' : '') : 'backend: sin respuesta';
  }

  async function cargarLab() {
    try {
      const r = await Promise.all([be('GET', '/stats'), be('GET', '/health'), be('GET', '/studies' + qs(S.filtros))]);
      S.stats = r[0]; S.salud = r[1]; S.estudios = r[2].estudios;
    } catch (e) {
      S.salud = null;
      toast('Backend: ' + ((e && e.message) || e), 'error');
    }
  }

  async function actualizar() {
    const b = $('#btn-actualizar');
    b.disabled = true;
    try {
      await Promise.all([cargarWeave().catch(function (e) { toast('Weave: ' + ((e && e.message) || e), 'error'); }), cargarLab()]);
      try { pintarCabecera(); } catch (e) { console.error(e); }
      render();
    } finally { b.disabled = false; }
  }

  // ------------------------------------------------------------- navegación
  function render() {
    document.querySelectorAll('#pestanas button').forEach(function (b) { b.classList.toggle('activa', b.dataset.tab === S.tab); });
    const v = $('#vista');
    v.textContent = '';
    ({ estudios: vistaEstudios, comparar: vistaComparar, optimizaciones: vistaOptimizaciones, notas: vistaNotas,
      importar: vistaImportar, sombra: vistaSombra })[S.tab](v);
  }

  // ============================================================= ESTUDIOS
  const COLUMNAS = [
    ['estrategia', 'Estrategia'], ['version', 'Versión'], ['estado', 'Estado'], ['n_operaciones', 'Nº ops', 'n'],
    ['profit_factor', 'PF', 'n'], ['sharpe', 'Sharpe', 'n'], ['dd_pct', 'DD máx', 'n'], ['win_rate', 'Win rate', 'n'],
    ['expectativa', 'Expectativa', 'n'], ['fecha_estudio', 'Fecha estudio'], ['fuente', 'Fuente'], ['simbolo', 'Símbolo/TF'],
    ['desde', 'Rango testeado'], ['gasto', 'Gasto est. (Weave)', 'n'], ['saldo_pct', 'Saldo consumido', 'n'],
    ['modificado', 'Última mod.'], ['posible_duplicado', 'Duplicado'],
  ];

  function filasEstudios() {
    const tareas = tareasWeave(), saldo = saldoWeave();
    return S.estudios.map(function (e) {
      const g = L.gastoEstudio(e, tareas);
      const cm = e.coste_manual || {};
      const gasto = cm.coste !== undefined && cm.coste !== null ? cm.coste : (g ? g.importe : null);
      return Object.assign({}, e, { gasto: gasto, gasto_info: g, saldo_pct: gasto !== null && saldo ? gasto / saldo * 100 : null,
        orden_estado: L.ordenEstado(e.estado) });
    });
  }

  function vistaEstudios(v) {
    const f = S.filtros, st = S.stats || { estrategias: [], simbolos: [], timeframes: [], estados: L.ESTADOS };
    function cambia(k) { return async function (ev) { f[k] = ev.target.type === 'checkbox' ? ev.target.checked : ev.target.value; await recargarEstudios(); }; }
    v.appendChild(h('div', { class: 'barra' },
      h('select', { onchange: cambia('estrategia'), title: 'Estrategia' }, opciones(st.estrategias, f.estrategia, 'estrategia: todas')),
      h('select', { onchange: cambia('simbolo') }, opciones(st.simbolos, f.simbolo, 'símbolo: todos')),
      h('select', { onchange: cambia('timeframe') }, opciones(st.timeframes, f.timeframe, 'TF: todos')),
      h('select', { onchange: cambia('estado') }, opciones(st.estados || L.ESTADOS, f.estado, 'estado: todos')),
      h('select', { onchange: cambia('fuente') }, opciones(['MT5', 'importado', 'manual'], f.fuente, 'fuente: todas')),
      h('label', null, 'desde', h('input', { type: 'date', value: f.desde, onchange: cambia('desde') })),
      h('label', null, 'hasta', h('input', { type: 'date', value: f.hasta, onchange: cambia('hasta') })),
      h('label', null, h('input', { type: 'checkbox', checked: f.solo_no_duplicados, onchange: cambia('solo_no_duplicados') }), 'solo no duplicados'),
      h('label', null, h('input', { type: 'checkbox', checked: f.mostrar_descartadas, onchange: cambia('mostrar_descartadas') }), 'mostrar descartadas'),
      h('label', null, h('input', { type: 'checkbox', checked: f.papelera, onchange: cambia('papelera') }), 'papelera')));
    v.appendChild(h('div', { class: 'barra' },
      h('button', { type: 'button', onclick: dialogoNuevoEstudio }, '+ Estudio manual'),
      h('button', { type: 'button', disabled: !S.seleccion.size, onclick: dialogoExportar }, 'Exportar selección (' + S.seleccion.size + ')'),
      h('button', { type: 'button', disabled: S.seleccion.size < 2, onclick: function () { S.comparar = new Set(S.seleccion); S.tab = 'comparar'; render(); } }, 'Comparar selección'),
      h('span', { class: 'tenue' }, S.estudios.length + ' estudio(s)' + (f.papelera ? ' en la papelera' : '') +
        (S.weave && S.weave.obsoleto ? ' · gasto con datos de Weave obsoletos' : ''))));
    const cont = h('div', { class: 'tabla-cont' });
    v.appendChild(cont);
    pintarTablaEstudios(cont);
  }

  async function recargarEstudios() {
    await intentar(async function () {
      const r = await be('GET', '/studies' + qs(S.filtros));
      S.estudios = r.estudios;
      S.seleccion.forEach(function (id) { if (!S.estudios.some(function (e) { return e.id === id; })) S.seleccion.delete(id); });
    });
    render();
  }

  function pintarTablaEstudios(cont) {
    const campoOrden = S.orden.campo === 'estado' ? 'orden_estado' : S.orden.campo;
    const filas = L.ordenar(filasEstudios(), campoOrden, S.orden.campo === 'estado' ? (S.orden.dir === 'desc' ? 'asc' : 'desc') : S.orden.dir);
    const todos = h('input', { type: 'checkbox', title: 'Seleccionar todo', checked: filas.length && filas.every(function (e) { return S.seleccion.has(e.id); }),
      onchange: function (ev) { filas.forEach(function (e) { if (ev.target.checked) S.seleccion.add(e.id); else S.seleccion.delete(e.id); }); render(); } });
    const cab = h('tr', null, h('th', null, todos), COLUMNAS.map(function (c) {
      const flecha = S.orden.campo === c[0] ? (S.orden.dir === 'desc' ? ' ▼' : ' ▲') : '';
      return h('th', { class: 'ord ' + (c[2] || ''), onclick: function () {
        if (S.orden.campo === c[0]) S.orden.dir = S.orden.dir === 'desc' ? 'asc' : 'desc';
        else { S.orden.campo = c[0]; S.orden.dir = c[2] === 'n' || c[0] === 'fecha_estudio' || c[0] === 'modificado' ? 'desc' : 'asc'; }
        render();
      } }, c[1] + flecha);
    }));
    const cuerpo = h('tbody');
    filas.forEach(function (e) {
      const caja = h('input', { type: 'checkbox', checked: S.seleccion.has(e.id), onclick: function (ev) { ev.stopPropagation(); },
        onchange: function (ev) { if (ev.target.checked) S.seleccion.add(e.id); else S.seleccion.delete(e.id); render(); } });
      const gTitle = e.gasto_info ? (e.gasto_info.desconocidas ? e.gasto_info.desconocidas + ' tarea(s) sin coste en Weave' : 'estimación de Weave') : 'Sin tarea de Weave: gasto desconocido';
      cuerpo.appendChild(h('tr', { class: 'clic ' + L.claseEstado(e.estado) + (S.detalleId === e.id ? ' sel' : ''), onclick: function () { abrirDetalle(e.id); } },
        h('td', null, caja),
        h('td', null, e.estrategia || '—', e.reconocido ? null : h('span', { class: 'chip dup', title: 'Informe no reconocido' }, '?')),
        h('td', null, e.version || '—'),
        h('td', null, estadoChip(e.estado)),
        h('td', { class: 'n' }, num(e.n_operaciones, 0)),
        h('td', { class: 'n' }, num(e.profit_factor)),
        h('td', { class: 'n', title: e.sharpe_definicion || '' }, num(e.sharpe)),
        h('td', { class: 'n', title: 'caída de ' + e.dd_tipo + ': ' + num(e.dd_dinero) }, e.dd_pct !== null ? num(e.dd_pct) + ' %' : num(e.dd_dinero)),
        h('td', { class: 'n' }, e.win_rate !== null ? num(e.win_rate) + ' %' : '—'),
        h('td', { class: 'n ' + claseSigno(e.expectativa) }, num(e.expectativa)),
        h('td', null, L.fmtFecha(e.fecha_estudio)),
        h('td', null, e.fuente || '—'),
        h('td', null, (e.simbolo || '—') + ' ' + (e.timeframe || '')),
        h('td', null, L.fmtFecha(e.desde) + ' → ' + L.fmtFecha(e.hasta)),
        h('td', { class: 'n', title: gTitle }, e.gasto === null ? '—' : L.fmtUSD(e.gasto)),
        h('td', { class: 'n', title: 'gasto est. sobre el saldo actual de Weave' }, e.saldo_pct === null ? '—' : num(e.saldo_pct) + ' %'),
        h('td', null, L.fmtFechaHora(e.modificado)),
        h('td', null, e.posible_duplicado ? h('span', { class: 'chip dup', title: e.motivo_duplicado || '' }, 'posible') : '')));
    });
    if (!filas.length) cuerpo.appendChild(h('tr', null, h('td', { colspan: COLUMNAS.length + 1, class: 'tenue' },
      S.filtros.papelera ? 'La papelera está vacía.' : 'Sin estudios. Importa un ZIP o archivos sueltos en «Importar».')));
    cont.appendChild(h('table', null, h('thead', null, cab), cuerpo));
  }

  // ------------------------------------------------------------- detalle lateral
  function cerrarLateral() { $('#lateral').textContent = ''; S.detalleId = null; }

  async function abrirDetalle(id) {
    S.detalleId = id;
    const lat = $('#lateral');
    lat.textContent = '';
    const p = h('aside', { class: 'lateral' });
    lat.appendChild(p);
    cargando(p);
    const e = await intentar(function () { return be('GET', '/studies/' + id); });
    if (!e) { cerrarLateral(); return; }
    p.textContent = '';
    p.appendChild(h('button', { class: 'cerrar', type: 'button', onclick: cerrarLateral }, '✕ Cerrar'));
    p.appendChild(h('h2', null, nombreEst(e), ' ', estadoChip(e.estado), e.borrado ? h('span', { class: 'chip dup' }, 'en papelera') : null));
    p.appendChild(h('div', { class: 'tenue' }, (e.simbolo || '—') + ' ' + (e.timeframe || '') + ' · ' + L.fmtFecha(e.desde) + ' → ' + L.fmtFecha(e.hasta) +
      ' (hora del servidor) · fuente ' + e.fuente + ' · cuenta ' + (e.cuenta || '—')));
    (e.avisos || []).forEach(function (a) { p.appendChild(h('div', { class: 'aviso' }, a)); });
    if (e.posible_duplicado) seccionDuplicado(p, e);
    seccionEdicion(p, e);
    seccionMetricas(p, e);
    seccionCurva(p, e);
    seccionConfig(p, e);
    seccionWeave(p, e);
    seccionValidacion(p, e);
    if (!e.reconocido) seccionReanalizar(p, e);
    seccionAdjuntos(p, e);
    seccionNotas(p, 'estudio', e.id, e.notas);
    p.appendChild(h('h3', null, 'Historial'));
    p.appendChild(h('div', { class: 'tabla-cont' }, h('table', null, h('tbody', null, (e.historial || []).slice().reverse().map(function (x) {
      return h('tr', null, h('td', null, L.fmtFechaHora(x.fecha)), h('td', null, x.accion), h('td', { class: 'tenue' }, resumenDetalle(x.detalle)));
    })))));
    p.appendChild(h('div', { class: 'barra' },
      e.borrado ? h('button', { type: 'button', onclick: async function () { if (await intentar(function () { return be('POST', '/studies/' + id + '/restore'); }, 'Restaurado')) { await actualizar(); abrirDetalle(id); } } }, 'Restaurar')
        : h('button', { type: 'button', class: 'peligro', onclick: async function () {
          if (!await preguntar('¿Mover a la papelera? No contará en estadísticas ni exportaciones; se puede restaurar.', { aceptar: 'Mover a la papelera' })) return;
          if (await intentar(function () { return be('DELETE', '/studies/' + id); }, 'Movido a la papelera')) { cerrarLateral(); await actualizar(); }
        } }, 'Mover a la papelera')));
  }

  function resumenDetalle(d) {
    if (!d) return '';
    const s = JSON.stringify(d);
    return s.length > 140 ? s.slice(0, 140) + '…' : s;
  }

  function seccionDuplicado(p, e) {
    const caja = h('div', { class: 'aviso' }, 'Posible duplicado (' + (e.motivo_duplicado || '') + ') de: ');
    (e.duplicado_de || []).forEach(function (otro) {
      caja.appendChild(h('button', { type: 'button', onclick: function () { dialogoFusion(otro, e.id); } }, 'Fusionar en ' + otro));
      caja.appendChild(document.createTextNode(' '));
    });
    caja.appendChild(h('button', { type: 'button', onclick: async function () {
      if (await intentar(function () { return be('PATCH', '/studies/' + e.id, { posible_duplicado: false }); }, 'Marcado como no duplicado')) { await recargarEstudios(); abrirDetalle(e.id); }
    } }, 'No es duplicado'));
    if ((e.controles || []).length) caja.appendChild(h('div', { class: 'tenue' }, 'Métricas iguales a otra versión: puede ser un control válido.'));
    p.appendChild(caja);
  }

  async function dialogoFusion(superviviente, absorbido) {
    const pre = await intentar(function () { return be('POST', '/studies/merge', { superviviente: superviviente, absorbido: absorbido, previsualizar: true }); });
    if (!pre) return;
    const dif = Object.keys(pre.diff || {});
    let texto = 'Fusionar ' + absorbido + ' dentro de ' + superviviente + '.\nSe conservan notas, etiquetas, versiones, adjuntos y tareas de ambos; el absorbido va a la papelera. Se puede deshacer.';
    if (dif.length) texto += '\n\nDIFERENCIAS:\n' + dif.map(function (k) { return k + ': ' + pre.diff[k].superviviente + ' ↔ ' + pre.diff[k].absorbido; }).join('\n') + '\n\n¿Confirmas la fusión pese a las diferencias?';
    if (!await preguntar(texto, { aceptar: 'Fusionar' })) return;
    const r = await intentar(function () { return be('POST', '/studies/merge', { superviviente: superviviente, absorbido: absorbido, confirmar_diff: true }); }, 'Fusionados');
    if (r) {
      toast('Fusión ' + r.fusion_id + ' (se puede deshacer desde Importar → actividad).', 'ok');
      await actualizar();
      abrirDetalle(superviviente);
    }
  }

  function seccionEdicion(p, e) {
    const estado = h('select', null, opciones(L.ESTADOS, e.estado));
    const cuenta = h('select', null, opciones(['backtest', 'demo', 'real', 'desconocida'], e.cuenta));
    const etiquetas = h('input', { value: (e.etiquetas || []).join(', '), placeholder: 'etiquetas, separadas, por comas', size: 30 });
    const version = h('select', null, h('option', { value: e.version_id || '' }, e.version || 'sin versión'));
    be('GET', '/versions' + qs({ estrategia: e.estrategia })).then(function (r) {
      version.textContent = '';
      opciones(r.versiones.map(function (x) { return { v: x.id, t: x.nombre + (x.vigente ? ' (vigente)' : '') }; }), e.version_id).forEach(function (o) { version.appendChild(o); });
    }).catch(function () { /* sin versiones */ });
    p.appendChild(h('h3', null, 'Estado, etiquetas y versión'));
    p.appendChild(h('div', { class: 'barra' }, estado, cuenta, version, etiquetas,
      h('button', { type: 'button', class: 'primario', onclick: async function () {
        const vSel = version.options[version.selectedIndex];
        const cambios = { estado: estado.value, cuenta: cuenta.value, etiquetas: etiquetas.value.split(',').map(function (s) { return s.trim(); }).filter(Boolean) };
        if (version.value && version.value !== e.version_id) { cambios.version_id = version.value; cambios.version = vSel.textContent.replace(' (vigente)', ''); }
        if (await intentar(function () { return be('PATCH', '/studies/' + e.id, cambios); }, 'Guardado')) { await recargarEstudios(); abrirDetalle(e.id); }
      } }, 'Guardar')));
  }

  function seccionMetricas(p, e) {
    p.appendChild(h('h3', null, 'Métricas'));
    const inf = e.metricas_informe || {}, calc = e.metricas_calc || {}, aj = e.metricas_ajustadas || null, man = e.metricas_manual || {};
    const difs = {};
    (e.diferencias_informe || []).forEach(function (d) { difs[d.metrica] = d; });
    const fm = function (v) { return typeof v === 'number' ? num(v, Number.isInteger(v) ? 0 : Math.abs(v) >= 100 ? 2 : 4) : num(v); };
    const filas = Object.keys(e.nombres_metricas || {}).filter(function (k) {
      return inf[k] !== undefined && inf[k] !== null || calc[k] !== undefined && calc[k] !== null || man[k] !== undefined;
    }).map(function (k) {
      return h('tr', null, h('td', null, e.nombres_metricas[k]),
        h('td', { class: 'n' }, fm(man[k] !== undefined ? man[k] : inf[k])),
        h('td', { class: 'n' + (difs[k] ? ' peor' : ''), title: difs[k] ? 'difiere del informe en más de 0,01' : '' }, fm(calc[k])),
        aj ? h('td', { class: 'n' }, fm(aj[k])) : null);
    });
    p.appendChild(h('div', { class: 'tabla-cont' }, h('table', null,
      h('thead', null, h('tr', null, h('th', null, 'Métrica'), h('th', { class: 'n' }, man && Object.keys(man).length ? 'Manual/MT5' : 'Informe MT5'),
        h('th', { class: 'n' }, 'Recalculada'), aj ? h('th', { class: 'n' }, 'Ajustada (swap)') : null)),
      h('tbody', null, filas))));
    const extra = [];
    if ((e.no_calculables || []).length) extra.push('No calculables: ' + e.no_calculables.join(', '));
    if ((e.no_disponibles || []).length) extra.push('No disponibles: ' + e.no_disponibles.join(', ') + (e.no_disponibles.indexOf('dd_equidad') >= 0 ? ' (con solo deals no hay curva de equidad)' : ''));
    extra.push('Incluye comisión: ' + (calc.incluye_comision ? 'sí' : 'no') + ' · incluye swap: ' + (calc.incluye_swap ? 'sí' : 'no') + (calc.sin_swap ? ' (sin swap)' : ''));
    if (e.metricas && e.metricas.sharpe_definicion) extra.push('Sharpe: ' + e.metricas.sharpe_definicion);
    extra.forEach(function (t) { p.appendChild(h('div', { class: 'tenue' }, t)); });
    if (calc.por_anio && Object.keys(calc.por_anio).length) {
      p.appendChild(h('div', { class: 'tenue' }, 'Por año: ', Object.keys(calc.por_anio).map(function (k) { return h('span', { class: 'chip ' + claseSigno(calc.por_anio[k]) }, k + ' ' + num(calc.por_anio[k])); })));
    }
    if (calc.por_mes && Object.keys(calc.por_mes).length) {
      p.appendChild(h('details', null, h('summary', { class: 'tenue' }, 'Por mes'),
        Object.keys(calc.por_mes).map(function (k) { return h('span', { class: 'chip ' + claseSigno(calc.por_mes[k]) }, k + ' ' + num(calc.por_mes[k])); })));
    }
    if (e.operaciones_muestra && e.operaciones_muestra.length && (calc.sin_swap || calc.posiciones_con_noche)) {
      const largo = h('input', { type: 'number', step: 'any', value: (e.ajuste && e.ajuste.swap_largo) || '', placeholder: 'swap largo/lote/noche', style: 'width:160px' });
      const corto = h('input', { type: 'number', step: 'any', value: (e.ajuste && e.ajuste.swap_corto) || '', placeholder: 'swap corto/lote/noche', style: 'width:160px' });
      p.appendChild(h('div', { class: 'barra' }, 'Versión ajustada de swap (no borra la original):', largo, corto,
        h('button', { type: 'button', onclick: async function () {
          if (await intentar(function () { return be('POST', '/studies/' + e.id + '/swap', { swap_largo: +largo.value || 0, swap_corto: +corto.value || 0 }); }, 'Ajuste calculado')) abrirDetalle(e.id);
        } }, 'Calcular ajuste')));
    }
  }

  function seccionCurva(p, e) {
    p.appendChild(h('h3', null, e.curva_tipo === 'saldo' ? 'Curva de saldo' : 'Curva'));
    if (!e.curva || e.curva.length < 2) { p.appendChild(h('div', { class: 'tenue' }, 'La curva no está en los datos importados (no se inventa).')); return; }
    const cont = h('div', { class: 'grafico' }), cv = h('canvas'), ley = h('div', { class: 'leyenda' });
    cont.appendChild(cv);
    p.appendChild(cont); p.appendChild(ley);
    const series = [{ nombre: 'saldo', puntos: e.curva }];
    if (e.curva_ajustada) series.push({ nombre: 'saldo ajustado (swap)', puntos: e.curva_ajustada });
    requestAnimationFrame(function () { G.lineas(cv, series, { alto: 220, leyenda: ley }); });
  }

  function seccionConfig(p, e) {
    const c = e.config || {};
    const kv = h('div', { class: 'kv' });
    [['Depósito', num(c.deposito)], ['Divisa', c.divisa], ['Apalancamiento', c.apalancamiento],
      ['Riesgo', c.riesgo ? JSON.stringify(c.riesgo) : '—'], ['Modelo de ticks', c.modelo_ticks || '—'],
      ['Calidad del historial', c.calidad_historial !== undefined ? num(c.calidad_historial) + ' %' : '—'],
      ['Barras / ticks', num(c.barras, 0) + ' / ' + num(c.ticks, 0)],
      ['Parámetros (' + (e.parametros_origen || '—') + ')', Object.keys(e.parametros || {}).map(function (k) { return k + '=' + e.parametros[k]; }).join(' · ') || '—'],
      ['Posiciones abiertas al final', (e.abiertas || []).length]].forEach(function (x) {
      kv.appendChild(h('div', null, x[0])); kv.appendChild(h('div', null, x[1] === undefined || x[1] === null ? '—' : String(x[1])));
    });
    p.appendChild(h('h3', null, 'Contexto del test'));
    p.appendChild(kv);
  }

  function seccionWeave(p, e) {
    p.appendChild(h('h3', null, 'Tareas de Weave y coste (estimación)'));
    const tareas = tareasWeave();
    const mapa = {};
    tareas.forEach(function (t) { mapa[t.id] = t; });
    if (S.weave && S.weave.obsoleto) p.appendChild(h('div', { class: 'aviso' }, 'Datos de Weave obsoletos (' + (S.weave.fecha || 'sin copia') + '): ' + S.weave.campos_obsoletos.join(', ')));
    const lista = h('div');
    (e.tareas || []).forEach(function (id) {
      const t = mapa[id];
      lista.appendChild(h('div', null, h('span', { class: 'chip' }, id), ' ', t ? t.titulo : '(no encontrada en Weave)', ' · ',
        t ? L.fmtUSD(t.coste_usd) : '—', t && L.horasTarea(t) !== null ? ' · ' + num(L.horasTarea(t), 1) + ' h est.' : '', ' ',
        h('button', { type: 'button', onclick: async function () {
          if (await intentar(function () { return be('PATCH', '/studies/' + e.id, { tareas: e.tareas.filter(function (x) { return x !== id; }) }); })) { await recargarEstudios(); abrirDetalle(e.id); }
        } }, 'quitar')));
    });
    if (!(e.tareas || []).length) lista.appendChild(h('div', { class: 'tenue' }, 'Sin tarea asociada: gasto y saldo «—»; el cruce sombra se omite para este estudio.'));
    p.appendChild(lista);
    const g = L.gastoEstudio(e, tareas), saldo = saldoWeave();
    if (g) p.appendChild(h('div', null, 'Gasto: ' + L.fmtUSD(g.importe) + (saldo ? ' · ' + num(g.importe / saldo * 100) + ' % del saldo actual' : '') +
      (g.desconocidas ? ' · ' + g.desconocidas + ' tarea(s) sin coste' : '')));
    const sel = h('select', { style: 'max-width:360px' }, h('option', { value: '' }, 'asociar tarea de Weave…'),
      tareas.slice(0, 2000).map(function (t) { return h('option', { value: t.id }, (t.titulo || t.id) + ' · ' + L.fmtUSD(t.coste_usd)); }));
    p.appendChild(h('div', { class: 'barra' }, sel, h('button', { type: 'button', onclick: async function () {
      if (!sel.value) return;
      const nuevas = (e.tareas || []).concat([sel.value]);
      if (await intentar(function () { return be('PATCH', '/studies/' + e.id, { tareas: nuevas }); }, 'Tarea asociada (solo lectura en Weave)')) { await recargarEstudios(); abrirDetalle(e.id); }
    } }, 'Asociar')));
    // Coste y horas ajustables a mano (se guarda el original)
    const cm = e.coste_manual || {};
    const hAuto = (e.tareas || []).map(function (id) { return L.horasTarea(mapa[id]); }).filter(function (x) { return x !== null; });
    const original = { coste: g ? g.importe : null, horas: hAuto.length ? hAuto.reduce(function (a, b) { return a + b; }, 0) : null };
    const coste = h('input', { type: 'number', step: 'any', value: cm.coste !== undefined && cm.coste !== null ? cm.coste : '', placeholder: 'coste USD', style: 'width:110px' });
    const horas = h('input', { type: 'number', step: 'any', value: cm.horas !== undefined && cm.horas !== null ? cm.horas : '', placeholder: 'horas', style: 'width:90px' });
    p.appendChild(h('div', { class: 'barra' }, 'Ajuste manual:', coste, horas,
      h('span', { class: 'tenue' }, 'original: ' + L.fmtUSD(cm.original_coste !== undefined ? cm.original_coste : original.coste) + ' · ' +
        num(cm.original_horas !== undefined ? cm.original_horas : original.horas, 1) + ' h'),
      h('button', { type: 'button', onclick: async function () {
        if (await intentar(function () { return be('PATCH', '/studies/' + e.id, { coste_manual: { coste: coste.value, horas: horas.value }, coste_original: original }); }, 'Coste ajustado')) { await recargarEstudios(); abrirDetalle(e.id); }
      } }, 'Guardar')));
    // Cruce sombra: este estudio (demo/real) frente a un backtest
    const otros = S.estudios.filter(function (x) { return x.id !== e.id; });
    const sombra = h('select', null, h('option', { value: '' }, '— no es la sombra de ningún backtest —'),
      otros.map(function (x) { return h('option', { value: x.id, selected: x.id === e.sombra_de }, nombreEst(x) + ' · ' + (x.simbolo || '') + ' ' + (x.timeframe || '') + ' · ' + x.id); }));
    p.appendChild(h('div', { class: 'barra' }, 'Resultado real/demo de:', sombra, h('button', { type: 'button', onclick: async function () {
      if (await intentar(function () { return be('PATCH', '/studies/' + e.id, { sombra_de: sombra.value || null }); }, 'Guardado')) abrirDetalle(e.id);
    } }, 'Guardar')));
  }

  function seccionValidacion(p, e) {
    const v = e.validacion || {};
    function inp(k, tipo, ph) { return h('input', { type: tipo || 'date', value: v[k] || '', placeholder: ph || '', 'data-k': k }); }
    const campos = [inp('diseno_desde'), inp('diseno_hasta'), inp('prueba_desde'), inp('prueba_hasta')];
    const variantes = h('input', { type: 'number', min: 0, value: v.variantes || '', style: 'width:80px', placeholder: 'nº' });
    const criterio = h('input', { value: v.criterio || '', placeholder: 'criterio de éxito (escrito ANTES de probar)', size: 40 });
    const comprobado = h('input', { type: 'checkbox', checked: !!v.comprobado });
    p.appendChild(h('h3', null, 'Validación'));
    p.appendChild(h('div', { class: 'barra' }, 'Diseño', campos[0], '→', campos[1], 'Comprobación', campos[2], '→', campos[3]));
    p.appendChild(h('div', { class: 'barra' }, 'Variantes probadas', variantes, criterio,
      h('label', null, comprobado, 'comprobación hecha'),
      v.criterio_fecha ? h('span', { class: 'tenue' }, 'criterio fijado ' + L.fmtFechaHora(v.criterio_fecha)) : null,
      h('button', { type: 'button', onclick: async function () {
        const val = { variantes: variantes.value ? +variantes.value : null, criterio: criterio.value, comprobado: comprobado.checked };
        campos.forEach(function (c) { val[c.dataset.k] = c.value || null; });
        if (await intentar(function () { return be('PATCH', '/studies/' + e.id, { validacion: val }); }, 'Validación guardada')) abrirDetalle(e.id);
      } }, 'Guardar')));
    p.appendChild(h('div', { class: 'tenue' }, 'No se puede pasar a «Validada» sin comprobación en un periodo no usado para elegir.'));
  }

  function seccionReanalizar(p, e) {
    p.appendChild(h('h3', null, 'Informe no reconocido: confirmar campos a mano'));
    const claves = ['', 'beneficio_neto', 'profit_factor', 'n_operaciones', 'sharpe', 'expectativa', 'beneficio_bruto', 'perdida_bruta',
      'dd_saldo_max', 'dd_equidad_max', 'ganadoras', 'perdedoras', 'deposito', 'simbolo', 'periodo', 'experto'];
    const selects = (e.etiquetas_vistas || []).slice(0, 60).map(function (et) {
      return [et, h('select', null, claves.map(function (k) { return h('option', { value: k === 'dd_saldo_max' ? 'dd_saldo_max' : k }, k || '(ignorar)'); }))];
    });
    if (!selects.length) { p.appendChild(h('div', { class: 'tenue' }, 'No se encontraron etiquetas «texto:» en el archivo.')); return; }
    const t = h('table', null, h('tbody', null, selects.map(function (s) { return h('tr', null, h('td', null, s[0]), h('td', null, s[1])); })));
    p.appendChild(h('div', { class: 'tabla-cont' }, t));
    p.appendChild(h('button', { type: 'button', onclick: async function () {
      const alias = {};
      selects.forEach(function (s) { if (s[1].value) alias[s[0]] = s[1].value; });
      const r = await intentar(function () { return be('POST', '/studies/' + e.id + '/reparse', { alias: alias }); });
      if (r) { toast(r.reconocido ? 'Informe reconocido' : 'Sigue sin reconocerse: revisa los campos', r.reconocido ? 'ok' : 'error'); abrirDetalle(e.id); }
    } }, 'Reintentar con estos campos'));
  }

  function seccionAdjuntos(p, e) {
    p.appendChild(h('h3', null, 'Adjuntos'));
    const visor = h('div');
    (e.archivos || []).forEach(function (a) {
      const previsualizable = a.mime === 'application/pdf' || String(a.mime || '').indexOf('image/') === 0;
      p.appendChild(h('div', null, h('span', { class: 'chip' }, a.rol), ' ', a.nombre_original, ' ',
        h('span', { class: 'tenue' }, a.tipo + ' · ' + num(a.tamano / 1024, 1) + ' KB'),
        a.tipo === 'peligroso' ? h('span', { class: 'chip dup', title: 'Nunca se abre ni se ejecuta' }, 'no se abre') : null, ' ',
        previsualizable ? h('button', { type: 'button', onclick: function () { verAdjunto(a.id, visor); } }, 'Ver') : null, ' ',
        h('button', { type: 'button', onclick: async function () {
          const f = await intentar(function () { return be('GET', '/file/' + a.id); });
          if (f) descargarB64(f.nombre.split('/').pop(), f.mime, f.b64);
        } }, 'Descargar')));
    });
    if (!(e.archivos || []).length) p.appendChild(h('div', { class: 'tenue' }, 'Sin archivos.'));
    p.appendChild(visor);
  }

  async function verAdjunto(id, visor) {
    visor.textContent = '';
    const f = await intentar(function () { return be('GET', '/file/' + id); });
    if (!f) return;
    if (!f.previsualizable) { descargarB64(f.nombre, f.mime, f.b64); return; }
    const url = blobDe(f.b64, f.mime);
    const descarga = h('button', { type: 'button', onclick: function () { descargarB64(f.nombre.split('/').pop(), f.mime, f.b64); } }, 'Descargar');
    if (f.mime === 'application/pdf') {
      const obj = h('object', { data: url, type: 'application/pdf', class: 'visor' },
        h('div', { class: 'aviso' }, 'El visor de PDF no está disponible aquí. ', descarga));
      visor.appendChild(obj);
    } else {
      const img = h('img', { src: url, alt: f.nombre, class: 'visor-img' });
      img.onerror = function () { visor.textContent = ''; visor.appendChild(h('div', { class: 'aviso' }, 'No se pudo mostrar la imagen. ', descarga)); };
      visor.appendChild(img);
    }
    visor.appendChild(h('div', { class: 'barra' }, descarga, h('button', { type: 'button', onclick: function () { visor.textContent = ''; URL.revokeObjectURL(url); } }, 'Cerrar visor')));
  }

  function editorMarkdown(texto, alGuardar, etiqueta) {
    const ta = h('textarea', { placeholder: 'Markdown: # título, **negrita**, - listas, `código`…' });
    ta.value = texto || '';
    const vista = h('div', { class: 'md', html: L.markdown(ta.value) });
    ta.addEventListener('input', function () { vista.innerHTML = L.markdown(ta.value); });
    return h('div', null, h('div', { class: 'editor-md' }, ta, vista),
      h('div', { class: 'barra' }, h('button', { type: 'button', class: 'primario', onclick: function () { alGuardar(ta.value); } }, etiqueta || 'Guardar nota')));
  }

  function seccionNotas(p, ambito, ref, notas) {
    p.appendChild(h('h3', null, 'Notas'));
    const recargar = async function () {
      if (ambito === 'estudio') abrirDetalle(ref); else render();
    };
    (notas || []).forEach(function (n) {
      const cont = h('div', { class: 'tarjeta' });
      const ver = function () {
        cont.textContent = '';
        cont.appendChild(h('div', { class: 'tenue' }, L.fmtFechaHora(n.modificado) + (n.origen && n.origen !== 'manual' ? ' · ' + n.origen : ''), ' ',
          h('button', { type: 'button', onclick: function () {
            cont.textContent = '';
            cont.appendChild(editorMarkdown(n.texto, async function (t) {
              if (await intentar(function () { return be('POST', '/notes', { id: n.id, texto: t }); }, 'Nota guardada')) recargar();
            }));
          } }, 'editar')));
        cont.appendChild(h('div', { class: 'md', html: L.markdown(n.texto) }));
      };
      ver();
      p.appendChild(cont);
    });
    p.appendChild(h('details', null, h('summary', null, '+ Nueva nota'), editorMarkdown('', async function (t) {
      if (!t.trim()) return;
      if (await intentar(function () { return be('POST', '/notes', { ambito: ambito, ref: ref, texto: t }); }, 'Nota creada')) recargar();
    }, 'Crear nota')));
  }

  function dialogoNuevoEstudio() {
    const lat = $('#lateral');
    lat.textContent = '';
    const p = h('aside', { class: 'lateral' });
    lat.appendChild(p);
    const c = { estrategia: h('input', { placeholder: 'estrategia' }), version: h('input', { placeholder: 'v1.0' }),
      simbolo: h('input', { placeholder: 'EURUSD' }), timeframe: h('select', null, opciones(['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1', 'W1'], 'H1', '—')),
      desde: h('input', { type: 'date' }), hasta: h('input', { type: 'date' }), estado: h('select', null, opciones(L.ESTADOS, 'Idea')) };
    p.appendChild(h('button', { class: 'cerrar', type: 'button', onclick: cerrarLateral }, '✕ Cerrar'));
    p.appendChild(h('h2', null, 'Nuevo estudio manual'));
    p.appendChild(h('div', { class: 'kv' }, Object.keys(c).map(function (k) { return [h('div', null, k), h('div', null, c[k])]; })));
    p.appendChild(h('button', { type: 'button', class: 'primario', onclick: async function () {
      const cuerpo = {};
      Object.keys(c).forEach(function (k) { cuerpo[k] = c[k].value || null; });
      const r = await intentar(function () { return be('POST', '/studies', cuerpo); }, 'Estudio creado');
      if (r) { await actualizar(); abrirDetalle(r.id); }
    } }, 'Crear'));
  }

  function dialogoExportar() {
    const lat = $('#lateral');
    lat.textContent = '';
    const p = h('aside', { class: 'lateral' });
    lat.appendChild(p);
    const formatos = { md: true, csv: true, zip: false };
    const secciones = { resumen: true, metricas: true, notas: true, mejoras: true, plan: true, curvas: true };
    const casillas = function (obj) {
      return Object.keys(obj).map(function (k) { return h('label', null, h('input', { type: 'checkbox', checked: obj[k], onchange: function (ev) { obj[k] = ev.target.checked; } }), k); });
    };
    const prog = h('div', { class: 'tenue' });
    p.appendChild(h('button', { class: 'cerrar', type: 'button', onclick: cerrarLateral }, '✕ Cerrar'));
    p.appendChild(h('h2', null, 'Exportar informe consolidado (' + S.seleccion.size + ' estudios)'));
    p.appendChild(h('div', { class: 'barra' }, 'Formatos:', casillas(formatos)));
    p.appendChild(h('div', { class: 'barra' }, 'Secciones:', casillas(secciones)));
    if (S.weave && S.weave.obsoleto) p.appendChild(h('div', { class: 'aviso' }, 'Los datos de Weave están obsoletos: el informe lo indicará con su fecha.'));
    p.appendChild(h('div', { class: 'tenue' }, 'Se genera en local (backend) y se descarga; nada sale a internet. Los estudios de la papelera no se exportan.'));
    p.appendChild(prog);
    p.appendChild(h('button', { type: 'button', class: 'primario', onclick: async function () {
      const ids = Array.from(S.seleccion);
      const imagenes = {};
      if (secciones.curvas) {
        for (let i = 0; i < ids.length; i++) {
          prog.textContent = 'Dibujando curvas ' + (i + 1) + '/' + ids.length + '…';
          try {
            const d = await be('GET', '/studies/' + ids[i]);
            if (d.curva && d.curva.length >= 2) imagenes[ids[i]] = G.pngCurva(d.curva, nombreEst(d));
          } catch (e) { /* el backend dibuja la suya */ }
        }
      }
      prog.textContent = 'Generando…';
      const r = await intentar(function () {
        return be('POST', '/export', { ids: ids, formatos: Object.keys(formatos).filter(function (k) { return formatos[k]; }),
          secciones: Object.keys(secciones).filter(function (k) { return secciones[k]; }), imagenes: imagenes, weave: snapshotWeave() });
      }, 'Informe exportado');
      prog.textContent = '';
      if (r) {
        r.archivos.forEach(function (a) { descargarB64(a.nombre, a.mime, a.b64); });
        if (r.omitidos && r.omitidos.length) toast(r.omitidos.length + ' estudio(s) omitidos (papelera).');
        p.appendChild(h('div', { class: 'aviso ok' }, 'Guardado también en exports/' + r.carpeta));
      }
    } }, 'Exportar'));
  }

  // ============================================================= COMPARAR
  async function vistaComparar(v) {
    if (!S.todos.length) {
      cargando(v);
      const r = await intentar(function () { return be('GET', '/studies?mostrar_descartadas=1'); });
      S.todos = r ? r.estudios : [];
      v.textContent = '';
    }
    const f = S.filtrosComparar, st = S.stats || { estrategias: [], simbolos: [], timeframes: [] };
    function cambia(k) { return function (ev) { f[k] = ev.target.value; render(); }; }
    v.appendChild(h('div', { class: 'barra' },
      h('select', { onchange: cambia('estrategia') }, opciones(st.estrategias, f.estrategia, 'estrategia: todas')),
      h('select', { onchange: cambia('simbolo') }, opciones(st.simbolos, f.simbolo, 'símbolo: todos')),
      h('select', { onchange: cambia('timeframe') }, opciones(st.timeframes, f.timeframe, 'TF: todos')),
      h('select', { onchange: cambia('estado') }, opciones(L.ESTADOS, f.estado, 'estado: todos')),
      h('button', { type: 'button', onclick: function () { S.todos = []; render(); } }, 'Recargar lista'),
      h('span', { class: 'tenue' }, S.comparar.size + ' seleccionados' + (S.comparar.size > 8 ? ' — se recomiendan 8 como máximo' : ''))));
    const lista = S.todos.filter(function (e) {
      return (!f.estrategia || e.estrategia === f.estrategia) && (!f.simbolo || e.simbolo === f.simbolo) &&
        (!f.timeframe || e.timeframe === f.timeframe) && (!f.estado || e.estado === f.estado);
    });
    const sel = h('div', { class: 'tabla-cont', style: 'max-height:220px' }, h('table', null, h('tbody', null, lista.map(function (e) {
      return h('tr', { class: L.claseEstado(e.estado) },
        h('td', null, h('input', { type: 'checkbox', checked: S.comparar.has(e.id), onchange: function (ev) { if (ev.target.checked) S.comparar.add(e.id); else S.comparar.delete(e.id); render(); } })),
        h('td', null, nombreEst(e)), h('td', null, estadoChip(e.estado)), h('td', null, (e.simbolo || '') + ' ' + (e.timeframe || '')),
        h('td', null, L.fmtFecha(e.desde) + ' → ' + L.fmtFecha(e.hasta)), h('td', { class: 'n' }, 'PF ' + num(e.profit_factor)));
    }))));
    v.appendChild(sel);
    const res = h('div');
    v.appendChild(h('div', { class: 'barra' }, h('button', { type: 'button', class: 'primario', disabled: S.comparar.size < 2, onclick: function () { pintarComparacion(res); } }, 'Comparar')));
    v.appendChild(res);
    if (S.comparar.size >= 2) pintarComparacion(res);
  }

  async function pintarComparacion(res) {
    cargando(res);
    const r = await intentar(function () { return be('POST', '/compare', { ids: Array.from(S.comparar) }); });
    res.textContent = '';
    if (!r) return;
    r.avisos.forEach(function (a) { res.appendChild(h('div', { class: 'aviso' }, a)); });
    const claves = Object.keys(NOMBRES);
    const nombres = {};
    r.estudios.forEach(function (e) { nombres[e.id] = e.nombre + ' · ' + (e.simbolo || '') + ' ' + (e.timeframe || ''); });
    res.appendChild(h('h2', null, 'Métricas lado a lado'));
    res.appendChild(h('div', { class: 'tabla-cont' }, h('table', null,
      h('thead', null, h('tr', null, h('th', null, 'Estudio'), claves.map(function (k) { return h('th', { class: 'n', title: MENOR_MEJOR.indexOf(k) >= 0 ? 'menor es mejor' : 'mayor es mejor' }, NOMBRES[k]); }))),
      h('tbody', null, r.estudios.map(function (e) {
        return h('tr', null, h('td', null, nombres[e.id]), claves.map(function (k) {
          const mp = r.mejor_peor[k];
          const cls = mp ? (mp.mejor === e.id ? ' mejor' : mp.peor === e.id ? ' peor' : '') : '';
          return h('td', { class: 'n' + cls }, numM(k, e.metricas[k]));
        }));
      })))));
    res.appendChild(h('h2', null, 'Curvas superpuestas'));
    const cont = h('div', { class: 'grafico' }), cv = h('canvas'), ley = h('div', { class: 'leyenda' });
    cont.appendChild(cv);
    const bases = r.estudios.map(function (e) { const c = r.curvas[e.id] || []; return c.length ? c[0][1] : null; }).filter(function (x) { return x !== null; });
    const distintas = bases.some(function (b) { return b !== bases[0]; });
    const acumulado = h('input', { type: 'checkbox', checked: distintas });
    res.appendChild(h('label', { class: 'tenue' }, acumulado, ' resultado acumulado desde 0 (útil si los depósitos son distintos)'));
    res.appendChild(cont); res.appendChild(ley);
    function dibujarCurvas() {
      const series = r.estudios.map(function (e, i) {
        const c = r.curvas[e.id] || [], base = acumulado.checked && c.length ? c[0][1] : 0;
        return { nombre: nombres[e.id] + (r.curva_tipo[e.id] === 'saldo' ? ' (saldo)' : ''), color: L.PALETA[i % L.PALETA.length],
          puntos: c.map(function (p) { return [p[0], p[1] - base]; }) };
      });
      G.lineas(cv, series, { alto: 300, leyenda: ley, sinDatos: 'Ningún estudio seleccionado tiene curva' });
    }
    acumulado.onchange = dibujarCurvas;
    requestAnimationFrame(dibujarCurvas);
    res.appendChild(h('h2', null, 'Delta entre pares (B − A)'));
    res.appendChild(h('div', { class: 'tabla-cont', style: 'max-height:320px' }, h('table', null,
      h('thead', null, h('tr', null, h('th', null, 'A'), h('th', null, 'B'), h('th', null, 'Métrica'), h('th', { class: 'n' }, 'Δ'), h('th', { class: 'n' }, 'Δ %'))),
      h('tbody', null, r.deltas.filter(function (d) { return NOMBRES[d.metrica]; }).map(function (d) {
        const mejora = MENOR_MEJOR.indexOf(d.metrica) >= 0 ? -d.delta : d.delta;
        return h('tr', null, h('td', null, nombres[d.a]), h('td', null, nombres[d.b]), h('td', null, NOMBRES[d.metrica]),
          h('td', { class: 'n ' + claseSigno(mejora) }, (d.delta > 0 ? '+' : '') + num(d.delta, 4)),
          h('td', { class: 'n ' + claseSigno(mejora) }, d.pct === null ? '—' : (d.pct > 0 ? '+' : '') + num(d.pct) + ' %'));
      })))));
    if (r.periodo_comun) {
      res.appendChild(h('h2', null, 'Periodo común ' + L.fmtFecha(r.periodo_comun.desde) + ' → ' + L.fmtFecha(r.periodo_comun.hasta)));
      const ks = ['n_operaciones', 'beneficio_neto', 'profit_factor', 'win_rate', 'expectativa', 'dd_saldo_dinero'];
      res.appendChild(h('div', { class: 'tabla-cont' }, h('table', null,
        h('thead', null, h('tr', null, h('th', null, 'Estudio'), ks.map(function (k) { return h('th', { class: 'n' }, NOMBRES[k] || k); }))),
        h('tbody', null, Object.keys(r.periodo_comun.metricas).map(function (id) {
          const m = r.periodo_comun.metricas[id];
          return h('tr', null, h('td', null, nombres[id]), ks.map(function (k) { return h('td', { class: 'n' }, m ? numM(k, m[k]) : 'sin operaciones'); }));
        })))));
    } else res.appendChild(h('div', { class: 'tenue' }, 'Sin periodo común entre los estudios.'));
    res.appendChild(h('h2', null, 'Por tramos (beneficio neto)'));
    res.appendChild(h('div', { class: 'tabla-cont' }, h('table', null, h('tbody', null, Object.keys(r.tramos).map(function (id) {
      const t = r.tramos[id];
      return h('tr', null, h('td', null, nombres[id]), (t || []).map(function (x) {
        return h('td', { class: 'n ' + claseSigno(x.beneficio_neto), title: L.fmtFecha(x.desde) + ' → ' + L.fmtFecha(x.hasta) + ' · ' + x.n_operaciones + ' ops · PF ' + num(x.profit_factor) }, num(x.beneficio_neto));
      }), t ? null : h('td', { class: 'tenue' }, 'sin operaciones'));
    })))));
    res.appendChild(h('h2', null, 'A igual caída (caída de saldo de referencia ' + num(r.igual_caida.caida_referencia) + ')'));
    res.appendChild(h('div', { class: 'tabla-cont' }, h('table', null, h('tbody', null, Object.keys(r.igual_caida.beneficio).map(function (id) {
      return h('tr', null, h('td', null, nombres[id]), h('td', { class: 'n' }, num(r.igual_caida.beneficio[id])));
    })))));
  }

  // ============================================================= OPTIMIZACIONES
  async function vistaOptimizaciones(v) {
    cargando(v);
    const r = await intentar(function () { return be('GET', '/optimizations'); });
    v.textContent = '';
    if (!r) return;
    if (!r.optimizaciones.length) { v.appendChild(h('div', { class: 'tenue' }, 'Sin optimizaciones. Importa el XML/CSV de resultados de la optimización en «Importar».')); return; }
    if (!S.optId || !r.optimizaciones.some(function (o) { return o.id === S.optId; })) S.optId = r.optimizaciones[0].id;
    v.appendChild(h('div', { class: 'barra' }, h('select', { onchange: function (ev) { S.optId = ev.target.value; render(); } },
      r.optimizaciones.map(function (o) { return h('option', { value: o.id, selected: o.id === S.optId }, o.nombre + ' · ' + (o.estrategia || '') + ' · ' + o.n_pasadas + ' pasadas'); }))));
    const det = await intentar(function () { return be('GET', '/optimizations/' + S.optId); });
    if (!det) return;
    if (det.aviso) v.appendChild(h('div', { class: 'aviso' }, det.aviso));
    v.appendChild(h('div', { class: 'tenue' }, 'Parámetros detectados: ' + det.parametros.join(', ') + ' · variables: ' + (det.variables.join(', ') || '—') +
      ' · métricas: ' + det.metricas.join(', ') + ' · objetivo: ' + det.objetivo + (det.forward ? ' · con forward' : '')));
    const metricas = det.metricas;
    const x = h('select', null, opciones(det.variables, det.variables[0])), y = h('select', null, opciones(det.variables, det.variables[1] || det.variables[0]));
    const met = h('select', null, opciones(metricas, det.objetivo));
    const agregado = h('select', null, opciones([{ v: 'mediana', t: 'otros: mediana' }, { v: 'fijar', t: 'otros: fijar' }], 'mediana'));
    const minOps = h('input', { type: 'number', min: 0, value: '', placeholder: 'mín. ops/celda', style: 'width:110px' });
    const fijos = h('span', { class: 'barra' });
    function pintarFijos() {
      fijos.textContent = '';
      if (agregado.value !== 'fijar') return;
      det.variables.filter(function (k) { return k !== x.value && k !== y.value; }).forEach(function (k) {
        fijos.appendChild(h('label', null, k, h('select', { 'data-k': k }, opciones(det.valores[k] || [], (det.valores[k] || [])[0]))));
      });
    }
    agregado.onchange = pintarFijos; x.onchange = pintarFijos; y.onchange = pintarFijos;
    const zonaMapa = h('div'), zonaTop = h('div'), zonaDisp = h('div'), zonaTabla = h('div');
    v.appendChild(h('h2', null, 'Mapa 2D y meseta robusta'));
    if (det.un_parametro) {
      v.appendChild(h('div', { class: 'aviso' }, 'Solo hay un parámetro variable: el mapa necesita dos. Se muestra la vista de línea.'));
      pintarLinea(zonaMapa, det, met.value);
    } else {
      v.appendChild(h('div', { class: 'barra' }, 'X', x, 'Y', y, 'color', met, agregado, fijos, minOps,
        h('button', { type: 'button', class: 'primario', onclick: function () { pintarMapa(zonaMapa, det, x.value, y.value, met.value, agregado.value, fijos, minOps.value); } }, 'Dibujar')));
    }
    v.appendChild(zonaMapa);
    const n = h('input', { type: 'number', min: 1, value: 10, style: 'width:70px' });
    v.appendChild(h('h2', null, 'Top-N: distancia a la mejor frente a robustez'));
    v.appendChild(h('div', { class: 'barra' }, 'N', n, h('button', { type: 'button', onclick: function () { pintarTop(zonaTop, det, met.value, n.value); } }, 'Calcular')));
    v.appendChild(zonaTop);
    const dx = h('select', null, opciones(det.variables.concat(metricas), det.variables[0])), dy = h('select', null, opciones(metricas.concat(det.variables), metricas[0]));
    const dprog = h('div', { class: 'progreso', hidden: true }, h('div'));
    v.appendChild(h('h2', null, 'Dispersión de todas las pasadas'));
    v.appendChild(h('div', { class: 'barra' }, 'X', dx, 'Y', dy, h('button', { type: 'button', onclick: function () { pintarDispersion(zonaDisp, det, dx.value, dy.value, met.value, dprog); } }, 'Dibujar')));
    v.appendChild(dprog);
    v.appendChild(zonaDisp);
    v.appendChild(h('h2', null, 'Todas las combinaciones'));
    v.appendChild(zonaTabla);
    pintarTablaPasadas(zonaTabla, det, met.value, 1, {});
    if (!det.un_parametro) pintarMapa(zonaMapa, det, x.value, y.value, met.value, 'mediana', fijos, '');
  }

  async function pintarMapa(zona, det, x, y, metrica, agregado, fijosEl, minOps) {
    zona.textContent = '';
    const prog = h('div', { class: 'progreso' }, h('div', { style: 'width:35%' }));
    zona.appendChild(h('div', { class: 'tenue' }, det.n_pasadas > 20000 ? 'Optimización grande: el mapa se agrega a celdas de 4×4 px como mínimo…' : 'Calculando…'));
    zona.appendChild(prog);
    const q = { x: x, y: y, metric: metrica, agregado: agregado };
    if (agregado === 'fijar') {
      const f = {};
      fijosEl.querySelectorAll('select').forEach(function (s) { f[s.dataset.k] = s.value; });
      q.fijos = JSON.stringify(f);
    }
    if (minOps !== '' && minOps !== null && minOps !== undefined) q.min_ops = minOps;
    let hm;
    try { hm = await be('GET', '/optimizations/' + det.id + '/heatmap' + qs(q)); }
    catch (e) {
      zona.textContent = '';
      if (e.datos && e.datos.un_parametro) { pintarLinea(zona, det, metrica); return; }
      zona.appendChild(h('div', { class: 'aviso error' }, String(e.message || e)));
      return;
    }
    zona.textContent = '';
    if (hm.aviso) zona.appendChild(h('div', { class: 'aviso' }, hm.aviso));
    zona.appendChild(h('div', { class: 'tenue' }, hm.nota_agregado + ' · ' + hm.n_seleccionadas + ' pasadas · mín. ' + hm.min_ops + ' ops/celda · ' +
      (hm.mayor_es_mejor ? 'mayor es mejor' : 'menor es mejor (percentil invertido)')));
    const cont = h('div', { class: 'grafico' }), cv = h('canvas');
    cont.appendChild(cv);
    zona.appendChild(cont);
    requestAnimationFrame(function () { G.heatmap(cv, hm, { alto: Math.min(520, Math.max(280, hm.y.valores.length * 18 + 60)) }); });
    if (hm.meseta) {
      const centro = hm.meseta.centro;
      zona.appendChild(h('div', { class: 'aviso ok' }, 'Meseta robusta: ' + hm.meseta.celdas.length + ' celdas, media ' + num(hm.meseta.media, 4) +
        '. Combinación central: ' + Object.keys(centro).map(function (k) { return k + '=' + centro[k]; }).join(', ') + ' ',
        h('button', { type: 'button', onclick: async function () {
          await intentar(function () { return be('POST', '/plan', { estrategia: det.estrategia || det.nombre, simbolo: det.simbolo, timeframe: det.timeframe,
            parametros: centro, origen: 'sugerido', nota: 'Centro de la meseta de ' + det.nombre + ' (' + hm.metrica + ')' }); }, 'Añadido al plan de backtests');
        } }, 'Añadir al plan')));
    } else {
      zona.appendChild(h('div', { class: 'aviso' }, 'Sin meseta clara. Se resaltan las 5 mejores celdas: ' +
        (hm.top5 || []).map(function (c, i) { return (i + 1) + ') ' + hm.x.param + '=' + hm.x.valores[c[0]] + ', ' + hm.y.param + '=' + hm.y.valores[c[1]] + ' → ' + num(c[2], 4); }).join(' · ')));
    }
  }

  async function pintarLinea(zona, det, metrica) {
    const r = await intentar(function () { return be('GET', '/optimizations/' + det.id + '/linea' + qs({ metric: metrica })); });
    if (!r) return;
    const cont = h('div', { class: 'grafico' }), cv = h('canvas');
    cont.appendChild(cv);
    zona.appendChild(cont);
    requestAnimationFrame(function () {
      G.lineas(cv, [{ nombre: r.metrica + ' (mediana) por ' + r.param, puntos: r.puntos.map(function (p) { return [p[0], p[1]]; }) }], { tiempo: false, alto: 260 });
    });
  }

  async function pintarTop(zona, det, metrica, n) {
    cargando(zona);
    const r = await intentar(function () { return be('GET', '/optimizations/' + det.id + '/top' + qs({ metric: metrica, n: n })); });
    zona.textContent = '';
    if (!r) return;
    zona.appendChild(h('div', { class: 'tabla-cont' }, h('table', null,
      h('thead', null, h('tr', null, h('th', null, '#'), h('th', null, 'Pasada'), h('th', null, 'Parámetros'), h('th', { class: 'n' }, r.metrica),
        h('th', { class: 'n', title: 'distancia euclídea normalizada por el rango de cada parámetro' }, 'Distancia a la mejor'),
        h('th', { class: 'n', title: 'media de la métrica en la vecindad (±1 paso en cada parámetro)' }, 'Robustez'), h('th', { class: 'n' }, 'Vecinos'))),
      h('tbody', null, r.top.map(function (t, i) {
        return h('tr', null, h('td', null, i + 1), h('td', null, t.n), h('td', null, Object.keys(t.params).map(function (k) { return k + '=' + t.params[k]; }).join(' · ')),
          h('td', { class: 'n' }, num(t.valor, 4)), h('td', { class: 'n' }, num(t.distancia, 4)), h('td', { class: 'n' }, num(t.robustez, 4)), h('td', { class: 'n' }, t.vecinos));
      })))));
  }

  async function pintarDispersion(zona, det, x, y, metrica, prog) {
    zona.textContent = '';
    const r = await intentar(function () { return be('GET', '/optimizations/' + det.id + '/dispersion' + qs({ x: x, y: y, metric: metrica })); });
    if (!r) return;
    const cont = h('div', { class: 'grafico' }), cv = h('canvas');
    cont.appendChild(cv);
    zona.appendChild(cont);
    if (r.submuestreo > 1) zona.appendChild(h('div', { class: 'tenue' }, 'Mostrando 1 de cada ' + r.submuestreo + ' pasadas (' + r.total + ' en total).'));
    prog.hidden = r.puntos.length <= 20000;
    requestAnimationFrame(function () {
      G.dispersion(cv, r, { alto: 320, mayorEsMejor: MENOR_MEJOR.indexOf(metrica) < 0 && metrica !== 'dd_equidad_pct',
        progreso: function (f) { prog.firstChild.style.width = Math.round(f * 100) + '%'; if (f >= 1) setTimeout(function () { prog.hidden = true; }, 400); } });
    });
  }

  async function pintarTablaPasadas(zona, det, metrica, pagina, filtros) {
    const met = h('select', null, opciones(det.metricas, metrica));
    const lo = h('input', { type: 'number', step: 'any', placeholder: 'mín', style: 'width:90px', value: filtros.lo || '' });
    const hi = h('input', { type: 'number', step: 'any', placeholder: 'máx', style: 'width:90px', value: filtros.hi || '' });
    const q = { metric: metrica, pagina: pagina, por_pagina: 500 };
    if (filtros.lo !== undefined && filtros.lo !== '' || filtros.hi !== undefined && filtros.hi !== '') {
      const f = {};
      f[metrica] = [filtros.lo === '' || filtros.lo === undefined ? null : +filtros.lo, filtros.hi === '' || filtros.hi === undefined ? null : +filtros.hi];
      q.filtros = JSON.stringify(f);
    }
    const r = await intentar(function () { return be('GET', '/optimizations/' + det.id + '/pasadas' + qs(q)); });
    zona.textContent = '';
    zona.appendChild(h('div', { class: 'barra' }, 'ordenar por', met, 'rango', lo, hi,
      h('button', { type: 'button', onclick: function () { pintarTablaPasadas(zona, det, met.value, 1, { lo: lo.value, hi: hi.value }); } }, 'Aplicar'),
      r ? h('span', { class: 'tenue' }, r.total + ' combinaciones · página ' + r.pagina + '/' + Math.max(1, Math.ceil(r.total / r.por_pagina))) : null,
      r && r.pagina > 1 ? h('button', { type: 'button', onclick: function () { pintarTablaPasadas(zona, det, metrica, pagina - 1, filtros); } }, '‹') : null,
      r && r.pagina * r.por_pagina < r.total ? h('button', { type: 'button', onclick: function () { pintarTablaPasadas(zona, det, metrica, pagina + 1, filtros); } }, '›') : null));
    if (!r) return;
    if (r.aviso) zona.appendChild(h('div', { class: 'aviso' }, r.aviso));
    const params = det.variables.length ? det.variables : det.parametros;
    zona.appendChild(h('div', { class: 'tabla-cont', style: 'max-height:420px' }, h('table', null,
      h('thead', null, h('tr', null, h('th', null, 'Pasada'), params.map(function (p) { return h('th', { class: 'n' }, p); }), det.metricas.map(function (m) { return h('th', { class: 'n' }, m); }))),
      h('tbody', null, r.filas.map(function (p) {
        return h('tr', null, h('td', null, p.n), params.map(function (k) { return h('td', { class: 'n' }, p.params[k]); }),
          det.metricas.map(function (m) { return h('td', { class: 'n' }, num(p.metricas[m], 4)); }));
      })))));
  }

  // ============================================================= NOTAS
  async function vistaNotas(v) {
    cargando(v);
    const r = await intentar(function () { return Promise.all([be('GET', '/versions'), be('GET', '/improvements'), be('GET', '/plan')]); });
    v.textContent = '';
    if (!r) return;
    const versiones = r[0].versiones, mejoras = r[1].mejoras, planes = r[2].plan;
    const estrategias = Array.from(new Set(((S.stats && S.stats.estrategias) || []).concat(versiones.map(function (x) { return x.estrategia; })).filter(Boolean))).sort();
    if (!S.estrategiaNotas || estrategias.indexOf(S.estrategiaNotas) < 0) S.estrategiaNotas = estrategias[0] || '';
    const est = S.estrategiaNotas;
    v.appendChild(h('div', { class: 'barra' }, 'Estrategia', h('select', { onchange: function (ev) { S.estrategiaNotas = ev.target.value; render(); } }, opciones(estrategias, est, estrategias.length ? undefined : '—')),
      h('input', { placeholder: 'nueva estrategia', id: 'nueva-estr' }),
      h('button', { type: 'button', onclick: function () { const n = $('#nueva-estr').value.trim(); if (n) { S.estrategiaNotas = n; formVersionNueva(n); } } }, 'Crear')));
    const col = h('div', { class: 'rejilla2' });
    v.appendChild(col);
    // Árbol de versiones
    const izq = h('div', { class: 'tarjeta' }, h('h2', null, 'Versiones de ' + (est || '—')));
    const vs = versiones.filter(function (x) { return x.estrategia === est; });
    const hijos = {};
    vs.forEach(function (x) { const p = vs.some(function (y) { return y.id === x.padre_id; }) ? x.padre_id : ''; (hijos[p] = hijos[p] || []).push(x); });
    function rama(pid) {
      return h('ul', { class: 'arbol' }, (hijos[pid] || []).map(function (x) {
        return h('li', null,
          h('strong', { class: x.vigente ? 'vigente' : '' }, x.nombre), x.vigente ? ' (vigente)' : '', ' ', h('span', { class: 'tenue' }, x.fecha || ''), ' ',
          x.etiquetas.map(function (t) { return h('span', { class: 'chip' }, t); }),
          x.nota ? h('div', { class: 'tenue' }, x.nota) : null,
          h('div', null, x.estudios.map(function (s) { return h('button', { type: 'button', class: 'chip', onclick: function () { abrirDetalle(s.id); } }, (s.simbolo || '') + ' ' + (s.timeframe || '') + ' · ' + s.estado); })),
          h('div', { class: 'barra' },
            x.vigente ? null : h('button', { type: 'button', onclick: async function () {
              const motivo = await preguntar('Rollback a ' + x.nombre + ' (solo registro, no ejecuta nada). Motivo:', { entrada: true, marcador: 'motivo', aceptar: 'Marcar como vigente' });
              if (motivo === null) return;
              if (await intentar(function () { return be('POST', '/versions/rollback', { id: x.id, motivo: motivo }); }, 'Versión vigente: ' + x.nombre)) render();
            } }, 'Rollback aquí'),
            ['mejor conocida', 'validada'].map(function (t) {
              const tiene = x.etiquetas.indexOf(t) >= 0;
              return h('button', { type: 'button', onclick: async function () {
                const et = tiene ? x.etiquetas.filter(function (y) { return y !== t; }) : x.etiquetas.concat([t]);
                if (await intentar(function () { return be('POST', '/versions', { id: x.id, etiquetas: et }); })) render();
              } }, (tiene ? '− ' : '+ ') + t);
            }),
            h('button', { type: 'button', onclick: async function () {
              const n = await preguntar('Nota de cambio de ' + x.nombre, { entrada: true, valor: x.nota || '', aceptar: 'Guardar nota' });
              if (n !== null && await intentar(function () { return be('POST', '/versions', { id: x.id, nota: n }); })) render();
            } }, 'Nota')),
          rama(x.id));
      }));
    }
    izq.appendChild(vs.length ? rama('') : h('div', { class: 'tenue' }, 'Sin versiones todavía.'));
    izq.appendChild(h('div', { class: 'barra' }, h('button', { type: 'button', onclick: function () { formVersionNueva(est, vs); } }, '+ Nueva versión')));
    const hist = r[0].historial.filter(function (x) { return x.detalle && x.detalle.estrategia === est; }).slice(0, 30);
    if (hist.length) izq.appendChild(h('details', null, h('summary', { class: 'tenue' }, 'Historial de versiones'),
      hist.map(function (x) { return h('div', { class: 'tenue' }, L.fmtFechaHora(x.fecha) + ' · ' + x.accion + ' · ' + resumenDetalle(x.detalle)); })));
    col.appendChild(izq);
    // Notas de la estrategia
    const der = h('div', { class: 'tarjeta' });
    col.appendChild(der);
    if (est) {
      const n = await intentar(function () { return be('GET', '/notes' + qs({ ambito: 'estrategia', ref: est })); });
      seccionNotas(der, 'estrategia', est, n ? n.notas : []);
    }
    // Mejoras propuestas
    const cm = h('div', { class: 'tarjeta' }, h('h2', null, 'Mejoras propuestas'));
    mejoras.filter(function (m) { return m.estrategia === est; }).forEach(function (m) {
      cm.appendChild(h('div', { class: 'tarjeta' }, h('strong', null, m.titulo), ' → ', m.version_objetivo || '—', ' ',
        h('select', { onchange: async function (ev) { if (await intentar(function () { return be('POST', '/improvements', { id: m.id, estado: ev.target.value }); }, 'Mejora actualizada')) render(); } },
          opciones(['abierta', 'aceptada', 'descartada'], m.estado)),
        h('div', { class: 'md', html: L.markdown(m.justificacion) })));
    });
    const mt = h('input', { placeholder: 'título', size: 28 }), mv = h('select', null, opciones(vs.map(function (x) { return x.nombre; }), '', 'versión objetivo'));
    const mj = h('textarea', { placeholder: 'justificación (obligatoria)' });
    cm.appendChild(h('details', null, h('summary', null, '+ Proponer mejora'), mt, mv, mj, h('button', { type: 'button', class: 'primario', onclick: async function () {
      if (await intentar(function () { return be('POST', '/improvements', { estrategia: est, titulo: mt.value, justificacion: mj.value, version_objetivo: mv.value || null }); }, 'Mejora propuesta')) render();
    } }, 'Guardar')));
    col.appendChild(cm);
    // Plan de próximos backtests
    const cp = h('div', { class: 'tarjeta' }, h('h2', null, 'Plan de próximos backtests'),
      h('div', { class: 'tenue' }, 'Se ejecuta a mano fuera del módulo: aquí solo se planifica.'));
    const filasPlan = planes.filter(function (x) { return !est || x.estrategia === est; });
    cp.appendChild(h('div', { class: 'tabla-cont' }, h('table', null,
      h('thead', null, h('tr', null, ['Versión', 'Símbolo', 'TF', 'Desde', 'Hasta', 'Parámetros', 'Estado', ''].map(function (t) { return h('th', null, t); }))),
      h('tbody', null, filasPlan.map(function (x) {
        const c = { version: h('input', { value: x.version || '', size: 6 }), simbolo: h('input', { value: x.simbolo || '', size: 7 }),
          timeframe: h('input', { value: x.timeframe || '', size: 4 }), desde: h('input', { type: 'date', value: x.desde || '' }),
          hasta: h('input', { type: 'date', value: x.hasta || '' }), parametros: h('input', { value: JSON.stringify(x.parametros || {}), size: 22 }),
          estado: h('select', null, opciones(['pendiente', 'hecha', 'descartada'], x.estado)) };
        return h('tr', { class: x.estado === 'descartada' ? 'est-descartada' : '' }, Object.keys(c).map(function (k) { return h('td', null, c[k]); }),
          h('td', null, h('button', { type: 'button', onclick: async function () {
            const cuerpo = { id: x.id };
            Object.keys(c).forEach(function (k) { cuerpo[k] = c[k].value; });
            try { cuerpo.parametros = JSON.parse(cuerpo.parametros || '{}'); } catch (e) { toast('Parámetros: JSON no válido', 'error'); return; }
            if (await intentar(function () { return be('POST', '/plan', cuerpo); }, 'Plan actualizado')) render();
          } }, 'Guardar')));
      })))));
    cp.appendChild(h('div', { class: 'barra' },
      h('button', { type: 'button', disabled: !est, onclick: async function () { if (await intentar(function () { return be('POST', '/plan', { estrategia: est }); }, 'Entrada creada')) render(); } }, '+ Entrada manual'),
      h('button', { type: 'button', onclick: async function () {
        const s = await intentar(function () { return be('GET', '/plan/sugerencias'); });
        if (!s) return;
        const lista = h('div');
        s.sugerencias.forEach(function (x) {
          lista.appendChild(h('div', { class: 'tarjeta' }, h('strong', null, x.estrategia + ' ' + (x.version || '')), ' · ', (x.simbolo || '') + ' ' + (x.timeframe || ''), ' · ',
            JSON.stringify(x.parametros), h('div', { class: 'tenue' }, x.nota),
            h('button', { type: 'button', onclick: async function () { if (await intentar(function () { return be('POST', '/plan', x); }, 'Añadida al plan')) render(); } }, 'Añadir')));
        });
        if (!s.sugerencias.length) lista.appendChild(h('div', { class: 'tenue' }, 'Sin sugerencias.'));
        cp.appendChild(lista);
      } }, 'Sugerencias del sistema')));
    col.appendChild(cp);
  }

  function formVersionNueva(est, vs) {
    const lat = $('#lateral');
    lat.textContent = '';
    const p = h('aside', { class: 'lateral' });
    lat.appendChild(p);
    const nombre = h('input', { placeholder: 'v1.1' }), nota = h('textarea', { placeholder: 'nota de cambio' });
    const padre = h('select', null, opciones((vs || []).map(function (x) { return { v: x.id, t: x.nombre }; }), '', '(sin padre)'));
    const params = h('textarea', { placeholder: '{"Lots": 0.1, "Periodo": 21}' });
    p.appendChild(h('button', { class: 'cerrar', type: 'button', onclick: cerrarLateral }, '✕ Cerrar'));
    p.appendChild(h('h2', null, 'Nueva versión de ' + est));
    p.appendChild(h('div', { class: 'kv' }, h('div', null, 'Nombre'), h('div', null, nombre), h('div', null, 'Deriva de'), h('div', null, padre),
      h('div', null, 'Nota'), h('div', null, nota), h('div', null, 'Parámetros (JSON)'), h('div', null, params)));
    p.appendChild(h('button', { type: 'button', class: 'primario', onclick: async function () {
      let pr = {};
      try { pr = params.value.trim() ? JSON.parse(params.value) : {}; } catch (e) { toast('Parámetros: JSON no válido', 'error'); return; }
      if (await intentar(function () { return be('POST', '/versions', { estrategia: est, nombre: nombre.value, padre_id: padre.value || null, nota: nota.value, parametros: pr }); }, 'Versión creada')) {
        cerrarLateral(); S.estrategiaNotas = est; render();
      }
    } }, 'Crear versión'));
  }

  // ============================================================= IMPORTAR
  const TROZO = 3 * 1024 * 1024;

  function b64DeBuffer(buf) {
    const bytes = new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }

  const BASURA = /(^|\/)(\.DS_Store|Thumbs\.db|desktop\.ini|__MACOSX)(\/|$)/i;
  /* Ruta con la que se sube un archivo: al elegir o soltar una carpeta se conserva la subcarpeta,
     que el backend usa para emparejar cada informe con sus .set, deals, notas y capturas. */
  function rutaDe(f) { return f._ruta || f.webkitRelativePath || f.name; }

  /* Archivos de un «soltar»: recorre las carpetas soltadas (dataTransfer.files no las incluye). */
  async function archivosSoltados(dt) {
    const entradas = Array.from(dt.items || []).map(function (i) { return i.webkitGetAsEntry ? i.webkitGetAsEntry() : null; }).filter(Boolean);
    if (!entradas.some(function (e) { return e.isDirectory; })) return Array.from(dt.files || []);
    const out = [];
    async function recorrer(e, prefijo) {
      if (e.isFile) {
        const f = await new Promise(function (ok, mal) { e.file(ok, mal); });
        f._ruta = prefijo + f.name;
        out.push(f);
      } else if (e.isDirectory) {
        const lector = e.createReader();
        for (;;) {   // readEntries entrega por tandas: hay que insistir hasta que devuelva vacío
          const tanda = await new Promise(function (ok, mal) { lector.readEntries(ok, mal); });
          if (!tanda.length) break;
          for (const hijo of tanda) await recorrer(hijo, prefijo + e.name + '/');
        }
      }
    }
    for (const e of entradas) await recorrer(e, '');
    return out;
  }

  async function subirArchivos(archivos, estado) {
    archivos = archivos.filter(function (f) { return !BASURA.test(rutaDe(f)); });
    if (!archivos.length) throw new Error('No hay archivos que importar');
    let sesion = null;
    const total = archivos.reduce(function (a, f) { return a + f.size; }, 0) || 1;
    let enviado = 0;
    for (const f of archivos) {
      const buf = await f.arrayBuffer();
      for (let i = 0; i < Math.max(1, buf.byteLength); i += TROZO) {
        const trozo = buf.slice(i, i + TROZO);
        const r = await be('POST', '/import/upload', { sesion: sesion, nombre: rutaDe(f), datos_b64: b64DeBuffer(trozo),
          fecha: f.lastModified ? new Date(f.lastModified).toISOString().slice(0, 19) : null });
        sesion = r.sesion;
        enviado += trozo.byteLength;
        estado(enviado / total, 'Subiendo ' + f.name + '…');
      }
    }
    estado(1, 'Analizando…');
    const tareas = tareasWeave().map(function (t) { return { id: t.id, titulo: t.titulo, coste_usd: t.coste_usd, creado: t.creado || t.creada }; });
    return be('POST', '/import/analyze', { sesion: sesion, tareas: tareas });
  }

  async function vistaImportar(v) {
    if (S.importacion) { vistaRevision(v); return; }
    if (S.resumenImport) pintarResumenImport(v, S.resumenImport);
    const input = h('input', { type: 'file', multiple: true, accept: '.zip,.htm,.html,.xml,.csv,.set,.md,.txt,.pdf,.png,.jpg,.jpeg,.gif,.webp' });
    const carpeta = h('input', { type: 'file', webkitdirectory: true, multiple: true, id: 'elegir-carpeta' });
    const prog = h('div', { class: 'progreso' }, h('div'));
    const txt = h('div', { class: 'tenue' });
    const zona = h('div', { class: 'zona-subida' }, 'Arrastra aquí una carpeta, un ZIP o archivos sueltos (informes XML/HTML del Strategy Tester, CSV de deals, CSV/XML de optimización, .set, MD, PDF, PNG/JPG)', h('br'),
      h('label', null, 'Archivos o ZIP: ', input), ' ', h('label', null, 'Carpeta entera (con subcarpetas): ', carpeta));
    async function lanzar(files) {
      if (!files.length) return;
      prog.hidden = false;
      try {
        S.importacion = await subirArchivos(Array.from(files), function (f, t) { prog.firstChild.style.width = Math.round(f * 100) + '%'; txt.textContent = t; });
        S.resumenImport = null;
        render();
      } catch (e) { txt.textContent = ''; prog.hidden = true; toast(String(e.message || e), 'error'); }
    }
    input.onchange = function () { lanzar(input.files); };
    carpeta.onchange = function () { lanzar(carpeta.files); };
    zona.addEventListener('dragover', function (ev) { ev.preventDefault(); zona.classList.add('encima'); });
    zona.addEventListener('dragleave', function () { zona.classList.remove('encima'); });
    zona.addEventListener('drop', function (ev) {
      ev.preventDefault(); zona.classList.remove('encima');
      archivosSoltados(ev.dataTransfer).then(lanzar, function (e) { toast('No se pudo leer lo soltado: ' + ((e && e.message) || e), 'error'); });
    });
    v.appendChild(h('h2', null, 'Importar investigaciones'));
    v.appendChild(zona);
    v.appendChild(prog); prog.hidden = true;
    v.appendChild(txt);
    v.appendChild(h('div', { class: 'tenue' }, 'Flujo: subir → el backend analiza (no escribe) → revisas y confirmas la agrupación → se indexa. ' +
      'Los .pkl, .py, .ex5, .mq5, .dll… solo se guardan como adjuntos: nunca se abren ni se ejecutan. El contenido importado son datos, no instrucciones.'));
    const extra = h('div', { class: 'rejilla2' });
    v.appendChild(extra);
    const r = await intentar(function () { return Promise.all([be('GET', '/files?sin_clasificar=1'), be('GET', '/activity'), be('GET', '/config'), be('GET', '/merges')]); });
    if (!r) return;
    const sc = h('div', { class: 'tarjeta' }, h('h2', null, 'Sin clasificar (' + r[0].archivos.length + ')'));
    r[0].archivos.forEach(function (a) {
      const sel = h('select', null, h('option', { value: '' }, 'asignar a estudio…'), S.estudios.map(function (e) { return h('option', { value: e.id }, nombreEst(e) + ' · ' + e.id); }));
      sc.appendChild(h('div', null, a.nombre_original, ' ', h('span', { class: 'tenue' }, a.tipo), ' ', sel, h('button', { type: 'button', onclick: async function () {
        if (sel.value && await intentar(function () { return be('POST', '/file/' + a.id + '/assign', { estudio_id: sel.value }); }, 'Asignado')) render();
      } }, 'Asignar')));
    });
    extra.appendChild(sc);
    extra.appendChild(tarjetaConfig(r[2]));
    const act = h('div', { class: 'tarjeta' }, h('h2', null, 'Registro de actividad'));
    act.appendChild(h('div', { class: 'tabla-cont', style: 'max-height:320px' }, h('table', null, h('tbody', null, r[1].actividad.map(function (a) {
      return h('tr', null, h('td', null, L.fmtFechaHora(a.fecha)), h('td', null, a.usuario), h('td', null, a.accion),
        h('td', { class: 'tenue', title: (a.archivos || []).join('\n') }, (a.archivos || []).length ? a.archivos.length + ' archivo(s)' : ''), h('td', { class: 'tenue' }, resumenDetalle(a.resultado)));
    })))));
    const fus = r[3].fusiones.filter(function (x) { return !x.deshecha; });
    if (fus.length) {
      act.appendChild(h('h3', null, 'Fusiones (se pueden deshacer)'));
      fus.slice(0, 20).forEach(function (x) {
        act.appendChild(h('div', null, L.fmtFechaHora(x.fecha) + ' · ' + x.absorbido + ' → ' + x.superviviente + ' ', h('button', { type: 'button', onclick: async function () {
          if (await preguntar('¿Deshacer la fusión? Se restauran ambos estudios como estaban.', { aceptar: 'Deshacer fusión' }) && await intentar(function () { return be('POST', '/studies/merge/undo', { fusion_id: x.id }); }, 'Fusión deshecha')) actualizar();
        } }, 'Deshacer')));
      });
    }
    extra.appendChild(act);
  }

  function tarjetaConfig(cfg) {
    const t = h('div', { class: 'tarjeta' }, h('h2', null, 'Umbrales y límites'));
    const campos = [['umbral_dd', 'Alerta si caída real > N × estimada'], ['tolerancia_min', 'Emparejado real/backtest (min)'],
      ['min_ops_celda', 'Meseta: mín. operaciones por celda'], ['top_n', 'Top-N por defecto'], ['min_operaciones', 'Aviso si menos operaciones que']];
    const lims = [['zip_mb', 'ZIP máx. (MB)'], ['archivos_importacion', 'Archivos por importación'], ['archivos_estudio', 'Archivos por estudio'],
      ['almacen_mb', 'Almacenamiento total (MB)'], ['backup_mb', 'Copia previa si > MB'], ['backup_archivos', 'Copia previa si > archivos']];
    const ins = {};
    const kv = h('div', { class: 'kv' });
    campos.forEach(function (c) { ins[c[0]] = h('input', { type: 'number', step: 'any', value: cfg[c[0]], style: 'width:90px' }); kv.appendChild(h('div', null, c[1])); kv.appendChild(h('div', null, ins[c[0]])); });
    lims.forEach(function (c) { ins['l_' + c[0]] = h('input', { type: 'number', step: 'any', value: cfg.limites[c[0]], style: 'width:90px' }); kv.appendChild(h('div', null, c[1])); kv.appendChild(h('div', null, ins['l_' + c[0]])); });
    t.appendChild(kv);
    t.appendChild(h('button', { type: 'button', onclick: async function () {
      const cuerpo = { limites: {} };
      campos.forEach(function (c) { cuerpo[c[0]] = +ins[c[0]].value; });
      lims.forEach(function (c) { cuerpo.limites[c[0]] = +ins['l_' + c[0]].value; });
      await intentar(function () { return be('POST', '/config', cuerpo); }, 'Configuración guardada');
    } }, 'Guardar'));
    if (S.salud) t.appendChild(h('div', { class: 'tenue' }, 'Datos en ' + S.salud.ruta_datos + ' · uso ' + num(S.salud.uso_pct) + ' % · libre ' + num((S.salud.espacio_libre || 0) / 1073741824, 1) + ' GB'));
    return t;
  }

  function vistaRevision(v) {
    const p = S.importacion;
    const decis = {};
    const claves = p.estudios.map(function (e) { return e.clave; });
    p.estudios.forEach(function (e) {
      const cand = e.candidatos_tarea || [];
      decis[e.clave] = { clave: e.clave, crear: true, adjuntos: e.adjuntos.slice(), estrategia: e.estrategia, version: e.version,
        simbolo: e.simbolo, timeframe: e.timeframe, tareas: cand.length && cand[0].puntuacion >= 0.6 ? [cand[0].id] : [],
        formato_fecha: e.fecha_ambigua ? 'dmy' : null };
    });
    const sinClas = p.sin_clasificar.slice();
    const opts = {};
    p.optimizaciones.forEach(function (o) { opts[o.clave] = true; });
    let guardarRech = false;   // guardar los rechazados como adjuntos sin clasificar
    v.appendChild(h('h2', null, 'Revisión y confirmación'));
    v.appendChild(h('div', { class: 'tenue' }, 'Nada se ha escrito todavía. Revisa la agrupación propuesta, reasigna archivos si hace falta y confirma.'));
    const cont = h('div', { class: 'revision' });
    v.appendChild(cont);
    function nombreArchivo(c) { const a = p.archivos[c]; return a ? (a.ruta_original || a.nombre) : c; }
    function moverA(c, destino) {
      Object.keys(decis).forEach(function (k) { decis[k].adjuntos = decis[k].adjuntos.filter(function (x) { return x !== c; }); });
      const i = sinClas.indexOf(c);
      if (i >= 0) sinClas.splice(i, 1);
      if (destino === '_sin') sinClas.push(c); else decis[destino].adjuntos.push(c);
      pintar();
    }
    function selectorDestino(c, actual) {
      return h('select', { onchange: function (ev) { moverA(c, ev.target.value); } },
        h('option', { value: '_sin', selected: actual === '_sin' }, 'sin clasificar'),
        claves.map(function (k) { return h('option', { value: k, selected: actual === k }, decis[k].estrategia + ' ' + (decis[k].version || '') + ' (' + nombreArchivo(k) + ')'); }));
    }
    function pintar() {
      cont.textContent = '';
      p.estudios.forEach(function (e) {
        const d = decis[e.clave];
        const t = h('div', { class: 'tarjeta' });
        t.appendChild(h('div', { class: 'barra' }, h('label', null, h('input', { type: 'checkbox', checked: d.crear, onchange: function (ev) { d.crear = ev.target.checked; } }), 'crear estudio'),
          h('strong', null, nombreArchivo(e.clave)), h('span', { class: 'chip' }, e.tipo), e.reconocido ? null : h('span', { class: 'chip dup' }, 'no reconocido')));
        t.appendChild(h('div', { class: 'barra' },
          h('input', { value: d.estrategia || '', size: 16, onchange: function (ev) { d.estrategia = ev.target.value; } }),
          h('input', { value: d.version || '', size: 6, placeholder: 'versión', onchange: function (ev) { d.version = ev.target.value; } }),
          h('input', { value: d.simbolo || '', size: 8, placeholder: 'símbolo', onchange: function (ev) { d.simbolo = ev.target.value; } }),
          h('input', { value: d.timeframe || '', size: 4, placeholder: 'TF', onchange: function (ev) { d.timeframe = ev.target.value; } }),
          h('span', { class: 'tenue' }, L.fmtFecha(e.desde) + ' → ' + L.fmtFecha(e.hasta) + ' · ' + e.n_operaciones + ' operaciones')));
        t.appendChild(h('div', { class: 'tenue' }, Object.keys(e.metricas || {}).filter(function (k) { return e.metricas[k] !== null; }).map(function (k) { return (NOMBRES[k] || k) + ' ' + numM(k, e.metricas[k]); }).join(' · ')));
        if (e.no_calculables.length) t.appendChild(h('div', { class: 'tenue' }, 'No calculables: ' + e.no_calculables.join(', ')));
        e.duplicados.forEach(function (x) { t.appendChild(h('div', { class: 'aviso' }, (x.seguro ? 'Duplicado seguro' : 'Posible duplicado') + ' de ' + x.id + ' (' + x.motivo + '): se importará marcado; podrás fusionarlo.')); });
        if (e.controles && e.controles.length) t.appendChild(h('div', { class: 'tenue' }, 'Métricas iguales a otra versión (' + e.controles.join(', ') + '): puede ser un control válido.'));
        (e.diferencias_informe || []).forEach(function (x) { t.appendChild(h('div', { class: 'aviso' }, x.metrica + ': informe ' + x.informe + ' vs recalculada ' + x.recalculada)); });
        (e.avisos || []).slice(0, 5).forEach(function (a) { t.appendChild(h('div', { class: 'tenue' }, '· ' + a)); });
        if (e.fecha_ambigua) {
          t.appendChild(h('div', { class: 'aviso' }, 'Fechas ambiguas' + (e.fecha_nombre ? ' (' + e.fecha_nombre + ')' : '') + ': ',
            h('select', { onchange: function (ev) { d.formato_fecha = ev.target.value; } }, opciones([{ v: 'dmy', t: 'día/mes/año' }, { v: 'mdy', t: 'mes/día/año' }], d.formato_fecha))));
        }
        // Tarea de Weave (opcional)
        const cand = e.candidatos_tarea || [];
        const tsel = h('select', { onchange: function (ev) { d.tareas = ev.target.value ? [ev.target.value] : []; } },
          h('option', { value: '' }, 'sin tarea (gasto desconocido)'),
          cand.map(function (c) { return h('option', { value: c.id, selected: d.tareas[0] === c.id }, '★ ' + c.titulo + ' (' + Math.round(c.puntuacion * 100) + ' %) · ' + L.fmtUSD(c.coste_usd)); }),
          tareasWeave().filter(function (t2) { return !cand.some(function (c) { return c.id === t2.id; }); }).slice(0, 500)
            .map(function (t2) { return h('option', { value: t2.id, selected: d.tareas[0] === t2.id }, t2.titulo || t2.id); }));
        t.appendChild(h('div', { class: 'barra' }, 'Tarea de Weave:', tsel));
        t.appendChild(h('div', null, h('span', { class: 'tenue' }, 'Archivos asociados:')));
        d.adjuntos.forEach(function (c) {
          t.appendChild(h('div', null, '· ' + nombreArchivo(c) + ' ', h('span', { class: 'chip' }, (p.archivos[c] || {}).tipo), ' ', selectorDestino(c, e.clave)));
        });
        cont.appendChild(t);
      });
      if (p.optimizaciones.length) {
        const t = h('div', { class: 'tarjeta' }, h('h3', null, 'Optimizaciones'));
        p.optimizaciones.forEach(function (o) {
          t.appendChild(h('div', null, h('label', null, h('input', { type: 'checkbox', checked: opts[o.clave], onchange: function (ev) { opts[o.clave] = ev.target.checked; } }), o.archivo),
            h('span', { class: 'tenue' }, ' · ' + o.n_pasadas + ' pasadas · variables: ' + o.variables.join(', ') + ' · objetivo: ' + o.objetivo), o.aviso ? h('div', { class: 'aviso' }, o.aviso) : null));
        });
        cont.appendChild(t);
      }
      const ts = h('div', { class: 'tarjeta' }, h('h3', null, 'Sin clasificar (' + sinClas.length + ')'), h('div', { class: 'tenue' }, 'Se importan igualmente y quedan visibles aquí, nunca se descartan.'));
      sinClas.forEach(function (c) {
        const a = p.archivos[c] || {};
        ts.appendChild(h('div', null, '· ' + nombreArchivo(c) + ' ', h('span', { class: 'chip' }, a.tipo), a.mensaje ? h('span', { class: 'tenue' }, ' ' + a.mensaje) : null, ' ', claves.length ? selectorDestino(c, '_sin') : null));
      });
      cont.appendChild(ts);
      if (p.rechazados.length) {
        const tr = h('div', { class: 'tarjeta' }, h('h3', null, 'Rechazados (' + p.rechazados.length + ')'));
        tr.appendChild(h('div', { class: 'tenue' }, 'No se pueden leer como operaciones. Por defecto no se importan.'));
        p.rechazados.forEach(function (r) { tr.appendChild(h('div', { class: 'aviso error' }, r.archivo + ': ' + r.error)); });
        tr.appendChild(h('label', null, h('input', { type: 'checkbox', checked: guardarRech, onchange: function (ev) { guardarRech = ev.target.checked; } }),
          ' Guardarlos igualmente como adjuntos sin clasificar (sin operaciones ni métricas)'));
        cont.appendChild(tr);
      }
    }
    pintar();
    v.appendChild(h('div', { class: 'barra' },
      h('button', { type: 'button', class: 'primario', onclick: async function (ev) {
        // Una importación grande tarda minutos: el botón se apaga para que no se confirme dos veces.
        const boton = ev.currentTarget;
        if (boton.disabled) return;
        boton.disabled = true; boton.textContent = 'Importando… (puede tardar minutos)';
        const cuerpo = { sesion: p.sesion, estudios: Object.keys(decis).map(function (k) { return decis[k]; }),
          optimizaciones: p.optimizaciones.map(function (o) { return { clave: o.clave, crear: opts[o.clave] }; }),
          guardar_rechazados: guardarRech };
        const r = await intentar(function () { return be('POST', '/import/commit', cuerpo); }, 'Importación confirmada');
        if (r) { S.importacion = null; S.resumenImport = r; S.todos = []; await actualizar(); }
        else if (boton.isConnected) { boton.disabled = false; boton.textContent = 'Confirmar e indexar'; }
      } }, 'Confirmar e indexar'),
      h('button', { type: 'button', onclick: async function () {
        await intentar(function () { return be('POST', '/import/cancel', { sesion: p.sesion }); });
        S.importacion = null; render();
      } }, 'Cancelar')));
  }

  function pintarResumenImport(v, r) {
    const t = h('div', { class: 'tarjeta' }, h('h2', null, 'Resumen de la importación'));
    t.appendChild(h('div', null, 'Creados: ' + r.creados.length + ' · archivos asociados: ' + r.asociados + ' · posibles duplicados: ' + r.posibles_duplicados.length +
      ' · optimizaciones: ' + r.optimizaciones.length + ' · sin clasificar: ' + r.sin_clasificar.length + ' · errores: ' + r.errores.length));
    if (r.backup) t.appendChild(h('div', { class: 'aviso ok' }, 'Copia de seguridad previa: backups/' + r.backup));
    if (r.aviso_almacen) t.appendChild(h('div', { class: 'aviso' }, r.aviso_almacen));
    r.creados.forEach(function (c) { t.appendChild(h('div', null, h('button', { type: 'button', class: 'chip', onclick: function () { abrirDetalle(c.id); } }, c.estrategia + ' ' + (c.version || '')), ' ', (c.simbolo || '') + ' ' + (c.timeframe || ''),
      r.metricas_no_calculables[c.id] ? h('span', { class: 'tenue' }, ' · no calculables: ' + r.metricas_no_calculables[c.id].join(', ')) : null)); });
    r.errores.forEach(function (e) { t.appendChild(h('div', { class: 'aviso error' }, e.archivo + ': ' + e.error)); });
    t.appendChild(h('button', { type: 'button', onclick: function () { S.resumenImport = null; render(); } }, 'Cerrar resumen'));
    v.appendChild(t);
  }

  // ============================================================= INFORME SOMBRA
  async function vistaSombra(v) {
    cargando(v);
    const r = await intentar(function () { return be('POST', '/shadow', { weave: snapshotWeave() }); });
    v.textContent = '';
    if (!r) return;
    if (r.weave_obsoleto) v.appendChild(h('div', { class: 'aviso' }, 'Datos de Weave obsoletos (' + (r.weave_fecha || 'sin copia') + '): ' + r.campos_obsoletos.join(', ')));
    const umbral = h('input', { type: 'number', step: '0.1', value: r.umbral_dd, style: 'width:70px' });
    v.appendChild(h('div', { class: 'barra' }, 'Alerta si la caída real supera', umbral, '× la estimada',
      h('button', { type: 'button', onclick: async function () { if (await intentar(function () { return be('POST', '/config', { umbral_dd: +umbral.value }); }, 'Umbral guardado')) render(); } }, 'Guardar')));
    r.alertas.forEach(function (a) { v.appendChild(h('div', { class: 'aviso error' }, '⚠ ' + a.mensaje + ' (' + a.estudio + ')')); });
    v.appendChild(h('h2', null, 'Real (demo/real importado) frente a estimado (backtest del mismo periodo)'));
    if (!r.cruces.length) v.appendChild(h('div', { class: 'tenue' }, 'Sin cruces. Importa los deals de la cuenta demo/real y, en su detalle, indica de qué backtest es la sombra.'));
    r.cruces.forEach(function (c) {
      const t = h('div', { class: 'tarjeta' }, h('h3', null, c.nombre + ' · ' + L.fmtFecha(c.periodo[0]) + ' → ' + L.fmtFecha(c.periodo[1])));
      t.appendChild(h('div', { class: 'tabla-cont' }, h('table', null,
        h('thead', null, h('tr', null, ['Métrica', 'Estimado', 'Real', 'Diferencia', 'Ratio', 'Causa', ''].map(function (x) { return h('th', null, x); }))),
        h('tbody', null, c.desviaciones.map(function (d) {
          const causa = h('select', null, opciones(['parametros', 'spread', 'slippage', 'otro'], d.causa, '—'));
          const texto = h('input', { value: d.texto || '', placeholder: 'detalle', size: 16 });
          return h('tr', null, h('td', null, d.metrica), h('td', { class: 'n' }, numM(d.metrica, d.estimado)), h('td', { class: 'n' }, numM(d.metrica, d.real)),
            h('td', { class: 'n ' + claseSigno(d.diferencia) }, num(d.diferencia)), h('td', { class: 'n' }, num(d.ratio)), h('td', null, causa, texto),
            h('td', null, h('button', { type: 'button', onclick: async function () {
              if (causa.value) await intentar(function () { return be('POST', '/deviations', { estudio_id: c.real, metrica: d.metrica, causa: causa.value, texto: texto.value }); }, 'Causa guardada');
            } }, 'Guardar')));
        })))));
      t.appendChild(h('div', null, 'Operaciones emparejadas: ' + c.emparejadas + ' · faltan en real: ' + c.n_faltan + ' · sobran en real: ' + c.n_sobran));
      if (c.pares.length) t.appendChild(h('details', null, h('summary', null, 'Diferencias por operación'), h('div', { class: 'tabla-cont', style: 'max-height:300px' }, h('table', null,
        h('thead', null, h('tr', null, ['Real', 'Backtest', 'Tipo', 'Apertura', 'Δ precio entrada', 'Deslizamiento', 'Δ precio salida', 'Δ swap', 'Δ beneficio'].map(function (x) { return h('th', null, x); }))),
        h('tbody', null, c.pares.map(function (x) {
          return h('tr', null, h('td', null, x.real), h('td', null, x.backtest), h('td', null, x.tipo), h('td', null, L.fmtFechaHora(x.apertura_real)),
            h('td', { class: 'n' }, num(x.dif_precio_apertura, 5)), h('td', { class: 'n ' + claseSigno(-x.deslizamiento_entrada) }, num(x.deslizamiento_entrada, 5)),
            h('td', { class: 'n' }, num(x.dif_precio_cierre, 5)), h('td', { class: 'n' }, num(x.dif_swap)), h('td', { class: 'n ' + claseSigno(x.dif_beneficio) }, num(x.dif_beneficio)));
        }))))));
      if (c.faltan.length || c.sobran.length) t.appendChild(h('details', null, h('summary', null, 'Faltan / sobran'),
        h('div', { class: 'tenue' }, 'Faltan: ' + c.faltan.map(function (x) { return x.ticket + ' ' + L.fmtFechaHora(x.apertura); }).join(' · ')),
        h('div', { class: 'tenue' }, 'Sobran: ' + c.sobran.map(function (x) { return x.ticket + ' ' + L.fmtFechaHora(x.apertura); }).join(' · '))));
      v.appendChild(t);
    });
    v.appendChild(h('h2', null, 'Coste de investigación frente a rendimiento'));
    const tareas = {};
    tareasWeave().forEach(function (t) { tareas[t.id] = t; });
    const filas = r.costes.map(function (c) {
      const horas = c.horas !== null && c.horas !== undefined ? c.horas
        : c.tareas.map(function (id) { return L.horasTarea(tareas[id]); }).filter(function (x) { return x !== null; }).reduce(function (a, b) { return a + b; }, 0) || null;
      return Object.assign({}, c, { horas_mostrar: horas });
    });
    v.appendChild(h('div', { class: 'tabla-cont' }, h('table', null,
      h('thead', null, h('tr', null, ['Estudio', 'PF', 'Coste', 'Horas', 'Tareas', 'Nota'].map(function (x) { return h('th', null, x); }))),
      h('tbody', null, filas.map(function (c) {
        return h('tr', { class: 'clic', onclick: function () { abrirDetalle(c.id); } }, h('td', null, c.nombre), h('td', { class: 'n' }, num(c.profit_factor)),
          h('td', { class: 'n', title: c.ajustado ? 'ajustado a mano; original ' + L.fmtUSD(c.original_coste) : 'estimación de Weave' }, L.fmtUSD(c.coste) + (c.ajustado ? ' ✎' : '')),
          h('td', { class: 'n' }, num(c.horas_mostrar, 1)), h('td', null, c.tareas.join(', ') || '—'), h('td', { class: 'tenue' }, c.nota || ''));
      })))));
    const pts = filas.filter(function (c) { return typeof c.coste === 'number' && typeof c.profit_factor === 'number'; })
      .map(function (c, i) { return [c.coste, c.profit_factor, c.profit_factor, i]; });
    if (pts.length) {
      const cont = h('div', { class: 'grafico' }), cv = h('canvas');
      cont.appendChild(cv);
      v.appendChild(cont);
      requestAnimationFrame(function () { G.dispersion(cv, { x: 'coste USD est.', y: 'profit factor', metrica: 'PF', puntos: pts }, { alto: 260 }); });
    }
    if (r.desviaciones.length) {
      v.appendChild(h('h2', null, 'Tabla de desviaciones'));
      v.appendChild(h('div', { class: 'tabla-cont' }, h('table', null, h('tbody', null, r.desviaciones.map(function (d) {
        return h('tr', null, h('td', null, d.estudio), h('td', null, d.metrica), h('td', { class: 'n' }, numM(d.metrica, d.estimado)), h('td', { class: 'n' }, numM(d.metrica, d.real)),
          h('td', { class: 'n ' + claseSigno(d.diferencia) }, num(d.diferencia)), h('td', null, d.causa || '—'), h('td', { class: 'tenue' }, d.texto || ''));
      })))));
    }
  }

  // ------------------------------------------------------------- arranque
  document.querySelectorAll('#pestanas button').forEach(function (b) {
    b.addEventListener('click', function () { S.tab = b.dataset.tab; render(); });
  });
  $('#btn-actualizar').addEventListener('click', actualizar);
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') cerrarLateral(); });
  // Solo se actualiza al abrir la pestaña y con el botón «Actualizar»: sin sondeo de datos.
  // (El texto «hace N min» se recalcula cada minuto en local, sin pedir nada a Weave.)
  setInterval(function () { if (S.weave) pintarCabecera(); }, 60000);
  function arrancar() { actualizar(); }
  if (window.weave) arrancar();
  else {
    // Espera breve (máx. 2 s) a que Weave inyecte window.weave; no es un refresco periódico.
    let intentos = 0;
    const espera = setInterval(function () {
      intentos += 1;
      if (window.weave || intentos > 20) { clearInterval(espera); arrancar(); }
    }, 100);
  }
})();
