import {
  ApiError,
  actualizarProducto,
  crearProducto,
  eliminarProducto,
  listarProductos,
} from '../services/api.js';

const STOCK_BAJO_UMBRAL = 5;
const INT_MAX = 2147483647;
const PRECIO_MAX = 99999999.99;

const currencyFormatter = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const numberFormatter = new Intl.NumberFormat('es-MX');

const state = {
  productos: [],
  editingId: null,
  deletingProducto: null,
  isSaving: false,
  isDeleting: false,
};

const els = {
  btnNuevo: document.getElementById('btn-nuevo'),
  btnRefresh: document.getElementById('btn-refresh'),
  btnRetry: document.getElementById('btn-retry'),
  btnClearFilters: document.getElementById('btn-clear-filters'),
  searchInput: document.getElementById('search-input'),
  filterCategoria: document.getElementById('filter-categoria'),
  filterEstado: document.getElementById('filter-estado'),
  errorBanner: document.getElementById('error-banner'),
  errorBannerText: document.getElementById('error-banner-text'),
  tbody: document.getElementById('productos-tbody'),
  tableCount: document.getElementById('table-count'),
  statTotal: document.getElementById('stat-total'),
  statActivos: document.getElementById('stat-activos'),
  statBajoStock: document.getElementById('stat-bajo-stock'),
  statValor: document.getElementById('stat-valor'),
  categoriasList: document.getElementById('categorias-list'),

  productoDialog: document.getElementById('producto-dialog'),
  productoForm: document.getElementById('producto-form'),
  dialogTitle: document.getElementById('dialog-title'),
  dialogSubtitle: document.getElementById('dialog-subtitle'),
  formAlert: document.getElementById('form-alert'),
  btnCloseDialog: document.getElementById('btn-close-dialog'),
  btnCancelDialog: document.getElementById('btn-cancel-dialog'),
  btnSubmitDialog: document.getElementById('btn-submit-dialog'),

  inputSku: document.getElementById('input-sku'),
  inputCategoria: document.getElementById('input-categoria'),
  inputNombre: document.getElementById('input-nombre'),
  inputPrecio: document.getElementById('input-precio'),
  inputStock: document.getElementById('input-stock'),
  inputDescripcion: document.getElementById('input-descripcion'),
  inputActivo: document.getElementById('input-activo'),

  confirmDialog: document.getElementById('confirm-dialog'),
  confirmNombre: document.getElementById('confirm-nombre'),
  confirmSku: document.getElementById('confirm-sku'),
  btnCloseConfirm: document.getElementById('btn-close-confirm'),
  btnCancelConfirm: document.getElementById('btn-cancel-confirm'),
  btnConfirmDelete: document.getElementById('btn-confirm-delete'),

  toastContainer: document.getElementById('toast-container'),
};

const fieldInputs = {
  sku: els.inputSku,
  categoria: els.inputCategoria,
  nombre: els.inputNombre,
  precio: els.inputPrecio,
  stock: els.inputStock,
  descripcion: els.inputDescripcion,
};

function mostrarToast(mensaje, tipo = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${tipo}`;
  toast.setAttribute('role', tipo === 'error' ? 'alert' : 'status');

  const texto = document.createElement('span');
  texto.textContent = mensaje;

  const btnClose = document.createElement('button');
  btnClose.type = 'button';
  btnClose.className = 'toast-close';
  btnClose.setAttribute('aria-label', 'Cerrar notificación');
  btnClose.textContent = '×';

  const removeToast = () => {
    toast.remove();
  };
  btnClose.addEventListener('click', removeToast);

  toast.append(texto, btnClose);
  els.toastContainer.append(toast);

  window.setTimeout(removeToast, tipo === 'error' ? 6000 : 4000);
}

function setErrorBanner(mensaje) {
  if (!mensaje) {
    els.errorBanner.hidden = true;
    els.errorBannerText.textContent = '';
    return;
  }
  els.errorBannerText.textContent = mensaje;
  els.errorBanner.hidden = false;
}

function setTableLoading() {
  const tr = document.createElement('tr');
  const td = document.createElement('td');
  td.colSpan = 7;
  td.className = 'table-state';

  const spinner = document.createElement('span');
  spinner.className = 'spinner';
  spinner.setAttribute('aria-hidden', 'true');

  td.append(spinner, document.createTextNode('Cargando productos...'));
  tr.append(td);
  els.tbody.replaceChildren(tr);
  els.tableCount.textContent = 'Cargando...';
}

function renderSummary(productos) {
  const total = productos.length;
  let activos = 0;
  let bajoStock = 0;
  let valorInventario = 0;

  for (const p of productos) {
    if (p.activo) {
      activos += 1;
    }
    const stock = Number(p.stock) || 0;
    const precio = Number(p.precio) || 0;
    if (stock <= STOCK_BAJO_UMBRAL) {
      bajoStock += 1;
    }
    if (p.activo) {
      valorInventario += precio * stock;
    }
  }

  els.statTotal.textContent = numberFormatter.format(total);
  els.statActivos.textContent = numberFormatter.format(activos);
  els.statBajoStock.textContent = numberFormatter.format(bajoStock);
  els.statValor.textContent = currencyFormatter.format(valorInventario);
}

function syncCategorias(productos) {
  const categoriaActual = els.filterCategoria.value;
  const categoriasUnicas = Array.from(
    new Set(productos.map((p) => p.categoria).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b, 'es'));

  const selectFrag = document.createDocumentFragment();
  const defaultOpt = document.createElement('option');
  defaultOpt.value = '';
  defaultOpt.textContent = 'Todas las categorías';
  selectFrag.append(defaultOpt);

  for (const cat of categoriasUnicas) {
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = cat;
    selectFrag.append(opt);
  }
  els.filterCategoria.replaceChildren(selectFrag);
  if (categoriasUnicas.includes(categoriaActual)) {
    els.filterCategoria.value = categoriaActual;
  }

  const listFrag = document.createDocumentFragment();
  const datalistCategorias = new Set(['General', ...categoriasUnicas]);
  for (const cat of datalistCategorias) {
    const opt = document.createElement('option');
    opt.value = cat;
    listFrag.append(opt);
  }
  els.categoriasList.replaceChildren(listFrag);
}

function getProductosFiltrados() {
  const query = els.searchInput.value.trim().toLowerCase();
  const categoria = els.filterCategoria.value;
  const estado = els.filterEstado.value;

  return state.productos.filter((p) => {
    if (categoria && p.categoria !== categoria) {
      return false;
    }
    if (estado !== '' && String(p.activo) !== estado) {
      return false;
    }
    if (query) {
      const haystack =
        `${p.sku} ${p.nombre} ${p.descripcion || ''} ${p.categoria}`.toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }
    return true;
  });
}

function hasActiveFilters() {
  return Boolean(
    els.searchInput.value.trim() ||
    els.filterCategoria.value ||
    els.filterEstado.value !== '',
  );
}

function createEmptyRow({ titulo, mensaje, accionLabel, onAction }) {
  const tr = document.createElement('tr');
  const td = document.createElement('td');
  td.colSpan = 7;
  td.className = 'table-state';

  const titleEl = document.createElement('p');
  titleEl.className = 'table-state-title';
  titleEl.textContent = titulo;

  const copyEl = document.createElement('p');
  copyEl.className = 'table-state-copy';
  copyEl.textContent = mensaje;

  td.append(titleEl, copyEl);

  if (accionLabel && onAction) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-secondary btn-sm';
    btn.textContent = accionLabel;
    btn.addEventListener('click', onAction);
    td.append(btn);
  }

  tr.append(td);
  return tr;
}

function createActionButton(label, isDanger, onClick) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = isDanger ? 'btn-action btn-action-danger' : 'btn-action';
  btn.textContent = label;
  btn.addEventListener('click', onClick);
  return btn;
}

function renderTable() {
  const filtrados = getProductosFiltrados();
  const total = state.productos.length;
  const filtrosActivos = hasActiveFilters();

  els.btnClearFilters.hidden = !filtrosActivos;

  if (total === 0) {
    els.tbody.replaceChildren(
      createEmptyRow({
        titulo: 'Aún no hay productos',
        mensaje:
          'Crea tu primer producto para empezar a gestionar el inventario.',
        accionLabel: 'Nuevo producto',
        onAction: () => abrirModalCrear(),
      }),
    );
    els.tableCount.textContent = '0 productos';
    return;
  }

  if (filtrados.length === 0) {
    els.tbody.replaceChildren(
      createEmptyRow({
        titulo: 'Sin coincidencias',
        mensaje:
          'Ningún producto coincide con la búsqueda o filtros seleccionados.',
        accionLabel: 'Limpiar filtros',
        onAction: limpiarFiltros,
      }),
    );
    els.tableCount.textContent = `Mostrando 0 de ${numberFormatter.format(total)} productos`;
    return;
  }

  const fragment = document.createDocumentFragment();

  for (const producto of filtrados) {
    const tr = document.createElement('tr');

    // SKU
    const tdSku = document.createElement('td');
    tdSku.className = 'cell-sku';
    tdSku.textContent = producto.sku;

    // Producto (nombre + descripción opcional)
    const tdProducto = document.createElement('td');
    tdProducto.className = 'cell-producto';
    const nameEl = document.createElement('div');
    nameEl.className = 'product-name';
    nameEl.textContent = producto.nombre;
    tdProducto.append(nameEl);

    if (producto.descripcion) {
      const descEl = document.createElement('div');
      descEl.className = 'product-desc';
      descEl.textContent = producto.descripcion;
      descEl.title = producto.descripcion;
      tdProducto.append(descEl);
    }

    // Categoría
    const tdCategoria = document.createElement('td');
    const badgeCat = document.createElement('span');
    badgeCat.className = 'badge-categoria';
    badgeCat.textContent = producto.categoria;
    tdCategoria.append(badgeCat);

    // Precio
    const tdPrecio = document.createElement('td');
    tdPrecio.className = 'text-right cell-num price-text';
    tdPrecio.textContent = currencyFormatter.format(Number(producto.precio));

    // Stock
    const tdStock = document.createElement('td');
    tdStock.className = 'text-right cell-num';
    const stockVal = Number(producto.stock);
    const stockSpan = document.createElement('span');
    stockSpan.className =
      stockVal === 0
        ? 'stock-pill stock-zero'
        : stockVal <= STOCK_BAJO_UMBRAL
          ? 'stock-pill stock-low'
          : 'stock-pill stock-ok';
    stockSpan.textContent = numberFormatter.format(stockVal);
    tdStock.append(stockSpan);

    // Estado
    const tdEstado = document.createElement('td');
    const statusBadge = document.createElement('span');
    statusBadge.className = producto.activo
      ? 'status-badge status-active'
      : 'status-badge status-inactive';
    statusBadge.textContent = producto.activo ? 'Activo' : 'Inactivo';
    tdEstado.append(statusBadge);

    // Acciones
    const tdAcciones = document.createElement('td');
    tdAcciones.className = 'text-right';
    const actionsWrap = document.createElement('div');
    actionsWrap.className = 'row-actions';
    actionsWrap.append(
      createActionButton('Editar', false, () => abrirModalEditar(producto)),
      createActionButton('Eliminar', true, () => abrirModalEliminar(producto)),
    );
    tdAcciones.append(actionsWrap);

    tr.append(
      tdSku,
      tdProducto,
      tdCategoria,
      tdPrecio,
      tdStock,
      tdEstado,
      tdAcciones,
    );
    fragment.append(tr);
  }

  els.tbody.replaceChildren(fragment);

  const countLabel =
    filtrados.length === total
      ? `${numberFormatter.format(total)} ${total === 1 ? 'producto' : 'productos'}`
      : `Mostrando ${numberFormatter.format(filtrados.length)} de ${numberFormatter.format(total)} productos`;
  els.tableCount.textContent = countLabel;
}

function limpiarFiltros() {
  els.searchInput.value = '';
  els.filterCategoria.value = '';
  els.filterEstado.value = '';
  renderTable();
}

async function cargarProductos({ silent = false } = {}) {
  if (!silent) {
    setTableLoading();
  }
  setErrorBanner('');
  els.btnRefresh.disabled = true;

  try {
    const data = await listarProductos();
    state.productos = Array.isArray(data) ? data : [];
    renderSummary(state.productos);
    syncCategorias(state.productos);
    renderTable();
  } catch (error) {
    const mensaje =
      error instanceof ApiError
        ? error.message
        : 'Ocurrió un error al cargar los productos.';
    setErrorBanner(mensaje);

    if (state.productos.length === 0) {
      els.tbody.replaceChildren(
        createEmptyRow({
          titulo: 'No se pudieron cargar los productos',
          mensaje,
          accionLabel: 'Reintentar',
          onAction: () => cargarProductos(),
        }),
      );
      els.tableCount.textContent = 'Sin conexión';
    } else {
      renderTable();
    }
    mostrarToast(mensaje, 'error');
  } finally {
    els.btnRefresh.disabled = false;
  }
}

function limpiarErroresFormulario() {
  els.formAlert.hidden = true;
  els.formAlert.textContent = '';

  for (const [field, input] of Object.entries(fieldInputs)) {
    input.classList.remove('is-invalid');
    const errEl = els.productoForm.querySelector(`[data-error-for="${field}"]`);
    if (errEl) {
      errEl.textContent = '';
    }
  }
}

function mostrarErrorCampo(field, mensaje) {
  const input = fieldInputs[field];
  if (input) {
    input.classList.add('is-invalid');
  }
  const errEl = els.productoForm.querySelector(`[data-error-for="${field}"]`);
  if (errEl) {
    errEl.textContent = mensaje;
  }
}

function mostrarAlertaFormulario(mensaje) {
  els.formAlert.textContent = mensaje;
  els.formAlert.hidden = false;
}

function setSavingState(saving) {
  state.isSaving = saving;
  els.btnSubmitDialog.disabled = saving;
  els.btnCancelDialog.disabled = saving;
  els.btnCloseDialog.disabled = saving;
  els.btnSubmitDialog.textContent = saving
    ? 'Guardando...'
    : state.editingId === null
      ? 'Crear producto'
      : 'Guardar cambios';
}

function abrirModalCrear() {
  state.editingId = null;
  els.productoForm.reset();
  els.inputCategoria.value = 'General';
  els.inputStock.value = '0';
  els.inputActivo.checked = true;
  limpiarErroresFormulario();

  els.dialogTitle.textContent = 'Nuevo producto';
  els.dialogSubtitle.textContent =
    'Completa la información para registrar un producto en el inventario.';
  els.btnSubmitDialog.textContent = 'Crear producto';

  els.productoDialog.showModal();
  els.inputSku.focus();
}

function abrirModalEditar(producto) {
  state.editingId = producto.id;
  els.productoForm.reset();
  limpiarErroresFormulario();

  els.inputSku.value = producto.sku ?? '';
  els.inputCategoria.value = producto.categoria ?? 'General';
  els.inputNombre.value = producto.nombre ?? '';
  els.inputPrecio.value =
    producto.precio !== null && producto.precio !== undefined
      ? Number(producto.precio).toFixed(2)
      : '';
  els.inputStock.value = String(producto.stock ?? 0);
  els.inputDescripcion.value = producto.descripcion ?? '';
  els.inputActivo.checked = Boolean(producto.activo);

  els.dialogTitle.textContent = 'Editar producto';
  els.dialogSubtitle.textContent = `Actualiza los datos del SKU ${producto.sku}.`;
  els.btnSubmitDialog.textContent = 'Guardar cambios';

  els.productoDialog.showModal();
  els.inputNombre.focus();
}

function cerrarModalProducto() {
  if (state.isSaving) {
    return;
  }
  els.productoDialog.close();
  state.editingId = null;
}

function validarYConstruirPayload() {
  limpiarErroresFormulario();

  const sku = els.inputSku.value.trim();
  const categoria = els.inputCategoria.value.trim();
  const nombre = els.inputNombre.value.trim();
  const precioRaw = els.inputPrecio.value.trim();
  const stockRaw = els.inputStock.value.trim();
  const descripcionRaw = els.inputDescripcion.value.trim();
  const activo = els.inputActivo.checked;

  let esValido = true;

  if (!sku) {
    mostrarErrorCampo('sku', 'El SKU es obligatorio.');
    esValido = false;
  } else if (sku.length > 30) {
    mostrarErrorCampo('sku', 'Máximo 30 caracteres.');
    esValido = false;
  }

  if (!categoria) {
    mostrarErrorCampo('categoria', 'La categoría es obligatoria.');
    esValido = false;
  } else if (categoria.length > 60) {
    mostrarErrorCampo('categoria', 'Máximo 60 caracteres.');
    esValido = false;
  }

  if (!nombre) {
    mostrarErrorCampo('nombre', 'El nombre es obligatorio.');
    esValido = false;
  } else if (nombre.length > 120) {
    mostrarErrorCampo('nombre', 'Máximo 120 caracteres.');
    esValido = false;
  }

  const precioNum = Number(precioRaw);
  if (!precioRaw || Number.isNaN(precioNum)) {
    mostrarErrorCampo('precio', 'Ingresa un precio válido.');
    esValido = false;
  } else if (precioNum <= 0) {
    mostrarErrorCampo('precio', 'El precio debe ser mayor a 0.');
    esValido = false;
  } else if (precioNum > PRECIO_MAX) {
    mostrarErrorCampo('precio', 'El precio máximo es 99,999,999.99.');
    esValido = false;
  } else if (!/^\d+(\.\d{1,2})?$/.test(precioRaw)) {
    mostrarErrorCampo('precio', 'Usa máximo 2 decimales.');
    esValido = false;
  }

  const stockNum = Number(stockRaw);
  if (
    stockRaw === '' ||
    Number.isNaN(stockNum) ||
    !Number.isInteger(stockNum)
  ) {
    mostrarErrorCampo('stock', 'El stock debe ser un número entero.');
    esValido = false;
  } else if (stockNum < 0) {
    mostrarErrorCampo('stock', 'El stock no puede ser negativo.');
    esValido = false;
  } else if (stockNum > INT_MAX) {
    mostrarErrorCampo('stock', 'Valor fuera de rango permitido.');
    esValido = false;
  }

  if (!esValido) {
    return null;
  }

  return {
    sku,
    nombre,
    descripcion: descripcionRaw === '' ? null : descripcionRaw,
    categoria,
    precio: precioNum.toFixed(2),
    stock: stockNum,
    activo,
  };
}

async function handleSubmitProducto(event) {
  event.preventDefault();
  if (state.isSaving) {
    return;
  }

  const payload = validarYConstruirPayload();
  if (!payload) {
    return;
  }

  const esEdicion = state.editingId !== null;
  setSavingState(true);

  try {
    if (esEdicion) {
      await actualizarProducto(state.editingId, payload);
      mostrarToast('Producto actualizado correctamente.', 'success');
    } else {
      await crearProducto(payload);
      mostrarToast('Producto creado correctamente.', 'success');
    }

    setSavingState(false);
    cerrarModalProducto();
    await cargarProductos({ silent: true });
  } catch (error) {
    setSavingState(false);

    if (error instanceof ApiError) {
      if (error.status === 409) {
        mostrarErrorCampo('sku', error.message);
        els.inputSku.focus();
      } else if (error.status === 422 && Array.isArray(error.details)) {
        let mappedAny = false;
        for (const item of error.details) {
          if (item.field && item.field in fieldInputs) {
            mostrarErrorCampo(item.field, item.message);
            mappedAny = true;
          }
        }
        if (!mappedAny) {
          mostrarAlertaFormulario(error.message);
        }
      } else {
        mostrarAlertaFormulario(error.message);
      }
      mostrarToast(error.message, 'error');
    } else {
      const fallback = 'No se pudo guardar el producto.';
      mostrarAlertaFormulario(fallback);
      mostrarToast(fallback, 'error');
    }
  }
}

function abrirModalEliminar(producto) {
  state.deletingProducto = producto;
  els.confirmNombre.textContent = producto.nombre;
  els.confirmSku.textContent = producto.sku;
  els.btnConfirmDelete.disabled = false;
  els.btnConfirmDelete.textContent = 'Eliminar producto';
  els.confirmDialog.showModal();
  els.btnCancelConfirm.focus();
}

function cerrarModalEliminar() {
  if (state.isDeleting) {
    return;
  }
  els.confirmDialog.close();
  state.deletingProducto = null;
}

async function handleConfirmDelete() {
  if (!state.deletingProducto || state.isDeleting) {
    return;
  }

  const target = state.deletingProducto;
  state.isDeleting = true;
  els.btnConfirmDelete.disabled = true;
  els.btnCancelConfirm.disabled = true;
  els.btnCloseConfirm.disabled = true;
  els.btnConfirmDelete.textContent = 'Eliminando...';

  try {
    await eliminarProducto(target.id);
    state.isDeleting = false;
    els.btnCancelConfirm.disabled = false;
    els.btnCloseConfirm.disabled = false;
    cerrarModalEliminar();
    mostrarToast(`Producto "${target.nombre}" eliminado.`, 'success');
    await cargarProductos({ silent: true });
  } catch (error) {
    state.isDeleting = false;
    els.btnConfirmDelete.disabled = false;
    els.btnCancelConfirm.disabled = false;
    els.btnCloseConfirm.disabled = false;
    els.btnConfirmDelete.textContent = 'Eliminar producto';

    const mensaje =
      error instanceof ApiError
        ? error.message
        : 'No se pudo eliminar el producto.';
    mostrarToast(mensaje, 'error');

    if (error instanceof ApiError && error.status === 404) {
      cerrarModalEliminar();
      await cargarProductos({ silent: true });
    }
  }
}

function setupBackdropClose(dialog, onClose) {
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) {
      onClose();
    }
  });
  dialog.addEventListener('cancel', (event) => {
    if (state.isSaving || state.isDeleting) {
      event.preventDefault();
    }
  });
}

function bindEvents() {
  els.btnNuevo.addEventListener('click', abrirModalCrear);
  els.btnRefresh.addEventListener('click', () => cargarProductos());
  els.btnRetry.addEventListener('click', () => cargarProductos());
  els.btnClearFilters.addEventListener('click', limpiarFiltros);

  els.searchInput.addEventListener('input', renderTable);
  els.filterCategoria.addEventListener('change', renderTable);
  els.filterEstado.addEventListener('change', renderTable);

  els.productoForm.addEventListener('submit', handleSubmitProducto);
  els.btnCloseDialog.addEventListener('click', cerrarModalProducto);
  els.btnCancelDialog.addEventListener('click', cerrarModalProducto);
  setupBackdropClose(els.productoDialog, cerrarModalProducto);

  els.btnCloseConfirm.addEventListener('click', cerrarModalEliminar);
  els.btnCancelConfirm.addEventListener('click', cerrarModalEliminar);
  els.btnConfirmDelete.addEventListener('click', handleConfirmDelete);
  setupBackdropClose(els.confirmDialog, cerrarModalEliminar);

  for (const [field, input] of Object.entries(fieldInputs)) {
    input.addEventListener('input', () => {
      input.classList.remove('is-invalid');
      const errEl = els.productoForm.querySelector(
        `[data-error-for="${field}"]`,
      );
      if (errEl) {
        errEl.textContent = '';
      }
      if (!els.formAlert.hidden) {
        els.formAlert.hidden = true;
      }
    });
  }
}

bindEvents();
cargarProductos();
