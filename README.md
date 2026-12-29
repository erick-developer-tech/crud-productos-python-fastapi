# Almacén - Gestión de productos

Aplicación web para la administración de un catálogo de productos. Incluye una API REST CRUD desarrollada con FastAPI y PostgreSQL (`psycopg` v3), y una interfaz frontend desacoplada construida únicamente con HTML5, CSS3 y JavaScript vanilla (módulos ES).

## Tecnologías utilizadas

- Backend: Python, FastAPI, Pydantic v2, `pydantic-settings`, `psycopg` v3 y Uvicorn / FastAPI CLI.
- Base de datos: PostgreSQL (base de datos `almacen`, tabla `public.productos`).
- Frontend: HTML5, CSS3 y JavaScript vanilla con módulos ES y `fetch` API (sin frameworks ni dependencias externas).

## Estructura del proyecto

```text
App3/
├── .gitignore
├── README.md
├── backend/
│   ├── .env.example          # Plantilla de variables de entorno
│   ├── requirements.txt      # Dependencias de Python
│   ├── sql/
│   │   └── schema.sql        # Definición de la tabla public.productos e índice
│   └── app/
│       ├── __init__.py       # Marca app como paquete para FastAPI CLI
│       ├── main.py           # Inicialización de FastAPI, CORS y registro de rutas
│       ├── core/
│       │   ├── config.py     # Carga de DATABASE_URL desde backend/.env
│       │   └── database.py   # Gestión de conexiones a PostgreSQL (get_db)
│       ├── schemas/
│       │   └── producto.py   # Modelos Pydantic de entrada y salida
│       ├── repositories/
│       │   └── producto_repo.py    # Consultas SQL parametrizadas (%s)
│       ├── services/
│       │   └── producto_service.py # Lógica de negocio y errores de dominio
│       └── routers/
│           └── productos.py  # Endpoints REST y códigos de estado HTTP
└── frontend/
    ├── index.html            # Vista única (tabla, filtros, modales y toasts)
    └── src/
        ├── styles/
        │   └── styles.css    # Estilos minimalistas con CSS Grid/Flexbox y variables
        ├── services/
        │   └── api.js        # Cliente HTTP (fetch) y manejo de errores de la API
        └── components/
            └── app.js        # Renderizado del DOM, validación y eventos
```

Las carpetas `frontend/public/`, `frontend/src/assets/` y `frontend/src/pages/` existen en la estructura base del proyecto y no contienen archivos activos actualmente.

## Requisitos previos

- Python 3.10 o superior.
- PostgreSQL en ejecución y accesible por TCP/IP.
- Un navegador web moderno.
- Servidor HTTP local para el frontend (`python -m http.server` o la extensión Live Server de VS Code), necesario para cargar módulos ES.

## Instalación y configuración

### 1. Base de datos

Crea la base de datos `almacen` en PostgreSQL y ejecuta el script `backend/sql/schema.sql`:

```sql
CREATE DATABASE almacen;
```

```powershell
psql -U postgres -d almacen -f backend/sql/schema.sql
```

También puedes ejecutar el contenido de `backend/sql/schema.sql` directamente desde pgAdmin u otro cliente SQL conectado a `almacen`.

### 2. Entorno virtual y dependencias

Desde la carpeta `backend/`, crea y activa el entorno virtual e instala las dependencias:

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### 3. Variables de entorno

Copia la plantilla `backend/.env.example` a `backend/.env`:

```powershell
Copy-Item .env.example .env
```

Edita `backend/.env` y define la cadena de conexión real en `DATABASE_URL`:

```env
DATABASE_URL=postgresql://usuario:contrasena@localhost:5432/almacen
```

## Ejecución en local

### Backend (FastAPI)

Con el entorno virtual activo en `backend/`:

```powershell
fastapi dev app/main.py
```

El servidor queda disponible en `http://127.0.0.1:8000`.

### Frontend (HTML, CSS y JS)

En una segunda terminal, sirve la carpeta `frontend/` por HTTP en el puerto `5500` (también están habilitados en CORS los puertos `5173` y `3000`):

```powershell
cd frontend
python -m http.server 5500
```

Luego abre `http://127.0.0.1:5500` (o `http://localhost:5500`) en el navegador. Alternativamente, puedes abrir `frontend/index.html` con la extensión Live Server de VS Code (puerto `5500` por defecto).

El frontend realiza las peticiones a `http://127.0.0.1:8000`, definido en `frontend/src/services/api.js`.

## Endpoints principales

| Método | Ruta | Descripción | Códigos HTTP |
| --- | --- | --- | --- |
| `GET` | `/` | Verificación básica del estado de la API. | `200` |
| `GET` | `/productos` | Lista productos. Admite filtros opcionales `?categoria=...&activo=true\|false`. | `200` |
| `GET` | `/productos/{producto_id}` | Obtiene un producto por su `id`. | `200`, `404` |
| `POST` | `/productos` | Crea un nuevo producto. | `201`, `400`, `409`, `422` |
| `PUT` | `/productos/{producto_id}` | Actualiza uno o varios campos de un producto y `fecha_actualizacion`. | `200`, `400`, `404`, `409`, `422` |
| `DELETE` | `/productos/{producto_id}` | Elimina un producto por su `id`. | `200`, `404` |

Resumen de códigos de error:
- `400`: cuerpo de actualización vacío o violación de restricciones de datos.
- `404`: producto inexistente.
- `409`: `sku` duplicado (restricción `UNIQUE`).
- `422`: error de validación de esquema en la petición.

## Documentación interactiva

Con el backend en ejecución, FastAPI genera automáticamente la documentación interactiva en Swagger UI:

- Swagger UI: `http://127.0.0.1:8000/docs`
- Esquema OpenAPI (JSON): `http://127.0.0.1:8000/openapi.json`
