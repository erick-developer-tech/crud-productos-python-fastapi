from typing import Any

import psycopg
from psycopg import errors

from app.repositories import producto_repo
from app.schemas.producto import ProductoCreate, ProductoUpdate


class ProductoNoEncontradoError(Exception):
    def __init__(self, producto_id: int) -> None:
        self.producto_id = producto_id
        super().__init__(f"Producto con id {producto_id} no encontrado.")


class SkuDuplicadoError(Exception):
    def __init__(self, sku: str) -> None:
        self.sku = sku
        super().__init__(f"Ya existe un producto con el SKU '{sku}'.")


class ActualizacionVaciaError(Exception):
    def __init__(self) -> None:
        super().__init__("Debe enviar al menos un campo para actualizar.")


class RestriccionDatosError(Exception):
    pass


def listar_productos(
    conn: psycopg.Connection,
    categoria: str | None = None,
    activo: bool | None = None,
) -> list[dict[str, Any]]:
    return producto_repo.listar_productos(conn, categoria=categoria, activo=activo)


def obtener_producto(conn: psycopg.Connection, producto_id: int) -> dict[str, Any]:
    producto = producto_repo.obtener_producto_por_id(conn, producto_id)
    if producto is None:
        raise ProductoNoEncontradoError(producto_id)
    return producto


def crear_producto(conn: psycopg.Connection, payload: ProductoCreate) -> dict[str, Any]:
    datos = payload.model_dump()
    try:
        return producto_repo.crear_producto(conn, datos)
    except errors.UniqueViolation as exc:
        conn.rollback()
        if exc.diag.constraint_name == "productos_sku_key":
            raise SkuDuplicadoError(datos["sku"]) from exc
        raise RestriccionDatosError(
            "Conflicto de unicidad al crear el producto."
        ) from exc
    except (
        errors.CheckViolation,
        errors.NotNullViolation,
        errors.StringDataRightTruncation,
        errors.NumericValueOutOfRange,
    ) as exc:
        conn.rollback()
        raise RestriccionDatosError(
            "Los datos del producto no cumplen las restricciones de la base de datos."
        ) from exc


def actualizar_producto(
    conn: psycopg.Connection,
    producto_id: int,
    payload: ProductoUpdate,
) -> dict[str, Any]:
    cambios = payload.model_dump(exclude_unset=True)
    if not cambios:
        raise ActualizacionVaciaError()

    try:
        producto = producto_repo.actualizar_producto(conn, producto_id, cambios)
    except errors.UniqueViolation as exc:
        conn.rollback()
        if exc.diag.constraint_name == "productos_sku_key":
            raise SkuDuplicadoError(cambios["sku"]) from exc
        raise RestriccionDatosError(
            "Conflicto de unicidad al actualizar el producto."
        ) from exc
    except (
        errors.CheckViolation,
        errors.NotNullViolation,
        errors.StringDataRightTruncation,
        errors.NumericValueOutOfRange,
    ) as exc:
        conn.rollback()
        raise RestriccionDatosError(
            "Los datos actualizados no cumplen las restricciones de la base de datos."
        ) from exc

    if producto is None:
        raise ProductoNoEncontradoError(producto_id)
    return producto


def eliminar_producto(conn: psycopg.Connection, producto_id: int) -> dict[str, Any]:
    producto = producto_repo.eliminar_producto(conn, producto_id)
    if producto is None:
        raise ProductoNoEncontradoError(producto_id)
    return producto
