from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers.productos import router as productos_router

app = FastAPI(
    title="API Almacén - Productos",
    description="CRUD REST para la gestión de productos en PostgreSQL.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5500",
        "http://127.0.0.1:5500",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(productos_router)


@app.get("/", tags=["Salud"])
def health_check() -> dict[str, str]:
    return {"mensaje": "API de Almacén operativa", "docs": "/docs"}
