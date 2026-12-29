from typing import Any

import psycopg

_COLUMNS = (
    "id, sku, nombre, descripcion, categoria, precio, stock, activo, "
    "fecha_creacion, fecha_actualizacion"
)

_ALLOWED_UPDATE_FIELDS = frozenset(
    {"sku", "nombre", "descripcion", "categoria", "precio", "stock", "activo"}
)


def listar_productos(
    conn: psycopg.Connection,
    categoria: str | None = None,
    activo: bool | None = None,
) -> list[dict[str, Any]]:
    condiciones: list[str] = []
    params: list[Any] = []

    if categoria is not None:
        condiciones.append("categoria = %s")
        params.append(categoria)
    if activo is not None:
        condiciones.append("activo = %s")
        params.append(activo)

    where_sql = f" WHERE {' AND '.join(condiciones)}" if condiciones else ""
    query = f"SELECT {_COLUMNS} FROM public.productos{where_sql} ORDER BY id ASC"

    with conn.cursor() as cur:
        cur.execute(query, params)
        return list(cur.fetchall())


def obtener_producto_por_id(
    conn: psycopg.Connection,
    producto_id: int,
) -> dict[str, Any] | None:
    query = f"SELECT {_COLUMNS} FROM public.productos WHERE id = %s"
    with conn.cursor() as cur:
        cur.execute(query, (producto_id,))
        return cur.fetchone()


def crear_producto(
    conn: psycopg.Connection,
    datos: dict[str, Any],
) -> dict[str, Any]:
    query = f"""
        INSERT INTO public.productos (
            sku, nombre, descripcion, categoria, precio, stock, activo
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s)
        RETURNING {_COLUMNS}
    """
    params = (
        datos["sku"],
        datos["nombre"],
        datos.get("descripcion"),
        datos["categoria"],
        datos["precio"],
        datos["stock"],
        datos["activo"],
    )
    with conn.cursor() as cur:
        cur.execute(query, params)
        return cur.fetchone()


def actualizar_producto(
    conn: psycopg.Connection,
    producto_id: int,
    cambios: dict[str, Any],
) -> dict[str, Any] | None:
    campos_validos = [campo for campo in cambios if campo in _ALLOWED_UPDATE_FIELDS]
    if not campos_validos:
        raise ValueError("No se proporcionaron campos válidos para actualizar.")

    set_clauses = [f"{campo} = %s" for campo in campos_validos]
    set_clauses.append("fecha_actualizacion = CURRENT_TIMESTAMP")
    params: list[Any] = [cambios[campo] for campo in campos_validos]
    params.append(producto_id)

    query = (
        f"UPDATE public.productos "
        f"SET {', '.join(set_clauses)} "
        f"WHERE id = %s "
        f"RETURNING {_COLUMNS}"
    )
    with conn.cursor() as cur:
        cur.execute(query, params)
        return cur.fetchone()


def eliminar_producto(
    conn: psycopg.Connection,
    producto_id: int,
) -> dict[str, Any] | None:
    query = f"DELETE FROM public.productos WHERE id = %s RETURNING {_COLUMNS}"
    with conn.cursor() as cur:
        cur.execute(query, (producto_id,))
        return cur.fetchone()
