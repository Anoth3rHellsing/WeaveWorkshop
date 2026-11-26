/* Laboratorio MT5 — Web Worker local: agrupa en píxeles las dispersiones grandes
 * (más de 20 000 pasadas) para no bloquear la pestaña. Sin red: solo lib.js local. */
/* global importScripts, LabLib */
importScripts('lib.js');
self.onmessage = function (ev) {
  const d = ev.data || {};
  const puntos = d.puntos || [];
  const total = puntos.length;
  const trozo = 20000;
  const parciales = [];
  for (let i = 0; i < total; i += trozo) {
    parciales.push.apply(parciales, puntos.slice(i, i + trozo));
    self.postMessage({ progreso: Math.min(1, (i + trozo) / Math.max(1, total)) });
  }
  const celdas = LabLib.binarPuntos(parciales, d.ancho, d.alto, d.rx, d.ry);
  self.postMessage({ hecho: true, celdas: celdas, id: d.id });
};
