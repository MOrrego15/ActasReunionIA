const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

function cargarSandbox(modelo) {
  let cargaEnviada;
  const sandbox = {
    obtenerConfiguracion() {
      return { openAI: { apiKey: 'clave-prueba', modelo } };
    },
    esCadenaNoVacia(valor) {
      return typeof valor === 'string' && valor.trim().length > 0;
    },
    esObjetoPlano(valor) {
      return valor !== null && typeof valor === 'object' &&
        !Array.isArray(valor);
    },
    UrlFetchApp: {
      fetch(url, opciones) {
        cargaEnviada = JSON.parse(opciones.payload);
        return {
          getResponseCode() { return 200; },
          getContentText() {
            return JSON.stringify({
              choices: [{ message: { content: '{}' } }]
            });
          }
        };
      }
    },
    registrarError() {},
    registrarInfo() {}
  };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync('AppsScript/OpenAI.gs', 'utf8'), sandbox);
  return { sandbox, obtenerCarga: () => cargaEnviada };
}

const mensajes = [
  { role: 'system', content: 'Instrucción de prueba.' },
  { role: 'user', content: 'Contenido de prueba.' }
];
const contexto = { idEjecucion: 'ejecucion-prueba' };

const compatible = cargarSandbox('gpt-4.1-mini');
assert.strictEqual(
  compatible.sandbox.solicitarActaEstructurada(mensajes, contexto).exito,
  true
);
assert.strictEqual(compatible.obtenerCarga().model, 'gpt-4.1-mini');
assert.strictEqual(
  Object.prototype.hasOwnProperty.call(
    compatible.obtenerCarga(),
    'reasoning_effort'
  ),
  false
);

const razonamiento = cargarSandbox('gpt-5-mini-2025-08-07');
assert.strictEqual(
  razonamiento.sandbox.solicitarActaEstructurada(mensajes, contexto).exito,
  true
);
assert.strictEqual(
  razonamiento.obtenerCarga().model,
  'gpt-5-mini-2025-08-07'
);
assert.strictEqual(razonamiento.obtenerCarga().reasoning_effort, 'minimal');

console.log('OpenAIConfiguracion.test.js: modelo configurado respetado.');
