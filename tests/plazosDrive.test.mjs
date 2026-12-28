import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const codigo = readFileSync(new URL('../google-apps-script/Code.gs', import.meta.url), 'utf8');
const planes = [
  ['gex', 'Computación GEX', 'Computación GEX (Examen)'],
  ['validacion', 'Validación', 'Validación (Examen) · Entrevista: miércoles (Mañana)'],
  ['convalidacion', 'Convalidación', 'Convalidación de Cursos'],
  ['protech', 'PROTECH XP', 'PROTECH XP (Examen)'],
];

function simular(tramite, abierto, sinConexion = false) {
  const filas = [];
  const hoja = {
    getLastRow: () => filas.length + 1,
    getRange: () => ({ getValue: () => 'Fecha y Hora' }),
    appendRow: (fila) => filas.push(fila),
  };
  const config = planes.map(([id, nombre]) => ({ id, nombre }));
  const registroAbierto = Object.fromEntries(planes.map(([id]) => [id, id === abierto]));
  const contexto = {
    UrlFetchApp: { fetch: () => {
      if (sinConexion) throw new Error('Sin conexión');
      return { getContentText: () => JSON.stringify({ success: true, data: { planes: config }, registroAbierto }) };
    } },
    ContentService: { MimeType: {}, createTextOutput: (str) => ({ setMimeType: () => JSON.parse(str) }) },
    LockService: { getScriptLock: () => ({ waitLock() {} }) },
  };
  runInNewContext(codigo, contexto);
  contexto.getOrCreateSpreadsheet = () => ({ getSheetByName: () => hoja, getUrl: () => 'hoja-de-prueba' });
  const contents = JSON.stringify({ 'Trámite / Plan': tramite, 'Fecha y Hora': '20/12/2026 12:00' });
  const resultado = contexto.doPost({ postData: { contents } });
  return { resultado, filas };
}

test('Drive no guarda filas fuera de plazo aunque se envíe una fecha anterior', () => {
  for (const [, , tramite] of planes) {
    const { resultado, filas } = simular(tramite);
    assert.equal(filas.length, 0);
    assert.match(resultado.error, /plazo.*finaliz/i);
  }
});

test('Drive solo admite el trámite cuyo plazo está vigente', () => {
  for (const [id, , tramite] of planes) {
    const { resultado, filas } = simular(tramite, id);
    assert.equal(resultado.status, 'success');
    assert.equal(filas.length, 1);
    assert.equal(filas[0][6], tramite);
    assert.equal(simular(tramite, id === 'gex' ? 'protech' : 'gex').filas.length, 0);
  }
});

test('Drive no escribe si el trámite es desconocido o la configuración no responde', () => {
  assert.equal(simular('Desconocido', 'gex').filas.length, 0);
  assert.equal(simular(planes[0][2], 'gex', true).filas.length, 0);
});
