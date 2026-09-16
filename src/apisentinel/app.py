from __future__ import annotations

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import structlog
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from apisentinel.api.middleware import RequestIdMiddleware
from apisentinel.api.router import api_router
from apisentinel.common.errors import ApiSentinelError
from apisentinel.config import Settings, get_settings
from apisentinel.database.advisory_lock import SchedulerAdvisoryLock
from apisentinel.database.session import Database
from apisentinel.monitoring.http_client import PinnedHttpClient
from apisentinel.monitoring.processor import CheckResultProcessor
from apisentinel.monitoring.scheduler import MonitorScheduler
from apisentinel.security.encryption import EncryptionService
from apisentinel.security.headers import SecurityHeadersMiddleware
from apisentinel.security.rate_limit import InMemoryRateLimiter
from apisentinel.security.ssrf_guard import SsrfGuard

logger = structlog.get_logger(__name__)


def configure_logging(settings: Settings) -> None:
    structlog.configure(
        processors=[
            structlog.processors.TimeStamper(fmt="iso"),
            structlog.processors.add_log_level,
            structlog.processors.JSONRenderer(),
        ],
        wrapper_class=structlog.make_filtering_bound_logger(
            getattr(logging, settings.log_level.upper(), logging.INFO)
        ),
    )


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings = get_settings()
    configure_logging(settings)

    database = Database(settings)
    await database.verify_connectivity()

    encryption = EncryptionService(settings.encryption_key)
    ssrf_guard = SsrfGuard(settings)
    http_client = PinnedHttpClient(settings, ssrf_guard)
    processor = CheckResultProcessor(database, settings, encryption, http_client)
    scheduler = MonitorScheduler(database, settings, processor)
    advisory_lock = SchedulerAdvisoryLock(settings.database_url)

    app.state.settings = settings
    app.state.database = database
    app.state.encryption = encryption
    app.state.ssrf_guard = ssrf_guard
    app.state.http_client = http_client
    app.state.processor = processor
    app.state.scheduler = scheduler
    app.state.advisory_lock = advisory_lock
    app.state.rate_limiters = {
        "auth": InMemoryRateLimiter(settings.rate_limit_auth_per_minute),
        "check": InMemoryRateLimiter(settings.rate_limit_check_per_minute),
    }

    is_active_scheduler = await advisory_lock.try_acquire()
    if is_active_scheduler:
        await scheduler.start()
        logger.info("startup_scheduler_active")
    else:
        logger.info("startup_scheduler_inactive_worker")

    try:
        yield
    finally:
        if is_active_scheduler:
            await scheduler.stop()
        await http_client.aclose()
        await advisory_lock.release()
        await database.dispose()


def create_app() -> FastAPI:
    app = FastAPI(
        title="APISentinel",
        description="Asynchronous API uptime, performance, and incident-monitoring platform",
        version="0.1.0",
        lifespan=lifespan,
    )

    settings = get_settings()

    app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins_list, allow_credentials=True, allow_methods=["*"], allow_headers=["*"])
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=settings.trusted_hosts_list)
    app.add_middleware(SecurityHeadersMiddleware)
    app.add_middleware(RequestIdMiddleware)

    @app.exception_handler(ApiSentinelError)
    async def handle_api_error(request: Request, exc: ApiSentinelError) -> JSONResponse:
        request_id = getattr(request.state, "request_id", None)
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "error_code": exc.error_code,
                "message": exc.message,
                "details": exc.details,
                "request_id": request_id,
            },
        )

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_error(request: Request, exc: StarletteHTTPException) -> JSONResponse:
        request_id = getattr(request.state, "request_id", None)
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "error_code": "http_error",
                "message": str(exc.detail),
                "details": {},
                "request_id": request_id,
            },
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
        request_id = getattr(request.state, "request_id", None)
        return JSONResponse(
            status_code=422,
            content={
                "error_code": "validation_failed",
                "message": "request validation failed",
                "details": {"errors": exc.errors()},
                "request_id": request_id,
            },
        )

    app.include_router(api_router)
    return app


app = create_app()
