let documentosCache = [];

function abrirModalDocumentos() {
  const modal = document.getElementById('documentos-modal');
  const visor = document.getElementById('pdf-viewer');
  visor?.classList.add('hidden');
  document.getElementById('pdf-marcadores-modal')?.classList.add('hidden');
  modal?.classList.remove('hidden');
  modal?.setAttribute('aria-hidden', 'false');
  cargarDocumentos();
}

function cerrarModalDocumentos() {
  const modal = document.getElementById('documentos-modal');
  modal?.classList.add('hidden');
  modal?.setAttribute('aria-hidden', 'true');
}

async function cargarDocumentos() {
  const container = document.getElementById('documentos-lista');
  const searchInput = document.getElementById('documentos-search');
  if (!container) return;
  try {
    const termino = searchInput ? encodeURIComponent(searchInput.value.trim()) : '';
    const response = await fetch(`/Home/GetDocumentos?buscar=${termino}`, { headers: { 'Accept': 'application/json' } });
    if (!response.ok) throw new Error('No se pudieron cargar los documentos');
    documentosCache = await response.json();
    renderDocumentos();
  } catch (error) {
    document.getElementById('documentos-lista').innerHTML = '<p class="documentos-vacio">No se pudieron cargar los documentos.</p>';
  }
}

function renderDocumentos() {
  const lista = document.getElementById('documentos-lista');
  if (!lista) return;
  const searchInput = document.getElementById('documentos-search');
  // termino es if abreviado para ver si existe el input en pantalla
  const termino = searchInput ? searchInput.value.trim().toLowerCase() : ''; //trim saca espacios inicio y final
  // arma array nuevo de docs q filtramos
  const filtrados = documentosCache.filter(doc => 
    doc.nombre.toLowerCase().includes(termino)
  );
  //para los destacados, pone los destacados arriba
  const ordenados = filtrados.sort((a, b) => 
    Number(b.destacado) - Number(a.destacado) || a.nombre.localeCompare(b.nombre)
  );
  // ve si dsp de filtrar esta vacio y ve por que para mostrar msj
  if (ordenados.length === 0) {
    lista.innerHTML = termino 
      ? '<p class="documentos-vacio">No se encontraron documentos con ese nombre.</p>'
      : '<p class="documentos-vacio">Aún no tienes documentos PDF.</p>';
    return;
  }

  lista.innerHTML = ordenados.map(documento => `
    <article class="documentos-item${documento.destacado ? ' destacado' : ''}" data-id="${documento.id}">
      <button type="button" class="documentos-nombre" title="Abrir ${escapeHtml(documento.nombre)}" onclick="abrirDocumento(${documento.id})">${escapeHtml(documento.nombre)}</button>
      <div class="documentos-actions">
        <button type="button" title="Destacar" onclick="toggleDestacadoDocumento(${documento.id})">${documento.destacado ? '★' : '☆'}</button>
        <button type="button" title="Renombrar" onclick="renombrarDocumento(${documento.id})">✎</button>
        <button type="button" title="Eliminar" onclick="eliminarDocumento(${documento.id})">×</button>
      </div>
    </article>`).join('');
}

async function toggleDestacadoDocumento(id) {
  try {
    const response = await fetch('/Home/ToggleDocumento', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    });
    if (!response.ok) throw new Error();
    const actualizado = await response.json();
    documentosCache = documentosCache.map(d => d.id === id ? actualizado : d);
    renderDocumentos();
  } catch (_) {
    alert('No se pudo cambiar el destacado.');
  }
}

function renombrarDocumento(id) {
  const actual = documentosCache.find(d => d.id === id);
  if (!actual) return;

  const item = document.querySelector(`.documentos-item[data-id="${id}"]`);
  const nombreActual = item?.querySelector('.documentos-nombre');
  if (!item || !nombreActual) return;

  nombreActual.outerHTML = `
    <div class="documentos-rename">
      <input type="text" class="documentos-rename-input" maxlength="255" value="${escapeHtml(actual.nombre)}" aria-label="Nuevo nombre del documento" />
      <p class="documentos-rename-error" role="alert"></p>
    </div>`;

  const input = item.querySelector('.documentos-rename-input');
  input.focus();
  input.select();

  const acciones = item.querySelector('.documentos-actions');
  acciones.innerHTML = `
    <button type="button" title="Guardar nombre" onclick="guardarRenombreDocumento(${id})">✓</button>
    <button type="button" title="Cancelar" onclick="renderDocumentos()">×</button>`;

  input.addEventListener('keydown', event => {
    if (event.key === 'Enter') guardarRenombreDocumento(id);
    if (event.key === 'Escape') renderDocumentos();
  });
}

async function guardarRenombreDocumento(id) {
  const item = document.querySelector(`.documentos-item[data-id="${id}"]`);
  const input = item?.querySelector('.documentos-rename-input');
  const error = item?.querySelector('.documentos-rename-error');
  if (!input) return;

  const nuevoNombre = input.value.trim();
  if (!nuevoNombre) {
    if (error) error.textContent = 'El nombre no puede estar vacío.';
    input.focus();
    return;
  }

  try {
    const response = await fetch('/Home/RenombrarDocumento', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, nombre: nuevoNombre })
    });
    if (!response.ok) throw new Error();

    const actualizado = await response.json();
    documentosCache = documentosCache.map(d => d.id === id ? actualizado : d);
    renderDocumentos();
  } catch (_) {
    if (error) error.textContent = 'No se pudo guardar el nombre.';
  }
}

async function eliminarDocumento(id) {
  const item = document.querySelector(`.documentos-item[data-id="${id}"]`);
  if (!item) return;

  item.innerHTML = `
    <div class="documentos-delete-confirm">
      <span>¿Seguro que querés eliminar este documento?</span>
      <div class="documentos-delete-actions">
        <button type="button" class="documentos-delete-accept" onclick="confirmarEliminarDocumento(${id})">Eliminar</button>
        <button type="button" class="documentos-delete-cancel" onclick="renderDocumentos()">Cancelar</button>
      </div>
    </div>`;
}

async function confirmarEliminarDocumento(id) {
  const item = document.querySelector(`.documentos-item[data-id="${id}"]`);
  if (!item) return;

  try {
    const response = await fetch('/Home/EliminarDocumento', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    });
    if (!response.ok) throw new Error();
    documentosCache = documentosCache.filter(d => d.id !== id);
    renderDocumentos();
  } catch (_) {
    item.innerHTML = '<p class="documentos-delete-error">No se pudo eliminar el documento.</p>';
  }
}

// Configurar worker de PDF.js
if (window.pdfjsLib) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

let documentoActualId = null;
let marcadoresCache = [];
let resaltadosCache = [];
let marcadoresExpandidoIds = new Set();
let marcadoresEnPopupTextosPdf = new Set();
let marcadorActivoId = null;
let seleccionTextoPdfPendiente = null;
let dialogoMarcadorActual = null;
let trazoPdfEnCurso = null;
let gomaPdfEnCurso = null;
let herramientaPdf = 'pincel';
let tamanoPincelPdf = 18;
let lineaRectaActiva = false;
let historialTrazosPdf = [];
let rehacerTrazosPdf = [];
let operacionHistorialEnCurso = false;

// Configurar worker de PDF.js
if (window.pdfjsLib) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

function escapeHtml(value) {
  const div = document.createElement('div');
  div.textContent = value;
  return div.innerHTML;
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('documentos-search')?.addEventListener('input', () => cargarDocumentos());

  document.getElementById('documentos-add-button')?.addEventListener('click', () => {
    document.getElementById('documentos-file-input')?.click();
  });

  document.getElementById('documentos-file-input')?.addEventListener('change', async event => {
    const archivo = event.target.files[0];
    if (!archivo) return;
    if (!archivo.name.toLowerCase().endsWith('.pdf')) {
      alert('Solo se permiten archivos .pdf');
      event.target.value = '';
      return;
    }

    const formData = new FormData();
    formData.append('archivo', archivo);
    try {
      const response = await fetch('/Home/UploadDocumento', { method: 'POST', body: formData });
      if (!response.ok) {
        const message = await response.text();
        throw new Error(message || 'No se pudo subir el PDF');
      }
      await cargarDocumentos();
    } catch (error) {
      alert(error.message);
    } finally {
      event.target.value = '';
    }
  });

  document.querySelector('[data-cerrar-documentos="true"]')?.removeAttribute('data-cerrar-documentos');
});


// ================= GESTIÓN DE ETIQUETAS (MARCADORES) =================

async function cargarMarcadoresPdf() {
    const res = await fetch('/Home/GetMarcadores');
    if (res.ok) {
        marcadoresCache = await res.json();
        renderListaMarcadoresPdf();
    }
}

function renderListaMarcadoresPdf() {
    const lista = document.getElementById('lista-marcadores-pdf');
    if (!lista) return;

    lista.innerHTML = marcadoresCache.map(m => {
        const color = /^#[\da-f]{6}$/i.test(m.color) ? m.color : '#FF9509';
        const textos = obtenerTextosResaltadosMarcadorPdf(m.id);
        const expandido = marcadoresExpandidoIds.has(Number(m.id));
        return `
        <div class="pdf-marker-entry">
            <div class="pdf-marker-item${marcadorActivoId === m.id ? ' is-active' : ''}">
                <button type="button" class="pdf-marker-select" title="Seleccionar para dibujar un resaltado" aria-pressed="${marcadorActivoId === m.id}" onclick="seleccionarMarcadorPdf(${m.id})">
                    <span class="pdf-marker-swatch" style="background:${color};"></span>
                    <span class="pdf-marker-name">${escapeHtml(m.nombre)}</span>
                </button>
                <div class="pdf-marker-actions">
                    <button type="button" class="pdf-marker-action pdf-marker-text-toggle" title="Ver textos resaltados (${textos.length})" aria-label="Mostrar u ocultar textos resaltados" aria-expanded="${expandido}" onclick="toggleTextosMarcadorPdf(${m.id})"><span aria-hidden="true">${expandido ? '⌃' : '⌄'}</span></button>
                    <button type="button" class="pdf-marker-action" title="Editar" aria-label="Editar etiqueta" onclick="editarMarcadorPdf(${m.id})">✎</button>
                    <button type="button" class="pdf-marker-action pdf-marker-action-delete" title="Borrar" aria-label="Borrar etiqueta" onclick="borrarMarcadorPdf(${m.id})">×</button>
                </div>
            </div>
            <div class="pdf-marker-text-list${expandido ? '' : ' hidden'}">
                <div class="pdf-marker-text-list-heading">
                    <span>${textos.length} ${textos.length === 1 ? 'texto' : 'textos'}</span>
                    <button type="button" onclick="abrirPopupTextosMarcadorPdf(${m.id})">Abrir en grande</button>
                </div>
                ${textos.length
                    ? textos.map(texto => `
                        <article class="pdf-marker-text-entry">
                            <span>Pág. ${Number(texto.pagina) || ''}</span>
                            <p>${escapeHtml(texto.textoResaltado)}</p>
                        </article>
                    `).join('')
                    : '<p class="pdf-marker-text-empty">Todavía no hay texto resaltado con esta etiqueta.</p>'}
            </div>
        </div>
    `;
    }).join('');
    actualizarPopupTextosMarcadorPdf();
}

function obtenerTextosResaltadosMarcadorPdf(idMarcador) {
    return resaltadosCache.filter(resaltado => {
        const texto = String(resaltado.textoResaltado || '').trim();
        const geometria = JSON.parse(resaltado.coordenadas || '[]');
        return Number(resaltado.idMarcador) === Number(idMarcador)
            && texto
            && !geometria.some(figura => figura.type === 'stroke');
    });
}

function toggleTextosMarcadorPdf(idMarcador) {
    const id = Number(idMarcador);
    if (marcadoresExpandidoIds.has(id)) {
        marcadoresExpandidoIds.delete(id);
    } else {
        marcadoresExpandidoIds.add(id);
    }
    renderListaMarcadoresPdf();
}

function abrirPopupTextosMarcadorPdf(idMarcador) {
    const marcador = marcadoresCache.find(item => Number(item.id) === Number(idMarcador));
    const dialogo = document.getElementById('pdf-marker-text-dialog');
    if (!marcador || !dialogo) return;

    if (dialogo.classList.contains('hidden')) {
        marcadoresEnPopupTextosPdf = new Set();
    }
    marcadoresEnPopupTextosPdf.add(Number(marcador.id));
    dialogo.classList.remove('hidden');
    dialogo.setAttribute('aria-hidden', 'false');
    actualizarPopupTextosMarcadorPdf();
    hacerArrastrable(dialogo);
    ponerWidgetAlFrente(dialogo);
    asegurarDentroDePantalla(dialogo);
    dialogo.querySelector('button[data-marker-text-dialog-close]')?.focus();
}

function actualizarPopupTextosMarcadorPdf() {
    const dialogo = document.getElementById('pdf-marker-text-dialog');
    if (!dialogo || dialogo.classList.contains('hidden')) return;

    const marcadores = marcadoresCache.filter(item => marcadoresEnPopupTextosPdf.has(Number(item.id)));
    if (!marcadores.length) {
        cerrarPopupTextosMarcadorPdf();
        return;
    }
    marcadoresEnPopupTextosPdf = new Set(marcadores.map(item => Number(item.id)));

    const titulo = document.getElementById('pdf-marker-text-dialog-title');
    const etiquetas = document.getElementById('pdf-marker-text-dialog-tags');
    const contenido = document.getElementById('pdf-marker-text-dialog-content');
    if (!titulo || !etiquetas || !contenido) return;

    titulo.textContent = 'Textos resaltados';
    etiquetas.innerHTML = marcadores.map(marcador => {
        const colorMarcador = /^#[\da-f]{6}$/i.test(marcador.color) ? marcador.color : '#FF9509';
        return `
            <button type="button" class="pdf-marker-text-tag-chip" data-remove-marker-id="${Number(marcador.id)}" aria-label="Deseleccionar etiqueta">
                <span class="pdf-marker-text-tag-color" style="background:${colorMarcador};"></span>
                <span class="pdf-marker-text-tag-name">${escapeHtml(marcador.nombre)}</span>
                <span class="pdf-marker-text-tag-remove" aria-hidden="true">&times;</span>
            </button>
        `;
    }).join('');

    const textos = [];
    marcadores.forEach(marcador => {
        const colorMarcador = /^#[\da-f]{6}$/i.test(marcador.color) ? marcador.color : '#FF9509';
        obtenerTextosResaltadosMarcadorPdf(marcador.id).forEach(texto => {
            const rectangulo = JSON.parse(texto.coordenadas || '[]')
                .find(figura => figura.type !== 'stroke' && Number.isFinite(Number(figura.top)) && Number.isFinite(Number(figura.left)));
            textos.push({
                marcador,
                texto,
                pagina: Number(texto.pagina) || 0,
                arriba: rectangulo ? Number(rectangulo.top) : 0,
                izquierda: rectangulo ? Number(rectangulo.left) : 0,
                color: colorMarcador
            });
        });
    });
    textos.sort((a, b) => a.pagina - b.pagina
        || a.arriba - b.arriba
        || a.izquierda - b.izquierda
        || Number(a.texto.id) - Number(b.texto.id));

    contenido.innerHTML = textos.length
        ? textos.map(item => `
            <article class="pdf-marker-text-dialog-entry" style="--pdf-marker-text-accent:${item.color};">
                <div class="pdf-marker-text-dialog-meta">
                    <span class="pdf-marker-text-dialog-tag-color" style="background:${item.color};"></span>
                    <strong class="pdf-marker-text-dialog-tag">${escapeHtml(item.marcador.nombre)}</strong>
                    <span class="pdf-marker-text-dialog-page">Página ${item.pagina || ''}</span>
                </div>
                <p>${escapeHtml(item.texto.textoResaltado)}</p>
            </article>
        `).join('')
        : '<p class="pdf-marker-text-dialog-empty">Todavía no hay texto resaltado con estas etiquetas.</p>';
}

function cerrarPopupTextosMarcadorPdf() {
    const dialogo = document.getElementById('pdf-marker-text-dialog');
    dialogo?.classList.add('hidden');
    dialogo?.setAttribute('aria-hidden', 'true');
    marcadoresEnPopupTextosPdf.clear();
}

document.getElementById('pdf-marker-text-dialog')?.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;

    const quitar = event.target.closest('[data-remove-marker-id]');
    if (quitar) {
        marcadoresEnPopupTextosPdf.delete(Number(quitar.dataset.removeMarkerId));
        actualizarPopupTextosMarcadorPdf();
    } else if (event.target.closest('[data-marker-text-dialog-close]')) {
        cerrarPopupTextosMarcadorPdf();
    }
});

function seleccionarMarcadorPdf(id) {
    marcadorActivoId = marcadorActivoId === id ? null : id;
    herramientaPdf = 'pincel';
    renderListaMarcadoresPdf();
    actualizarHerramientaPdf();
    dibujarTodosLosResaltados();
}

function actualizarHerramientaPdf() {
    const eraserButton = document.getElementById('pdf-eraser-toggle');
    const container = document.getElementById('pdf-pages-container');
    const gomaActiva = herramientaPdf === 'goma';

    eraserButton?.setAttribute('aria-pressed', String(gomaActiva));
    eraserButton?.setAttribute('aria-label', gomaActiva ? 'Activar pincel' : 'Activar goma');
    eraserButton?.setAttribute('title', gomaActiva ? 'Activar pincel' : 'Activar goma');
    if (container) {
        container.style.cursor = gomaActiva || marcadorActivoId ? 'crosshair' : '';
    }
}

async function crearMarcadorPdf() {
    const inputNombre = document.getElementById('nuevo-marcador-nombre');
    const inputColor = document.getElementById('nuevo-marcador-color');
    const nombre = inputNombre.value.trim();
    const color = inputColor.value;
    if (!nombre) return;

    const res = await fetch('/Home/CrearMarcador', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre, color })
    });

    if (res.ok) {
        inputNombre.value = '';
        await cargarMarcadoresPdf();
    }
}

function abrirDialogoMarcador(modo, marcador) {
    const dialogo = document.getElementById('pdf-marker-dialog');
    const titulo = document.getElementById('pdf-marker-dialog-title');
    const form = document.getElementById('pdf-marker-edit-form');
    const mensaje = document.getElementById('pdf-marker-delete-message');
    const error = document.getElementById('pdf-marker-dialog-error');
    const confirmar = document.getElementById('pdf-marker-dialog-confirm');
    if (!dialogo || !titulo || !form || !mensaje || !error || !confirmar) return;

    dialogoMarcadorActual = { modo, id: marcador.id };
    titulo.textContent = modo === 'editar' ? 'Editar etiqueta' : 'Borrar etiqueta';
    form.classList.toggle('hidden', modo !== 'editar');
    mensaje.classList.toggle('hidden', modo !== 'borrar');
    error.classList.add('hidden');
    error.textContent = '';
    confirmar.textContent = modo === 'editar' ? 'Guardar' : 'Borrar';
    confirmar.classList.toggle('is-danger', modo === 'borrar');
    confirmar.disabled = false;

    if (modo === 'editar') {
        document.getElementById('pdf-marker-edit-name').value = marcador.nombre;
        const color = /^#[\da-f]{6}$/i.test(marcador.color) ? marcador.color : '#FF9509';
        document.getElementById('pdf-marker-edit-color').value = color;
        confirmar.type = 'submit';
        confirmar.setAttribute('form', form.id);
    } else {
        mensaje.textContent = `¿Borrar la etiqueta "${marcador.nombre}"? También se eliminarán sus resaltados.`;
        confirmar.type = 'button';
        confirmar.removeAttribute('form');
    }

    dialogo.classList.remove('hidden');
    dialogo.setAttribute('aria-hidden', 'false');
    (modo === 'editar'
        ? document.getElementById('pdf-marker-edit-name')
        : confirmar).focus();
}

function cerrarDialogoMarcador() {
    const dialogo = document.getElementById('pdf-marker-dialog');
    if (!dialogo) return;
    dialogo.classList.add('hidden');
    dialogo.setAttribute('aria-hidden', 'true');
    dialogoMarcadorActual = null;
}

function mostrarErrorDialogoMarcador(mensaje) {
    const error = document.getElementById('pdf-marker-dialog-error');
    if (!error) return;
    error.textContent = mensaje;
    error.classList.remove('hidden');
}

async function editarMarcadorPdf(id) {
    const actual = marcadoresCache.find(m => m.id === id);
    if (actual) abrirDialogoMarcador('editar', actual);
}

async function borrarMarcadorPdf(id) {
    const actual = marcadoresCache.find(m => m.id === id);
    if (actual) abrirDialogoMarcador('borrar', actual);
}

async function guardarEdicionMarcador() {
    const actual = dialogoMarcadorActual;
    const nombre = document.getElementById('pdf-marker-edit-name').value.trim();
    const color = document.getElementById('pdf-marker-edit-color').value;
    if (!actual || actual.modo !== 'editar') return;
    if (!nombre) {
        mostrarErrorDialogoMarcador('El nombre de la etiqueta no puede estar vacío.');
        return;
    }

    const confirmar = document.getElementById('pdf-marker-dialog-confirm');
    confirmar.disabled = true;
    try {
        const res = await fetch('/Home/UpdateMarcador', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: actual.id, nombre, color })
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        cerrarDialogoMarcador();
        await cargarMarcadoresPdf();
        await cargarResaltadosPdf(documentoActualId);
        dibujarTodosLosResaltados();
    } catch (error) {
        console.error('Error editando la etiqueta:', error);
        mostrarErrorDialogoMarcador('No se pudo guardar la etiqueta. Intentá nuevamente.');
    } finally {
        confirmar.disabled = false;
    }
}

async function confirmarBorradoMarcador() {
    const actual = dialogoMarcadorActual;
    if (!actual || actual.modo !== 'borrar') return;

    const confirmar = document.getElementById('pdf-marker-dialog-confirm');
    confirmar.disabled = true;
    try {
        const res = await fetch('/Home/DeleteMarcador', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: actual.id })
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        if (marcadorActivoId === actual.id) {
            marcadorActivoId = null;
            herramientaPdf = 'pincel';
            actualizarHerramientaPdf();
        }
        marcadoresExpandidoIds.delete(Number(actual.id));
        cerrarDialogoMarcador();
        await cargarMarcadoresPdf();
        await cargarResaltadosPdf(documentoActualId);
        dibujarTodosLosResaltados();
    } catch (error) {
        console.error('Error borrando la etiqueta:', error);
        mostrarErrorDialogoMarcador('No se pudo borrar la etiqueta. Intentá nuevamente.');
    } finally {
        confirmar.disabled = false;
    }
}

document.getElementById('pdf-marker-dialog')?.addEventListener('click', event => {
    if (event.target instanceof Element && event.target.closest('[data-marker-dialog-close]')) {
        cerrarDialogoMarcador();
    }
});

document.getElementById('pdf-marker-edit-form')?.addEventListener('submit', event => {
    event.preventDefault();
    guardarEdicionMarcador();
});

document.getElementById('pdf-marker-dialog-confirm')?.addEventListener('click', () => {
    if (dialogoMarcadorActual?.modo === 'borrar') confirmarBorradoMarcador();
});

document.addEventListener('keydown', event => {
    const dialogoTextos = document.getElementById('pdf-marker-text-dialog');
    if (event.key === 'Escape' && dialogoTextos && !dialogoTextos.classList.contains('hidden')) {
        cerrarPopupTextosMarcadorPdf();
        return;
    }

    const menuSeleccion = document.getElementById('pdf-text-selection-menu');
    if (event.key === 'Escape' && menuSeleccion && !menuSeleccion.classList.contains('hidden')) {
        cerrarMenuSeleccionTextoPdf();
        return;
    }

    const dialogo = document.getElementById('pdf-marker-dialog');
    if (event.key === 'Escape' && dialogo && !dialogo.classList.contains('hidden')) {
        cerrarDialogoMarcador();
    }
});

// ================= CREAR, DIBUJAR Y QUITAR RESALTADOS =================

async function cargarResaltadosPdf(idDocumento) {
    const res = await fetch(`/Home/GetResaltados?idDocumento=${idDocumento}`);
    if (res.ok) {
        resaltadosCache = await res.json();
        renderListaMarcadoresPdf();
    }
}

function dibujarTodosLosResaltados() {
    // Limpiar capas actuales
    document.querySelectorAll('.pdf-highlight-layer').forEach(layer => layer.innerHTML = '');

    resaltadosCache.forEach(resaltado => {
        const pageWrapper = document.querySelector(`.pdf-page-wrapper[data-pagina="${resaltado.pagina}"]`);
        if (!pageWrapper) return;

        const layer = pageWrapper.querySelector('.pdf-highlight-layer');
        const rects = JSON.parse(resaltado.coordenadas || '[]');

        rects.forEach(r => {
            if (r.type === 'stroke' && Array.isArray(r.points)) {
                const width = pageWrapper.clientWidth;
                const height = pageWrapper.clientHeight;
                const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
                svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
                svg.setAttribute('preserveAspectRatio', 'none');
                svg.setAttribute('width', '100%');
                svg.setAttribute('height', '100%');
                svg.dataset.highlightId = resaltado.id;
                svg.style.position = 'absolute';
                svg.style.inset = '0';
                svg.style.pointerEvents = 'none';

                const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
                const points = r.points.map(point => ({
                    x: (point.x / 100) * width,
                    y: (point.y / 100) * height
                }));
                const pathData = points.map((point, index) =>
                    `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`
                ).join(' ');
                path.setAttribute('d', points.length === 1
                    ? `${pathData} L ${points[0].x + 0.01} ${points[0].y}`
                    : pathData);
                path.setAttribute('fill', 'none');
                path.setAttribute('stroke', resaltado.color);
                path.setAttribute('stroke-width', r.width || 18);
                path.setAttribute('stroke-linecap', 'round');
                path.setAttribute('stroke-linejoin', 'round');
                path.style.opacity = '0.38';
                path.style.mixBlendMode = 'multiply';
                path.style.pointerEvents = herramientaPdf === 'goma' ? 'stroke' : 'none';
                path.style.cursor = herramientaPdf === 'goma' ? 'pointer' : '';
                svg.appendChild(path);

                layer.appendChild(svg);
                return;
            }

            const box = document.createElement('div');
            box.dataset.highlightId = resaltado.id;
            box.style.position = 'absolute';
            box.style.top = `${r.top}%`;
            box.style.left = `${r.left}%`;
            box.style.width = `${r.width}%`;
            box.style.height = `${r.height}%`;
            box.style.backgroundColor = resaltado.color;
            box.style.opacity = '0.38';
            box.style.mixBlendMode = 'multiply';
            box.style.pointerEvents = herramientaPdf === 'goma' ? 'auto' : 'none';
            box.style.cursor = herramientaPdf === 'goma' ? 'pointer' : '';

            layer.appendChild(box);
        });
    });

}

function actualizarVistaPreviaTrazo() {
    if (!trazoPdfEnCurso) return;

    const width = trazoPdfEnCurso.page.clientWidth;
    const height = trazoPdfEnCurso.page.clientHeight;
    const points = trazoPdfEnCurso.points.map(point => ({
        x: (point.x / 100) * width,
        y: (point.y / 100) * height
    }));
    const pathData = points.map((point, index) =>
        `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`
    ).join(' ');

    trazoPdfEnCurso.path.setAttribute('d', points.length === 1
        ? `${pathData} L ${points[0].x + 0.01} ${points[0].y}`
        : pathData);
}

function actualizarPuntosTrazo(trazo, point, shiftKey) {
    if (shiftKey || lineaRectaActiva) {
        if (trazo.indicePuntoShift == null) {
            trazo.indicePuntoShift = trazo.points.length;
            trazo.points.push(point);
        } else {
            trazo.points[trazo.indicePuntoShift] = point;
        }
        return;
    }

    trazo.indicePuntoShift = null;
    const previous = trazo.points[trazo.points.length - 1];
    if (Math.hypot(point.clientX - previous.clientX, point.clientY - previous.clientY) >= 2) {
        trazo.points.push(point);
    }
}

function obtenerPuntoEnPagina(event, page) {
    const rect = page.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, event.clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, event.clientY - rect.top));
    return {
        x: (x / rect.width) * 100,
        y: (y / rect.height) * 100,
        clientX: event.clientX,
        clientY: event.clientY
    };
}

function crearPayloadResaltado(resaltado) {
    return {
        idDocumento: resaltado.idDocumento || documentoActualId,
        idMarcador: resaltado.idMarcador,
        textoResaltado: resaltado.textoResaltado || 'Resaltado dibujado',
        pagina: resaltado.pagina,
        coordenadas: resaltado.coordenadas
    };
}

async function guardarResaltadoPersistido(resaltado) {
    const res = await fetch('/Home/GuardarResaltado', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(crearPayloadResaltado(resaltado))
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
}

function actualizarColorEtiquetaSeleccionadaPdf() {
    const select = document.getElementById('pdf-text-selection-marker');
    const swatch = document.getElementById('pdf-text-selection-color');
    if (!select || !swatch) return;

    const marker = marcadoresCache.find(item => Number(item.id) === Number(select.value));
    swatch.style.backgroundColor = marker && /^#[\da-f]{6}$/i.test(marker.color)
        ? marker.color
        : 'transparent';
}

function mostrarMenuSeleccionTextoPdf() {
    const menu = document.getElementById('pdf-text-selection-menu');
    const selection = window.getSelection();
    if (!menu || !selection || selection.isCollapsed || !selection.rangeCount || !documentoActualId) {
        cerrarMenuSeleccionTextoPdf();
        return;
    }

    const range = selection.getRangeAt(0);
    const startElement = range.startContainer.nodeType === Node.ELEMENT_NODE
        ? range.startContainer
        : range.startContainer.parentElement;
    const endElement = range.endContainer.nodeType === Node.ELEMENT_NODE
        ? range.endContainer
        : range.endContainer.parentElement;
    const startPage = startElement?.closest('.pdf-page-wrapper');
    const endPage = endElement?.closest('.pdf-page-wrapper');
    if (!startPage || startPage !== endPage
        || !startElement.closest('.textLayer') || !endElement.closest('.textLayer')) {
        cerrarMenuSeleccionTextoPdf();
        return;
    }

    const texto = selection.toString().trim();
    const pageBounds = startPage.getBoundingClientRect();
    if (!texto || pageBounds.width <= 0 || pageBounds.height <= 0) {
        cerrarMenuSeleccionTextoPdf();
        return;
    }

    const coordenadas = Array.from(range.getClientRects())
        .filter(rect => rect.width > 0 && rect.height > 0)
        .map(rect => {
            const left = Math.max(0, rect.left - pageBounds.left);
            const top = Math.max(0, rect.top - pageBounds.top);
            const right = Math.min(pageBounds.width, rect.right - pageBounds.left);
            const bottom = Math.min(pageBounds.height, rect.bottom - pageBounds.top);
            return {
                left: (left / pageBounds.width) * 100,
                top: (top / pageBounds.height) * 100,
                width: ((right - left) / pageBounds.width) * 100,
                height: ((bottom - top) / pageBounds.height) * 100
            };
        })
        .filter(rect => rect.width > 0 && rect.height > 0);
    if (!coordenadas.length) {
        cerrarMenuSeleccionTextoPdf();
        return;
    }

    seleccionTextoPdfPendiente = {
        texto,
        pagina: Number(startPage.dataset.pagina),
        coordenadas
    };

    const select = document.getElementById('pdf-text-selection-marker');
    const applyButton = document.getElementById('pdf-text-selection-apply');
    const message = document.getElementById('pdf-text-selection-message');
    const error = document.getElementById('pdf-text-selection-error');
    if (!select || !applyButton || !message || !error) {
        cerrarMenuSeleccionTextoPdf();
        return;
    }

    select.innerHTML = marcadoresCache.map(marker =>
        `<option value="${Number(marker.id)}">${escapeHtml(marker.nombre)}</option>`
    ).join('');
    const sinEtiquetas = marcadoresCache.length === 0;
    select.disabled = sinEtiquetas;
    applyButton.disabled = sinEtiquetas;
    message.textContent = sinEtiquetas
        ? 'Primero creá una etiqueta en el panel para resaltar el texto.'
        : '';
    message.classList.toggle('hidden', !sinEtiquetas);
    error.textContent = '';
    error.classList.add('hidden');
    actualizarColorEtiquetaSeleccionadaPdf();

    menu.style.left = '8px';
    menu.style.top = '8px';
    menu.classList.remove('hidden');
    const menuBounds = menu.getBoundingClientRect();
    const anchorBounds = range.getBoundingClientRect();
    const maxLeft = Math.max(8, window.innerWidth - menuBounds.width - 8);
    const left = Math.max(8, Math.min(
        anchorBounds.left + anchorBounds.width / 2 - menuBounds.width / 2,
        maxLeft
    ));
    let top = anchorBounds.top - menuBounds.height - 8;
    if (top < 8) {
        top = Math.min(anchorBounds.bottom + 8, Math.max(8, window.innerHeight - menuBounds.height - 8));
    }
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
}

function cerrarMenuSeleccionTextoPdf() {
    const menu = document.getElementById('pdf-text-selection-menu');
    menu?.classList.add('hidden');
    seleccionTextoPdfPendiente = null;
}

async function aplicarEtiquetaATextoPdf() {
    const pending = seleccionTextoPdfPendiente;
    const select = document.getElementById('pdf-text-selection-marker');
    const applyButton = document.getElementById('pdf-text-selection-apply');
    const error = document.getElementById('pdf-text-selection-error');
    const marker = marcadoresCache.find(item => Number(item.id) === Number(select?.value));
    if (!pending || !marker || !documentoActualId || !applyButton || !error) return;

    applyButton.disabled = true;
    error.textContent = '';
    error.classList.add('hidden');
    try {
        const resaltado = await guardarResaltadoPersistido({
            idDocumento: documentoActualId,
            idMarcador: marker.id,
            textoResaltado: pending.texto,
            pagina: pending.pagina,
            coordenadas: JSON.stringify(pending.coordenadas)
        });
        resaltadosCache.push(resaltado);
        renderListaMarcadoresPdf();
        historialTrazosPdf.push({ tipo: 'dibujar', resaltado });
        rehacerTrazosPdf = [];
        actualizarBotonesHistorial();
        dibujarTodosLosResaltados();
        cerrarMenuSeleccionTextoPdf();
        window.getSelection()?.removeAllRanges();
    } catch (saveError) {
        console.error('Error guardando el resaltado de texto:', saveError);
        error.textContent = 'No se pudo guardar el resaltado. Intentá nuevamente.';
        error.classList.remove('hidden');
    } finally {
        applyButton.disabled = false;
    }
}

document.getElementById('pdf-text-selection-marker')?.addEventListener('change', actualizarColorEtiquetaSeleccionadaPdf);
document.getElementById('pdf-text-selection-apply')?.addEventListener('click', aplicarEtiquetaATextoPdf);
document.getElementById('pdf-text-selection-close')?.addEventListener('click', cerrarMenuSeleccionTextoPdf);

async function guardarTrazoPdf(trazo) {
    const payload = {
        idDocumento: documentoActualId,
        idMarcador: trazo.idMarcador,
        textoResaltado: 'Resaltado dibujado',
        pagina: parseInt(trazo.page.dataset.pagina, 10),
        coordenadas: JSON.stringify([{
            type: 'stroke',
            points: trazo.points.map(({ x, y }) => ({ x, y })),
            width: trazo.width
        }])
    };

    try {
        const nuevoResaltado = await guardarResaltadoPersistido(payload);
        resaltadosCache.push(nuevoResaltado);
        renderListaMarcadoresPdf();
        dibujarTodosLosResaltados();
        historialTrazosPdf.push({ tipo: 'dibujar', resaltado: nuevoResaltado });
        rehacerTrazosPdf = [];
        actualizarBotonesHistorial();
    } catch (error) {
        console.error('Error guardando el resaltado:', error);
        alert('No se pudo guardar el resaltado.');
    }
}

const pdfPagesContainer = document.getElementById('pdf-pages-container');
const pdfBrushSize = document.getElementById('pdf-brush-size');
const pdfBrushSizeValue = document.getElementById('pdf-brush-size-value');
const pdfStraightToggle = document.getElementById('pdf-straight-toggle');
const pdfUndoButton = document.getElementById('pdf-undo');
const pdfRedoButton = document.getElementById('pdf-redo');

function actualizarBotonesHistorial() {
    if (pdfUndoButton) pdfUndoButton.disabled = operacionHistorialEnCurso || historialTrazosPdf.length === 0;
    if (pdfRedoButton) pdfRedoButton.disabled = operacionHistorialEnCurso || rehacerTrazosPdf.length === 0;
}

function actualizarBotonLineaRecta() {
    pdfStraightToggle?.setAttribute('aria-pressed', String(lineaRectaActiva));
    pdfStraightToggle?.setAttribute('aria-label', lineaRectaActiva ? 'Desactivar línea recta' : 'Activar línea recta');
    pdfStraightToggle?.setAttribute('title', lineaRectaActiva ? 'Desactivar línea recta' : 'Activar línea recta (Shift)');
}

pdfBrushSize?.addEventListener('input', event => {
    tamanoPincelPdf = Number(event.target.value);
    if (pdfBrushSizeValue) pdfBrushSizeValue.value = `${tamanoPincelPdf} px`;
});

pdfStraightToggle?.addEventListener('click', () => {
    lineaRectaActiva = !lineaRectaActiva;
    actualizarBotonLineaRecta();
});

pdfUndoButton?.addEventListener('click', () => procesarHistorialTrazos(true));
pdfRedoButton?.addEventListener('click', () => procesarHistorialTrazos(false));
actualizarBotonesHistorial();
actualizarBotonLineaRecta();

document.getElementById('pdf-eraser-toggle')?.addEventListener('click', () => {
    herramientaPdf = herramientaPdf === 'goma' ? 'pincel' : 'goma';
    actualizarHerramientaPdf();
    dibujarTodosLosResaltados();
});

async function eliminarResaltadoPersistido(idResaltado) {
    const res = await fetch('/Home/EliminarResaltado', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: idResaltado })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    resaltadosCache = resaltadosCache.filter(r => Number(r.id) !== Number(idResaltado));
    renderListaMarcadoresPdf();
    dibujarTodosLosResaltados();
}

async function procesarHistorialTrazos(deshacer) {
    if (operacionHistorialEnCurso) return;

    const origen = deshacer ? historialTrazosPdf : rehacerTrazosPdf;
    const destino = deshacer ? rehacerTrazosPdf : historialTrazosPdf;
    const accion = origen.pop();
    if (!accion) return;

    operacionHistorialEnCurso = true;
    actualizarBotonesHistorial();
    const borrar = deshacer
        ? accion.tipo === 'dibujar'
        : accion.tipo === 'borrar';

    try {
        if (borrar) {
            await eliminarResaltadoPersistido(accion.resaltado.id);
        } else {
            const restaurado = await guardarResaltadoPersistido(accion.resaltado);
            resaltadosCache.push(restaurado);
            renderListaMarcadoresPdf();
            dibujarTodosLosResaltados();
            accion.resaltado = restaurado;
        }
        destino.push(accion);
        actualizarBotonesHistorial();
    } catch (error) {
        origen.push(accion);
        actualizarBotonesHistorial();
        console.error(deshacer ? 'Error deshaciendo el trazo:' : 'Error rehaciendo el trazo:', error);
        alert(deshacer ? 'No se pudo deshacer el último trazo.' : 'No se pudo rehacer el trazo.');
    } finally {
        operacionHistorialEnCurso = false;
        actualizarBotonesHistorial();
    }
}

document.addEventListener('keydown', event => {
    const visor = document.getElementById('pdf-viewer');
    const target = event.target;
    if (!event.ctrlKey || event.altKey || event.metaKey
        || !visor || visor.classList.contains('hidden')
        || (target instanceof HTMLElement
            && (target.isContentEditable || target.matches('input, textarea, select')))) return;

    const tecla = event.key.toLowerCase();
    if (tecla === 'z' || tecla === 'y') {
        event.preventDefault();
        procesarHistorialTrazos(tecla === 'z');
    }
});

function borrarResaltadoBajoCursor(clientX, clientY) {
    if (!gomaPdfEnCurso) return;

    resaltadosCache.forEach(resaltado => {
        const page = document.querySelector(`.pdf-page-wrapper[data-pagina="${resaltado.pagina}"]`);
        if (!page || !estaBajoGoma(resaltado, page, clientX, clientY)) return;

        const id = Number(resaltado.id);
        if (!Number.isInteger(id) || gomaPdfEnCurso.idsBorrados.has(id)) return;

        gomaPdfEnCurso.idsBorrados.add(id);
        eliminarResaltadoPdf(id);
    });
}

function estaBajoGoma(resaltado, page, clientX, clientY) {
    const bounds = page.getBoundingClientRect();
    const radioGoma = tamanoPincelPdf / 2;
    const shapes = JSON.parse(resaltado.coordenadas || '[]');

    return shapes.some(shape => {
        if (shape.type === 'stroke' && Array.isArray(shape.points) && shape.points.length > 0) {
            const points = shape.points.map(point => ({
                x: bounds.left + (point.x / 100) * bounds.width,
                y: bounds.top + (point.y / 100) * bounds.height
            }));
            const radioTrazo = radioGoma + (Number(shape.width) || 18) / 2;

            if (points.length === 1) {
                return Math.hypot(clientX - points[0].x, clientY - points[0].y) <= radioTrazo;
            }

            for (let index = 1; index < points.length; index++) {
                const start = points[index - 1];
                const end = points[index];
                const dx = end.x - start.x;
                const dy = end.y - start.y;
                const lengthSquared = dx * dx + dy * dy;
                const projection = lengthSquared === 0
                    ? 0
                    : Math.max(0, Math.min(1, ((clientX - start.x) * dx + (clientY - start.y) * dy) / lengthSquared));
                const closestX = start.x + projection * dx;
                const closestY = start.y + projection * dy;

                if (Math.hypot(clientX - closestX, clientY - closestY) <= radioTrazo) return true;
            }

            return false;
        }

        const left = bounds.left + (Number(shape.left) / 100) * bounds.width;
        const top = bounds.top + (Number(shape.top) / 100) * bounds.height;
        const right = left + (Number(shape.width) / 100) * bounds.width;
        const bottom = top + (Number(shape.height) / 100) * bounds.height;
        return clientX >= left - radioGoma && clientX <= right + radioGoma
            && clientY >= top - radioGoma && clientY <= bottom + radioGoma;
    });
}

pdfPagesContainer?.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;

    if (herramientaPdf === 'goma') {
        event.preventDefault();
        gomaPdfEnCurso = {
            pointerId: event.pointerId,
            idsBorrados: new Set()
        };
        borrarResaltadoBajoCursor(event.clientX, event.clientY);
        pdfPagesContainer.setPointerCapture(event.pointerId);
        return;
    }

    if (!marcadorActivoId || event.target.closest('[data-highlight-id]')) return;

    const page = event.target.closest('.pdf-page-wrapper');
    const marker = marcadoresCache.find(item => item.id === marcadorActivoId);
    if (!page || !marker) return;

    event.preventDefault();
    window.getSelection()?.removeAllRanges();

    const layer = page.querySelector('.pdf-highlight-layer');
    if (!layer) return;

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${page.clientWidth} ${page.clientHeight}`);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('width', '100%');
    svg.setAttribute('height', '100%');
    svg.style.position = 'absolute';
    svg.style.inset = '0';
    svg.style.pointerEvents = 'none';

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', marker.color);
    path.setAttribute('stroke-width', String(tamanoPincelPdf));
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    path.style.opacity = '0.38';
    path.style.mixBlendMode = 'multiply';
    svg.appendChild(path);
    layer.appendChild(svg);

    const point = obtenerPuntoEnPagina(event, page);
    trazoPdfEnCurso = {
        page,
        path,
        idMarcador: marcadorActivoId,
        points: [point],
        width: tamanoPincelPdf,
        indicePuntoShift: null,
        pointerId: event.pointerId
    };
    actualizarVistaPreviaTrazo();
    pdfPagesContainer.setPointerCapture(event.pointerId);
});

pdfPagesContainer?.addEventListener('pointermove', event => {
    if (gomaPdfEnCurso?.pointerId === event.pointerId) {
        borrarResaltadoBajoCursor(event.clientX, event.clientY);
        return;
    }

    if (!trazoPdfEnCurso || trazoPdfEnCurso.pointerId !== event.pointerId) return;

    const point = obtenerPuntoEnPagina(event, trazoPdfEnCurso.page);
    actualizarPuntosTrazo(trazoPdfEnCurso, point, event.shiftKey);
    actualizarVistaPreviaTrazo();
});

pdfPagesContainer?.addEventListener('pointerup', event => {
    if (gomaPdfEnCurso?.pointerId === event.pointerId) {
        gomaPdfEnCurso = null;
        return;
    }

    if (!trazoPdfEnCurso || trazoPdfEnCurso.pointerId !== event.pointerId) {
        requestAnimationFrame(mostrarMenuSeleccionTextoPdf);
        return;
    }

    const trazo = trazoPdfEnCurso;
    const point = obtenerPuntoEnPagina(event, trazo.page);
    actualizarPuntosTrazo(trazo, point, event.shiftKey);
    trazoPdfEnCurso = null;
    trazo.path.ownerSVGElement?.remove();
    guardarTrazoPdf(trazo);
});

pdfPagesContainer?.addEventListener('pointercancel', event => {
    if (gomaPdfEnCurso?.pointerId === event.pointerId) {
        gomaPdfEnCurso = null;
        return;
    }

    if (!trazoPdfEnCurso || trazoPdfEnCurso.pointerId !== event.pointerId) return;

    trazoPdfEnCurso.path.ownerSVGElement?.remove();
    trazoPdfEnCurso = null;
});

async function eliminarResaltadoPdf(idResaltado) {
    const resaltado = resaltadosCache.find(r => Number(r.id) === Number(idResaltado));
    if (!resaltado) return;

    try {
        await eliminarResaltadoPersistido(idResaltado);
        historialTrazosPdf.push({ tipo: 'borrar', resaltado });
        rehacerTrazosPdf = [];
        actualizarBotonesHistorial();
    } catch (error) {
        console.error('Error eliminando el resaltado:', error);
        alert('No se pudo borrar el resaltado.');
    }
}
async function abrirDocumento(id) {
    const documento = documentosCache.find(d => d.id === id);
    if (!documento) return;

    cerrarMenuSeleccionTextoPdf();
    cerrarPopupTextosMarcadorPdf();
    documentoActualId = id;
    historialTrazosPdf = [];
    rehacerTrazosPdf = [];
    actualizarBotonesHistorial();
    marcadorActivoId = null;
    const pdfPages = document.getElementById('pdf-pages-container');
    if (pdfPages) pdfPages.style.cursor = '';
    cerrarModalDocumentos();

    document.getElementById('pdf-viewer-title').textContent = documento.nombre;
    document.getElementById('pdf-viewer').classList.remove('hidden');
    // Abrimos el modal de etiquetas junto con el documento
    document.getElementById('pdf-marcadores-modal')?.classList.remove('hidden');

    // Usa la ruta devuelta por la API o la ruta estándar cuando la API no la incluye
    const urlPdf = documento.ruta || documento.RutaArchivo || documento.rutaArchivo
        || `/uploads/documentos/${id}.pdf`;

    // Renderizamos el PDF primero para que nunca quede en blanco
    await renderizarPdfConCapas(urlPdf);

    // Luego cargamos etiquetas y resaltados guardados
    await cargarMarcadoresPdf();
    await cargarResaltadosPdf(id);
    dibujarTodosLosResaltados();
}

function volverAlModalDocumentos() {
    cerrarVisorDocumento();
    abrirModalDocumentos();
}

function cerrarVisorDocumento() {
    cerrarMenuSeleccionTextoPdf();
    cerrarPopupTextosMarcadorPdf();
    document.getElementById('pdf-viewer').classList.add('hidden');
    // Cerramos el modal de etiquetas al cerrar el documento
    document.getElementById('pdf-marcadores-modal')?.classList.add('hidden');
    document.getElementById('pdf-pages-container').innerHTML = '';
    documentoActualId = null;
}

async function renderizarPdfConCapas(urlPdf) {
    const container = document.getElementById('pdf-pages-container');
    if (!container) return;

    if (!window.pdfjsLib) {
        container.innerHTML = '<p class="documentos-vacio">Error: No se cargó la librería PDF.js en Workspace.cshtml.</p>';
        return;
    }

    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    container.innerHTML = '<p class="documentos-vacio">Cargando documento...</p>';

    try {
        const pdf = await pdfjsLib.getDocument(urlPdf).promise;
        container.innerHTML = '';

        for (let numPagina = 1; numPagina <= pdf.numPages; numPagina++) {
            const page = await pdf.getPage(numPagina);
            const scale = 1.35;
            const viewport = page.getViewport({ scale });

            const pageWrapper = document.createElement('div');
            pageWrapper.className = 'pdf-page-wrapper';
            pageWrapper.dataset.pagina = numPagina;
            pageWrapper.style.position = 'relative';
            pageWrapper.style.width = `${viewport.width}px`;
            pageWrapper.style.height = `${viewport.height}px`;
            pageWrapper.style.background = '#fff';
            pageWrapper.style.boxShadow = '0 2px 10px rgba(33, 34, 37, 0.12)';
            pageWrapper.style.flexShrink = '0';

            const canvas = document.createElement('canvas');
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            const ctx = canvas.getContext('2d');
            await page.render({ canvasContext: ctx, viewport }).promise;

            const highlightLayer = document.createElement('div');
            highlightLayer.className = 'pdf-highlight-layer';
            highlightLayer.style.position = 'absolute';
            highlightLayer.style.inset = '0';
            highlightLayer.style.pointerEvents = 'none';

            const textLayerDiv = document.createElement('div');
            textLayerDiv.className = 'textLayer';
            textLayerDiv.style.width = `${viewport.width}px`;
            textLayerDiv.style.height = `${viewport.height}px`;

            const textContent = await page.getTextContent();
            await pdfjsLib.renderTextLayer({
                textContentSource: textContent,
                container: textLayerDiv,
                viewport: viewport,
                textDivs: []
            }).promise;

            pageWrapper.appendChild(canvas);
            pageWrapper.appendChild(textLayerDiv);
            pageWrapper.appendChild(highlightLayer);
            container.appendChild(pageWrapper);
        }
    } catch (error) {
        console.error('Error renderizando PDF:', error);
        container.innerHTML = `<p class="documentos-vacio">No se pudo mostrar el PDF (${escapeHtml(urlPdf)}).</p>`;
    }
}