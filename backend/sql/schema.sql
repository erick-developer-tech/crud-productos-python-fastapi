-- Estructura real de la base de datos `almacen` (PostgreSQL 18.6)
-- Documentada mediante consulta a `information_schema.columns`,
-- `pg_constraint`, `pg_indexes` y `pg_sequences` (2026-12-29).
-- Nota: `pg_dump` no se encontró disponible en el entorno.

CREATE TABLE IF NOT EXISTS public.productos (
    id SERIAL,
    sku VARCHAR(30) NOT NULL,
    nombre VARCHAR(120) NOT NULL,
    descripcion TEXT,
    categoria VARCHAR(60) NOT NULL DEFAULT 'General',
    precio NUMERIC(10, 2) NOT NULL,
    stock INTEGER NOT NULL DEFAULT 0,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    fecha_creacion TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT productos_pkey PRIMARY KEY (id),
    CONSTRAINT productos_sku_key UNIQUE (sku),
    CONSTRAINT productos_precio_check CHECK (precio > 0),
    CONSTRAINT productos_stock_check CHECK (stock >= 0)
);

CREATE INDEX IF NOT EXISTS idx_productos_categoria ON public.productos USING btree (categoria);