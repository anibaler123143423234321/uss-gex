import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

// Carga los componentes TSX sin abrir puertos ni ejecutar efectos de red.
const vite = await createServer({
  configFile: false,
  envFile: false,
  server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
after(() => vite.close());
const { default: MenuOpciones } = await vite.ssrLoadModule('/src/components/MenuOpciones.tsx');
const { responderSobreAcreditacion } = await vite.ssrLoadModule('/src/components/CinfAgentChat.tsx');
const { PLANES_COMPUTACION, estaPlazoVencido, mezclarPlanes, urlPreinscripcionWhatsApp } = await vite.ssrLoadModule('/src/data/planesComputacion.ts');
const limite = '2026-12-25T23:59';
const cerrados = PLANES_COMPUTACION.map((p) => ({ ...p, fechaLimite: limite }));
const menu = (planes, plan = null) => renderToStaticMarkup(createElement(MenuOpciones, { planes, plan, estudiante: null }));
const enlacesWhatsApp = (html) => [...html.matchAll(/href="(https:\/\/wa\.me\/51951450581\?text=[^"]+)"/g)].map((m) => m[1]);

test('el cierre usa hora de Lima y las fechas inválidas no habilitan un registro', (t) => {
  const reloj = t.mock.method(Date, 'now', () => Date.parse('2026-12-26T04:58:59.999Z'));
  assert.equal(estaPlazoVencido(limite), false);
  reloj.mock.mockImplementation(() => Date.parse('2026-12-26T04:59:00.001Z'));
  assert.equal(estaPlazoVencido(limite), true);
  for (const fecha of [undefined, '', '2027-02-30T23:59', '2027-01-01T24:00']) {
    assert.equal(estaPlazoVencido(fecha), true);
  }
});

test('tras el cierre las cuatro tarjetas ofrecen su WhatsApp y ningún formulario permite registrarse', (t) => {
  t.mock.method(Date, 'now', () => Date.parse('2026-12-28T12:00:00-05:00'));
  const htmlMenu = menu(cerrados);
  const enlaces = enlacesWhatsApp(htmlMenu);
  assert.equal(new Set(enlaces).size, 4);
  assert.deepEqual(enlaces, cerrados.map((p) => urlPreinscripcionWhatsApp(p.id)));
  for (const enlace of enlaces) {
    assert.match(new URL(enlace).searchParams.get('text'), /Yo, \[Apellidos y nombres\],/);
  }
  for (const plan of cerrados) {
    const html = menu(cerrados, plan.id);
    assert.match(html, /Ya no se reciben nuevas solicitudes/);
    assert.doesNotMatch(html, /<form|type="submit"|id="gex-celular"/);
    assert.deepEqual(enlacesWhatsApp(html), [urlPreinscripcionWhatsApp(plan.id)]);
  }
  assert.match(responderSobreAcreditacion('¿Puedo registrarme?', cerrados), /plazo de inscripción finalizó/);
  assert.match(responderSobreAcreditacion('¿Puedo registrarme?', cerrados), /Preinscripción por WhatsApp/);
  assert.match(responderSobreAcreditacion('¿Puedo solicitar convalidación?', cerrados), /Preinscripción por WhatsApp/);
});

test('el borrador de cada opción conserva el mensaje completo y el nombre de la ficha', () => {
  const nombre = 'Muñoz Peña, Ana María & José';
  const mensaje = (id) => {
    const url = new URL(urlPreinscripcionWhatsApp(id, '  ' + nombre + '  '));
    assert.equal(url.origin + url.pathname, 'https://wa.me/51951450581');
    assert.deepEqual([...url.searchParams.keys()], ['text']);
    return url.searchParams.get('text');
  };
  assert.equal(mensaje('gex'), `COMPROMISO DE PREINSCRIPCIÓN

Yo, ${nombre}, manifiesto mi interés en preinscribirme en el curso Computación para Gente con Experiencia, cuyo inicio está previsto para el 08 de enero.`);
  assert.equal(mensaje('validacion'), `PREINSCRIPCIÓN PARA EVALUACIÓN DOCUMENTARIA

Yo, ${nombre}, manifiesto mi interés en iniciar el proceso de preinscripción para la validación de mi documentación académica, considerando que cuento con el título de Técnico Profesional en Computación.

Me comprometo a presentar la documentación necesaria para su revisión y evaluación correspondiente.`);
  assert.ok(mensaje('convalidacion').startsWith(`PREINSCRIPCIÓN PARA CONVALIDACIÓN\n\nYo, ${nombre},`));
  assert.ok(mensaje('protech').startsWith(`PREINSCRIPCIÓN PARA PROTECH XP\n\nYo, ${nombre},`));
});

test('antes del cierre no se ofrece preinscripción por WhatsApp', (t) => {
  t.mock.method(Date, 'now', () => Date.parse('2026-12-25T23:58:59-05:00'));
  assert.deepEqual(enlacesWhatsApp(menu(cerrados)), []);
  for (const { id } of cerrados) {
    assert.deepEqual(enlacesWhatsApp(menu(cerrados, id)), []);
  }
});

test('la consulta sobre cuándo pagar distingue los requisitos de Validación y Convalidación', () => {
  const respuesta = responderSobreAcreditacion('¿Cuándo pago la convalidación?', cerrados);
  assert.match(respuesta, /aprobada la entrevista/);
  assert.match(respuesta, /revisión de la documentación/);
});

test('una ampliación de GEX solo habilita el plan elegido en el panel', (t) => {
  t.mock.method(Date, 'now', () => Date.parse('2026-12-28T12:00:00-05:00'));
  const planes = cerrados.map((p) => p.id === 'gex' ? { ...p, fechaLimite: '2027-01-04T18:00' } : p);
  assert.deepEqual(enlacesWhatsApp(menu(planes)), planes.filter((p) => p.id !== 'gex').map((p) => urlPreinscripcionWhatsApp(p.id)));
  assert.match(menu(planes, 'gex'), /id="gex-celular"/);
  assert.match(responderSobreAcreditacion('¿Cómo me inscribo a validación?', planes), /plazo de inscripción finalizó/);
});

test('Programa GEX muestra el 8 de enero de 2027 como inicio y actualiza el resumen anterior guardado', () => {
  const html = menu(cerrados);
  assert.match(html, /8 ene 2027/);
  assert.match(html, /viernes 8 de enero de 2027/);

  const mezclados = mezclarPlanes([
    { id: 'gex', resumen: 'Programa único del año: 8 meses desde el 4 de enero, con clases en vivo los viernes de 7 a 10 p. m.' },
  ]);
  const gex = mezclados.find((p) => p.id === 'gex');
  assert.match(gex.resumen, /8 de enero/);
  assert.equal(gex.programa.inicio, '2027-01-08');

  const respuesta = responderSobreAcreditacion('¿Cuándo inicia GEX?', mezclados);
  assert.match(respuesta, /8 de enero/);
  assert.match(respuesta, /viernes 8 de enero de 2027/);
  assert.doesNotMatch(respuesta, /4 de enero/);
});
