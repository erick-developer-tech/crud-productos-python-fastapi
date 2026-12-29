const API_BASE_URL = 'http://127.0.0.1:8000';

export class ApiError extends Error {
  constructor(message, status = 0, details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

function formatValidationDetails(detail) {
  if (!Array.isArray(detail)) {
    return null;
  }

  return detail.map((item) => {
    const path = Array.isArray(item.loc)
      ? item.loc.filter((part) => part !== 'body').join('.')
      : '';
    return {
      field: path,
      message: item.msg || 'Valor inválido.',
    };
  });
}

function resolveErrorMessage(status, data) {
  const detail = data?.detail;

  if (status === 404) {
    return typeof detail === 'string'
      ? detail
      : 'El producto solicitado no existe o ya fue eliminado.';
  }

  if (status === 409) {
    return typeof detail === 'string'
      ? detail
      : 'Ya existe un producto registrado con ese SKU.';
  }

  if (status === 422) {
    const fieldErrors = formatValidationDetails(detail);
    if (fieldErrors && fieldErrors.length > 0) {
      const resumen = fieldErrors
        .map((err) =>
          err.field ? `${err.field}: ${err.message}` : err.message,
        )
        .join(' · ');
      return `Revisa los datos enviados (${resumen}).`;
    }
    return typeof detail === 'string'
      ? detail
      : 'Los datos enviados no son válidos.';
  }

  if (status >= 500) {
    return 'Error interno en el servidor. Intenta nuevamente en unos momentos.';
  }

  if (typeof detail === 'string') {
    return detail;
  }

  return `Error inesperado de la API (HTTP ${status}).`;
}

async function request(path, options = {}) {
  const { headers, ...rest } = options;
  let response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      headers: {
        Accept: 'application/json',
        ...headers,
      },
    });
  } catch {
    throw new ApiError(
      `No se pudo conectar con la API en ${API_BASE_URL}. Verifica que el servidor FastAPI esté en ejecución.`,
      0,
    );
  }

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const data = isJson ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    const message = resolveErrorMessage(response.status, data);
    const details =
      response.status === 422 ? formatValidationDetails(data?.detail) : null;
    throw new ApiError(message, response.status, details);
  }

  return data;
}

export async function listarProductos({ categoria, activo } = {}) {
  const params = new URLSearchParams();

  if (categoria) {
    params.set('categoria', categoria);
  }
  if (typeof activo === 'boolean') {
    params.set('activo', String(activo));
  }

  const query = params.toString();
  return request(`/productos${query ? `?${query}` : ''}`, { method: 'GET' });
}

export async function crearProducto(payload) {
  return request('/productos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function actualizarProducto(id, payload) {
  return request(`/productos/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function eliminarProducto(id) {
  return request(`/productos/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
