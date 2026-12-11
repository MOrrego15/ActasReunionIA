const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const solicitudes = [];
const sandbox = {
  esCadenaNoVacia: (valor) => typeof valor === 'string' && valor.trim().length > 0,
  esObjetoPlano: (valor) => valor !== null && typeof valor === 'object' && !Array.isArray(valor),
  obtenerConfiguracion: () => ({
    openAI: { apiKey: 'clave-prueba', modelo: 'gpt-5' }
  }),
  UrlFetchApp: {
    fetch: (url, opciones) => {
      const solicitud = { url, opciones, carga: JSON.parse(opciones.payload) };
      solicitudes.push(solicitud);
      if (solicitudes.length === 1) {
        return {
          getResponseCode: () => 404,
          getContentText: () => JSON.stringify({ error: { code: 'model_not_found' } })
        };
      }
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
assert.strictEqual(solicitudes.length, 2);
assert.strictEqual(solicitudes[0].url, 'https://api.openai.com/v1/responses');
assert.strictEqual(solicitudes[0].carga.model, 'gpt-5');
assert.strictEqual(solicitudes[1].carga.model, 'gpt-4o-mini');
assert.strictEqual(solicitudes[1].carga.reasoning, undefined);
assert.deepStrictEqual(
  JSON.parse(JSON.stringify(solicitudes[1].carga.input)),
  [{ role: 'user', content: 'Contenido de prueba' }]
);
assert.strictEqual(solicitudes[1].carga.text.format.type, 'json_schema');

console.log('OpenAIConfiguracion.test.js: modelo configurado respetado.');
