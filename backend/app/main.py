from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.core.database import Base, SessionLocal, engine
from app.routers import (
    auth,
    blueprints,
    businesses,
    collaboration,
    dashboard,
    ecosystems,
    marketplace,
    matching,
    notifications,
    opportunities,
    reputation,
)
from app.seed import seed_database


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_database(db)
    yield


app = FastAPI(
    title="SEVA API",
    description="Modular Entrepreneurial Ecosystem and Rural Micro-Business Networking Platform",
    version="0.2.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def safe_unhandled_exception_handler(_request, exc: Exception):
    # Never expose internal stack traces to API callers.
    if settings.env == "development":
        return JSONResponse(status_code=500, content={"detail": f"Internal server error: {type(exc).__name__}"})
    return JSONResponse(status_code=500, content={"detail": "An unexpected internal error occurred."})


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "seva-api", "version": "0.2.0"}


app.include_router(auth.router)
app.include_router(dashboard.router)
app.include_router(businesses.router)
app.include_router(blueprints.router)
app.include_router(collaboration.router)
app.include_router(matching.router)
app.include_router(opportunities.router)
app.include_router(notifications.router)
app.include_router(reputation.router)
app.include_router(ecosystems.router)
app.include_router(marketplace.router)
