import psycopg
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.database import get_db
from app.schemas.producto import ProductoCreate, ProductoResponse, ProductoUpdate
from app.services import producto_service
from app.services.producto_service import (
    ActualizacionVaciaError,
    ProductoNoEncontradoError,
    RestriccionDatosError,
    SkuDuplicadoError,
)

router = APIRouter(prefix="/productos", tags=["Productos"])


@router.get("", response_model=list[ProductoResponse], status_code=status.HTTP_200_OK)
def listar_productos(
    categoria: str | None = Query(default=None, max_length=60),
    activo: bool | None = Query(default=None),
    conn: psycopg.Connection = Depends(get_db),
) -> list[dict]:
    return producto_service.listar_productos(conn, categoria=categoria, activo=activo)


@router.get(
    "/{producto_id}",
    response_model=ProductoResponse,
    status_code=status.HTTP_200_OK,
)
def obtener_producto(
    producto_id: int,
    conn: psycopg.Connection = Depends(get_db),
) -> dict:
    try:
        return producto_service.obtener_producto(conn, producto_id)
    except ProductoNoEncontradoError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc


@router.post(
    "",
    response_model=ProductoResponse,
    status_code=status.HTTP_201_CREATED,
)
def crear_producto(
    payload: ProductoCreate,
    conn: psycopg.Connection = Depends(get_db),
) -> dict:
    try:
        return producto_service.crear_producto(conn, payload)
    except SkuDuplicadoError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc
    except RestriccionDatosError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc


@router.put(
    "/{producto_id}",
    response_model=ProductoResponse,
    status_code=status.HTTP_200_OK,
)
def actualizar_producto(
    producto_id: int,
    payload: ProductoUpdate,
    conn: psycopg.Connection = Depends(get_db),
) -> dict:
    try:
        return producto_service.actualizar_producto(conn, producto_id, payload)
    except ProductoNoEncontradoError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
    except SkuDuplicadoError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc
    except (ActualizacionVaciaError, RestriccionDatosError) as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc


@router.delete("/{producto_id}", status_code=status.HTTP_200_OK)
def eliminar_producto(
    producto_id: int,
    conn: psycopg.Connection = Depends(get_db),
) -> dict:
    try:
        eliminado = producto_service.eliminar_producto(conn, producto_id)
        return {
            "mensaje": "Producto eliminado correctamente.",
            "id": eliminado["id"],
        }
    except ProductoNoEncontradoError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
