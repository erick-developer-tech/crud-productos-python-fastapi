from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, model_validator

_NOT_NULL_UPDATE_FIELDS = (
    "sku",
    "nombre",
    "categoria",
    "precio",
    "stock",
    "activo",
)


class ProductoBase(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    sku: str = Field(..., min_length=1, max_length=30, description="Código SKU único")
    nombre: str = Field(
        ..., min_length=1, max_length=120, description="Nombre del producto"
    )
    descripcion: str | None = Field(default=None, description="Descripción opcional")
    categoria: str = Field(
        default="General",
        min_length=1,
        max_length=60,
        description="Categoría del producto",
    )
    precio: Decimal = Field(
        ...,
        gt=0,
        max_digits=10,
        decimal_places=2,
        description="Precio unitario mayor a 0 (NUMERIC(10, 2))",
    )
    stock: int = Field(
        default=0,
        ge=0,
        le=2_147_483_647,
        description="Existencias disponibles (entero >= 0)",
    )
    activo: bool = Field(default=True, description="Indica si el producto está activo")


class ProductoCreate(ProductoBase):
    pass


class ProductoUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    sku: str | None = Field(default=None, min_length=1, max_length=30)
    nombre: str | None = Field(default=None, min_length=1, max_length=120)
    descripcion: str | None = Field(default=None)
    categoria: str | None = Field(default=None, min_length=1, max_length=60)
    precio: Decimal | None = Field(default=None, gt=0, max_digits=10, decimal_places=2)
    stock: int | None = Field(default=None, ge=0, le=2_147_483_647)
    activo: bool | None = Field(default=None)

    @model_validator(mode="after")
    def validar_campos_no_nulos(self) -> "ProductoUpdate":
        nulos_invalidos = [
            campo
            for campo in _NOT_NULL_UPDATE_FIELDS
            if campo in self.model_fields_set and getattr(self, campo) is None
        ]
        if nulos_invalidos:
            campos = ", ".join(nulos_invalidos)
            raise ValueError(f"Los siguientes campos no pueden ser null: {campos}")
        return self


class ProductoResponse(ProductoBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    fecha_creacion: datetime
    fecha_actualizacion: datetime
