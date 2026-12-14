const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const sandbox = {
  esCadenaNoVacia(valor) {
    return typeof valor === 'string' && valor.trim().length > 0;
  },
  esObjetoPlano(valor) {
    return valor !== null && typeof valor === 'object' && !Array.isArray(valor);
  },
  registrarInfo() {},
  registrarError() {},
  registrarAdvertencia() {}
};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync('AppsScript/Respaldo.gs', 'utf8'), sandbox);
vm.runInContext(
  fs.readFileSync('AppsScript/ValidadorRespuesta.gs', 'utf8'),
  sandbox
);

const contenido = [
  'Dayli Inversiones RP',
  'Invitado usuario@example.com',
  'Resumen',
  'La reunión revisó el cronograma y los documentos pendientes.',
  'Coordinación de actividades',
  'El equipo acordó continuar con la revisión durante la semana.',
  'Próximos pasos',
  'Rosita: Revisar la matriz de planificación.',
  'Confirmar la disponibilidad de la sala.',
  'Transcripción',
  '00:00:00'
].join('\n');

const resultado = sandbox.construirRespuestaActaRespaldo(
  contenido,
  { idEjecucion: 'prueba-respaldo' }
);
assert.strictEqual(resultado.exito, true);
const acta = JSON.parse(resultado.datos.respuestaTexto);
assert.strictEqual(acta.titulo, 'Dayli Inversiones RP');
assert.strictEqual(acta.acuerdos.length, 2);
assert.strictEqual(acta.acuerdos[0].numero, 1);
assert.strictEqual(acta.tareas.length, 2);
assert.strictEqual(acta.tareas[0].responsable, 'Rosita');
assert.strictEqual(
  acta.tareas[0].descripcion,
  'Revisar la matriz de planificación.'
);
assert.strictEqual(acta.tareas[1].responsable, '');
assert.strictEqual(acta.participantes.length, 0);
assert.strictEqual(
  sandbox.validarRespuestaActa(
    resultado.datos.respuestaTexto,
    { idEjecucion: 'prueba-respaldo' }
  ).exito,
  true
);

console.log('Respaldo.test.js: extracción determinista correcta.');
