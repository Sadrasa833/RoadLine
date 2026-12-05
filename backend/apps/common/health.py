"""Bounded liveness and readiness probes.

Responses contain only component status words. Exception messages, broker
URLs, hostnames, and credentials are never returned to the caller.
"""
from __future__ import annotations

import logging
import threading
import time
import uuid

from django.conf import settings
from django.core.cache import cache
from django.db import connection
from django.http import JsonResponse

logger = logging.getLogger(__name__)

_OK = "ok"
_UNAVAILABLE = "unavailable"
_DISABLED = "disabled"


def _database_ok() -> bool:
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
        return True
    except Exception:
        logger.warning("Readiness database check failed", exc_info=True)
        return False


def _cache_ok() -> bool:
    key = f"roadline:health:{uuid.uuid4()}"
    try:
        cache.set(key, "ok", timeout=5)
        healthy = cache.get(key) == "ok"
        cache.delete(key)
        return healthy
    except Exception:
        logger.warning("Readiness cache check failed", exc_info=True)
        return False


def _celery_worker_ok(timeout: float) -> bool:
    """Ping workers with a hard wall-clock bound.

    Kombu may retry broker connections internally, so the ping runs in a
    daemon thread and the request waits only for ``timeout`` plus a small
    margin. A stalled probe can never hold the health endpoint open.
    """
    outcome: dict[str, bool] = {}
    finished = threading.Event()

    def probe() -> None:
        try:
            from config.celery import app

            replies = app.control.ping(timeout=timeout, limit=1)
            outcome["ok"] = bool(replies)
        except Exception:
            logger.warning("Readiness worker check failed", exc_info=True)
            outcome["ok"] = False
        finally:
            finished.set()

    worker = threading.Thread(
        target=probe,
        name="roadline-health-celery",
        daemon=True,
    )
    worker.start()
    finished.wait(timeout + 0.5)
    return bool(outcome.get("ok")) if finished.is_set() else False


def liveness(_request):
    response = JsonResponse({"status": _OK})
    response["Cache-Control"] = "no-store"
    return response


def readiness(_request):
    started = time.monotonic()
    database_ok = _database_ok()
    cache_ok = _cache_ok()

    if getattr(settings, "HEALTH_CHECK_CELERY", False):
        worker_status = (
            _OK if _celery_worker_ok(settings.HEALTH_CELERY_TIMEOUT_SECONDS)
            else _UNAVAILABLE
        )
    else:
        worker_status = _DISABLED

    checks = {
        "database": _OK if database_ok else _UNAVAILABLE,
        "cache": _OK if cache_ok else _UNAVAILABLE,
        "worker": worker_status,
    }
    ready = database_ok and cache_ok and worker_status in {_OK, _DISABLED}
    response = JsonResponse(
        {
            "status": _OK if ready else _UNAVAILABLE,
            "checks": checks,
            "duration_ms": round((time.monotonic() - started) * 1000, 1),
        },
        status=200 if ready else 503,
    )
    response["Cache-Control"] = "no-store"
    return response
