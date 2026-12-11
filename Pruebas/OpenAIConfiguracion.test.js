const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

let solicitud;
const sandbox = {
  esCadenaNoVacia: (valor) => typeof valor === 'string' && valor.trim().length > 0,
  esObjetoPlano: (valor) => valor !== null && typeof valor === 'object' && !Array.isArray(valor),
  obtenerConfiguracion: () => ({
    openAI: { apiKey: 'clave-prueba', modelo: 'gpt-5' }
  }),
  UrlFetchApp: {
    fetch: (url, opciones) => {
      solicitud = { url, opciones, carga: JSON.parse(opciones.payload) };
      return {
        getResponseCode: () => 200,
        getContentText: () => JSON.stringify({
          output: [{
            type: 'message',
            content: [{ type: 'output_text', text: '{}' }]
          }]
        })
      };
    }
  },
  registrarInfo: () => {},
  registrarError: () => {},
  console: { log: () => {} }
};

vm.createContext(sandbox);
vm.runInContext(fs.readFileSync('AppsScript/OpenAI.gs', 'utf8'), sandbox);

const resultado = sandbox.solicitarActaEstructurada(
  [{ role: 'user', content: 'Contenido de prueba' }],
  { idEjecucion: 'ejecucion-prueba' }
);

assert.strictEqual(resultado.exito, true);
assert.strictEqual(solicitud.url, 'https://api.openai.com/v1/responses');
assert.strictEqual(solicitud.carga.model, 'gpt-5');
assert.notStrictEqual(solicitud.carga.model, 'gpt-5-mini-2025-08-07');
assert.deepStrictEqual(
  JSON.parse(JSON.stringify(solicitud.carga.input)),
  [{ role: 'user', content: 'Contenido de prueba' }]
);
assert.strictEqual(solicitud.carga.text.format.type, 'json_schema');

console.log('OpenAIConfiguracion.test.js: modelo configurado respetado.');
