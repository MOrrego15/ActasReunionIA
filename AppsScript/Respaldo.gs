/**
 * Construye el contrato mínimo del acta directamente desde una nota Gemini
 * cuando OpenAI devuelve una negativa explícita. No llama servicios externos.
 */

const RESPALDO_CODIGOS_ERROR = Object.freeze({
  PARAMETRO_INVALIDO: 'RESPALDO_PARAMETRO_INVALIDO',
  CONTEXTO_INVALIDO: 'RESPALDO_CONTEXTO_INVALIDO',
  CONTENIDO_INSUFICIENTE: 'RESPALDO_CONTENIDO_INSUFICIENTE',
  ERROR: 'RESPALDO_ERROR'
});

function construirRespuestaActaRespaldo(contenidoFuente, contexto) {
  if (!esCadenaNoVacia(contenidoFuente)) {
    return _respaldoError(
      RESPALDO_CODIGOS_ERROR.PARAMETRO_INVALIDO,
      'El contenido fuente no es válido.',
      undefined
    );
  }
  if (!esObjetoPlano(contexto) ||
    Object.keys(contexto).length !== 1 ||
    !esCadenaNoVacia(contexto.idEjecucion)) {
    return _respaldoError(
      RESPALDO_CODIGOS_ERROR.CONTEXTO_INVALIDO,
      'El contexto de respaldo no es válido.',
      undefined
    );
  }

  try {
    const lineas = contenidoFuente.split(/\r?\n/).map(function (linea) {
      return _respaldoSanitizarTexto(linea);
    }).filter(function (linea) {
      return esCadenaNoVacia(linea);
    });
    const resumen = _respaldoExtraerSeccion(
      lineas,
      /^resumen\s*:?$/i,
      /^(pr[oó]ximos pasos|transcripci[oó]n)\s*:?$/i
    );
    const proximosPasos = _respaldoExtraerSeccion(
      lineas,
      /^pr[oó]ximos pasos\s*:?$/i,
      /^(transcripci[oó]n|resumen)\s*:?$/i
    );
    const temas = _respaldoObtenerContenidoDesarrollado(resumen);
    const resumenEjecutivo = temas.length > 0
      ? temas.join(' ')
      : 'NO IDENTIFICADO';
    const titulo = _respaldoObtenerTitulo(lineas);
    const acuerdos = temas.map(function (descripcion, indice) {
      return {
        numero: indice + 1,
        descripcion: descripcion,
        responsable: ''
      };
    });
    const tareas = proximosPasos.map(function (linea, indice) {
      return _respaldoConstruirTarea(linea, indice + 1);
    }).filter(function (tarea) {
      return tarea !== null;
    }).map(function (tarea, indice) {
      tarea.numero = indice + 1;
      return tarea;
    });

    const acta = {
      titulo: titulo,
      fechaReunion: 'NO IDENTIFICADA',
      horaInicio: '',
      horaFin: '',
      lugar: '',
      organizador: '',
      participantes: [],
      agenda: [],
      resumenEjecutivo: resumenEjecutivo,
      acuerdos: acuerdos,
      tareas: tareas,
      observaciones: ''
    };
    const resultado = {
      exito: true,
      datos: { respuestaTexto: JSON.stringify(acta) },
      error: null
    };
    _respaldoRegistrar(
      'La estructuración determinista finalizó correctamente.',
      contexto,
      {
        resultado: 'correcto',
        cantidadTemas: acuerdos.length,
        cantidadTareas: tareas.length
      },
      false
    );
    return resultado;
  } catch (errorInterno) {
    return _respaldoError(
      RESPALDO_CODIGOS_ERROR.ERROR,
      'No fue posible estructurar la nota mediante el respaldo.',
      contexto
    );
  }
}

function _respaldoExtraerSeccion(lineas, inicio, fin) {
  let activo = false;
  const salida = [];
  for (let indice = 0; indice < lineas.length; indice += 1) {
    const linea = lineas[indice];
    if (!activo && inicio.test(linea)) {
      activo = true;
      continue;
    }
    if (activo && fin.test(linea)) break;
    if (activo) salida.push(linea);
  }
  return salida;
}

function _respaldoObtenerContenidoDesarrollado(lineas) {
  const desarrollados = lineas.filter(function (linea) {
    return linea.length >= 30 || /[.!?;:]$/.test(linea);
  });
  return desarrollados.length > 0 ? desarrollados : lineas;
}

function _respaldoObtenerTitulo(lineas) {
  const descartadas = /^(invitado|archivos adjuntos|registros de la reuni[oó]n|resumen|pr[oó]ximos pasos|transcripci[oó]n)\b/i;
  for (let indice = 0; indice < lineas.length; indice += 1) {
    if (!descartadas.test(lineas[indice])) return lineas[indice];
  }
  return 'NO IDENTIFICADO';
}

function _respaldoConstruirTarea(linea, numero) {
  const limpia = _respaldoSanitizarTexto(
    linea.replace(/^[\s\-–—•*\d.)]+/, '')
  );
  if (!esCadenaNoVacia(limpia)) return null;
  const separador = limpia.indexOf(':');
  let responsable = '';
  let descripcion = limpia;
  if (separador > 0 && separador <= 80) {
    responsable = _respaldoSanitizarTexto(limpia.slice(0, separador));
    descripcion = _respaldoSanitizarTexto(limpia.slice(separador + 1));
  }
  if (!esCadenaNoVacia(descripcion)) return null;
  return {
    numero: numero,
    descripcion: descripcion,
    responsable: responsable,
    fechaCompromiso: ''
  };
}

function _respaldoSanitizarTexto(texto) {
  return String(texto || '')
    .replace(/```/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/[{}]/g, '')
    .replace(/^\s*#{1,6}\s*/, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function _respaldoError(codigo, mensaje, contexto) {
  const resultado = {
    exito: false,
    datos: null,
    error: { codigo: codigo, mensaje: mensaje }
  };
  _respaldoRegistrar(
    mensaje,
    contexto,
    { resultado: 'error', codigo: codigo },
    true
  );
  return resultado;
}

function _respaldoRegistrar(mensaje, contexto, datos, esError) {
  try {
    const registro = { datos: datos };
    if (contexto !== undefined) registro.idEjecucion = contexto.idEjecucion;
    if (esError) {
      registrarError('Respaldo', 'construirRespuestaActaRespaldo', mensaje, registro);
    } else {
      registrarAdvertencia(
        'Respaldo',
        'construirRespuestaActaRespaldo',
        mensaje,
        registro
      );
    }
  } catch (errorRegistro) {
    // La auditoría no altera el resultado funcional.
  }
}
