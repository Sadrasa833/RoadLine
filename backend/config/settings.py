"""Django settings for the Roadline operations platform."""
import os
import re
from datetime import timedelta
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def env(name: str, default: str | None = None) -> str:
    value = os.getenv(name, default)
    if value is None:
        raise ImproperlyConfigured(f"Missing required environment variable: {name}")
    return value


def env_bool(name: str, default: bool = False) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def env_list(name: str, default: str = "") -> list[str]:
    return [item.strip() for item in os.getenv(name, default).split(",") if item.strip()]


def env_rate(name: str, default: str) -> str:
    value = env(name, default).strip()
    if not re.fullmatch(
        r"\d+/(s|sec|second|m|min|minute|h|hr|hour|d|day)", value
    ):
        raise ImproperlyConfigured(
            f"{name} must be a DRF throttle rate such as '5/hour'."
        )
    return value


DJANGO_ENV = env("DJANGO_ENV", "development").strip().lower()
if DJANGO_ENV not in {"development", "production"}:
    raise ImproperlyConfigured(
        "DJANGO_ENV must be either 'development' or 'production'."
    )

DEBUG = env_bool("DJANGO_DEBUG", False)
if DJANGO_ENV == "production" and DEBUG:
    raise ImproperlyConfigured("DJANGO_DEBUG must be False in production.")

SECRET_KEY = os.getenv("DJANGO_SECRET_KEY", "")
if not SECRET_KEY:
    if not DEBUG:
        raise ImproperlyConfigured(
            "DJANGO_SECRET_KEY must be set when DJANGO_DEBUG is False."
        )
    SECRET_KEY = "dev-only-insecure-key-change-before-production"
ALLOWED_HOSTS = env_list("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1,[::1]")

TRACKING_OTP_TTL_SECONDS = int(env("TRACKING_OTP_TTL_SECONDS", "600"))
if not 300 <= TRACKING_OTP_TTL_SECONDS <= 1800:
    raise ImproperlyConfigured(
        "TRACKING_OTP_TTL_SECONDS must be between 300 and 1800 seconds."
    )
TRACKING_OTP_MAX_ATTEMPTS = int(env("TRACKING_OTP_MAX_ATTEMPTS", "5"))
if not 3 <= TRACKING_OTP_MAX_ATTEMPTS <= 10:
    raise ImproperlyConfigured(
        "TRACKING_OTP_MAX_ATTEMPTS must be between 3 and 10."
    )
DEMO_CONTENT_ENABLED = env_bool("DEMO_CONTENT_ENABLED", DEBUG)

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "corsheaders",
    "rest_framework",
    "rest_framework_simplejwt.token_blacklist",
    "django_filters",
    "drf_spectacular",
    "apps.common",
    "apps.accounts",
    "apps.customers",
    "apps.drivers",
    "apps.fleet",
    "apps.services",
    "apps.locations",
    "apps.content",
    "apps.requests",
    "apps.notifications",
    "apps.executive",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

try:
    import whitenoise  # noqa: F401

    MIDDLEWARE.insert(1, "whitenoise.middleware.WhiteNoiseMiddleware")
except ImportError:
    pass

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

DB_ENGINE = env("DB_ENGINE", "postgresql")
if DB_ENGINE == "sqlite":
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / env("SQLITE_NAME", "db.sqlite3"),
        }
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": env("POSTGRES_DB", "roadline_towing"),
            "USER": env("POSTGRES_USER", "postgres"),
            "PASSWORD": env("POSTGRES_PASSWORD", ""),
            "HOST": env("POSTGRES_HOST", "127.0.0.1"),
            "PORT": env("POSTGRES_PORT", "5432"),
            "CONN_MAX_AGE": int(env("DB_CONN_MAX_AGE", "60")),
            "OPTIONS": {
                "connect_timeout": int(env("DB_CONNECT_TIMEOUT", "3")),
            },
        }
    }

AUTH_USER_MODEL = "accounts.User"

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en-ca"
TIME_ZONE = env("DJANGO_TIME_ZONE", "America/Toronto")
USE_I18N = True
USE_TZ = True

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
}
try:
    import whitenoise  # noqa: F401

    STORAGES["staticfiles"] = {
        "BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"
    }
except ImportError:
    pass

MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

CORS_ALLOWED_ORIGINS = env_list(
    "CORS_ALLOWED_ORIGINS",
    "http://localhost:3000,http://127.0.0.1:3000",
)
CORS_ALLOW_CREDENTIALS = False
CSRF_TRUSTED_ORIGINS = env_list(
    "CSRF_TRUSTED_ORIGINS",
    "http://localhost:3000,http://127.0.0.1:3000,http://localhost:8000",
)

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
        "rest_framework.authentication.SessionAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": (
        "rest_framework.permissions.IsAuthenticated",
    ),
    "DEFAULT_PAGINATION_CLASS": "apps.common.pagination.StandardResultsSetPagination",
    "PAGE_SIZE": 20,
    "NUM_PROXIES": int(env("DRF_NUM_PROXIES", "1")),
    "DEFAULT_FILTER_BACKENDS": (
        "django_filters.rest_framework.DjangoFilterBackend",
        "rest_framework.filters.SearchFilter",
        "rest_framework.filters.OrderingFilter",
    ),
    "DEFAULT_THROTTLE_CLASSES": (
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
    ),
    "DEFAULT_THROTTLE_RATES": {
        "anon": "120/min",
        "user": "600/min",
        "request_create": "5/hour",
        "contact_create": "5/hour",
        "tracking_otp_request": env_rate(
            "TRACKING_OTP_REQUEST_RATE", "5/hour"
        ),
        "tracking_otp_reference": env_rate(
            "TRACKING_OTP_REFERENCE_RATE", "5/hour"
        ),
        "tracking_verify": env_rate("TRACKING_VERIFY_RATE", "20/hour"),
        "tracking_verify_reference": env_rate(
            "TRACKING_VERIFY_REFERENCE_RATE", "20/hour"
        ),
        "login": "5/min",
        "refresh": "30/min",
        "logout": env_rate("LOGOUT_RATE", "30/min"),
    },
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "EXCEPTION_HANDLER": "apps.common.exceptions.api_exception_handler",
    "DATETIME_FORMAT": "iso-8601",
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=int(env("JWT_ACCESS_MINUTES", "30"))),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=int(env("JWT_REFRESH_DAYS", "1"))),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
    "UPDATE_LAST_LOGIN": True,
    "AUTH_HEADER_TYPES": ("Bearer",),
}

SPECTACULAR_SETTINGS = {
    "TITLE": "Roadline Towing & Transport API",
    "DESCRIPTION": (
        "Public content and request intake APIs plus authenticated operations "
        "APIs for the Roadline Towing & Transport platform."
    ),
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
    "COMPONENT_SPLIT_REQUEST": True,
    "SECURITY": [{"jwtAuth": []}],
    "APPEND_COMPONENTS": {
        "securitySchemes": {
            "jwtAuth": {
                "type": "http",
                "scheme": "bearer",
                "bearerFormat": "JWT",
            }
        }
    },
}

CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        "LOCATION": "roadline-local",
    }
}
REDIS_URL = os.getenv("REDIS_URL", "")
if REDIS_URL:
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.redis.RedisCache",
            "LOCATION": REDIS_URL,
            "OPTIONS": {
                "socket_timeout": 2,
                "socket_connect_timeout": 2,
            },
        }
    }
elif not DEBUG:
    raise ImproperlyConfigured(
        "REDIS_URL must be set when DJANGO_DEBUG is False so throttling is "
        "shared across application workers."
    )

CELERY_BROKER_URL = env("CELERY_BROKER_URL", REDIS_URL or "redis://localhost:6379/0")
CELERY_RESULT_BACKEND = env("CELERY_RESULT_BACKEND", REDIS_URL or "redis://localhost:6379/1")
CELERY_TASK_ALWAYS_EAGER = env_bool("CELERY_TASK_ALWAYS_EAGER", not bool(REDIS_URL))
# When tasks run eagerly (local development and tests), propagate task errors
# so callers can invalidate one-time tracking codes instead of silently
# accepting an email that was never delivered.
CELERY_TASK_EAGER_PROPAGATES = env_bool(
    "CELERY_TASK_EAGER_PROPAGATES", CELERY_TASK_ALWAYS_EAGER
)
CELERY_TASK_SERIALIZER = "json"
CELERY_ACCEPT_CONTENT = ["json"]
CELERY_TIMEZONE = TIME_ZONE

HEALTH_CHECK_CELERY = env_bool(
    "HEALTH_CHECK_CELERY", not CELERY_TASK_ALWAYS_EAGER
)
HEALTH_CELERY_TIMEOUT_SECONDS = float(
    env("HEALTH_CELERY_TIMEOUT_SECONDS", "1.0")
)
if not 0.1 <= HEALTH_CELERY_TIMEOUT_SECONDS <= 5:
    raise ImproperlyConfigured(
        "HEALTH_CELERY_TIMEOUT_SECONDS must be between 0.1 and 5 seconds."
    )

EMAIL_BACKEND = env(
    "DJANGO_EMAIL_BACKEND", "django.core.mail.backends.console.EmailBackend"
)
EMAIL_HOST = os.getenv("EMAIL_HOST", "")
EMAIL_PORT = int(env("EMAIL_PORT", "587"))
EMAIL_HOST_USER = os.getenv("EMAIL_HOST_USER", "")
EMAIL_HOST_PASSWORD = os.getenv("EMAIL_HOST_PASSWORD", "")
EMAIL_USE_TLS = env_bool("EMAIL_USE_TLS", True)
DEFAULT_FROM_EMAIL = env(
    "DEFAULT_FROM_EMAIL", "Roadline Dispatch <dispatch@roadline.example>"
)
STAFF_NOTIFICATION_EMAILS = env_list(
    "STAFF_NOTIFICATION_EMAILS", "dispatch@roadline.example"
)

FRONTEND_URL = env("FRONTEND_URL", "http://localhost:3000")
GOOGLE_MAPS_API_KEY = os.getenv("GOOGLE_MAPS_API_KEY", "")
STRIPE_SECRET_KEY = os.getenv("STRIPE_SECRET_KEY", "")

SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"
X_FRAME_OPTIONS = "DENY"
SESSION_COOKIE_HTTPONLY = True
CSRF_COOKIE_HTTPONLY = False
SESSION_COOKIE_SAMESITE = "Lax"
CSRF_COOKIE_SAMESITE = "Lax"

if not DEBUG:
    SECURE_SSL_REDIRECT = env_bool("SECURE_SSL_REDIRECT", True)
    SECURE_COOKIES = env_bool("DJANGO_SECURE_COOKIES", True)
    SESSION_COOKIE_SECURE = SECURE_COOKIES
    CSRF_COOKIE_SECURE = SECURE_COOKIES
    SECURE_HSTS_SECONDS = int(env("SECURE_HSTS_SECONDS", "31536000"))
    SECURE_HSTS_INCLUDE_SUBDOMAINS = env_bool(
        "SECURE_HSTS_INCLUDE_SUBDOMAINS", False
    )
    SECURE_HSTS_PRELOAD = env_bool("SECURE_HSTS_PRELOAD", False)
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

if not DEBUG:
    weak_secret_values = {
        "dev-only-insecure-key-change-before-production",
        "django-insecure-change-me",
    }
    placeholder_markers = (
        "replace-with",
        "replace_with",
        "change-me",
        "change_me",
        "changeme",
        "placeholder",
        "your-secret",
        "your_secret",
        "strong-database-password",
    )
    if (
        len(SECRET_KEY) < 50
        or len(set(SECRET_KEY)) < 5
        or SECRET_KEY in weak_secret_values
        or SECRET_KEY.startswith("django-insecure-")
        or any(marker in SECRET_KEY.lower() for marker in placeholder_markers)
    ):
        raise ImproperlyConfigured(
            "DJANGO_SECRET_KEY must be a unique value of at least 50 characters "
            "when DEBUG is False."
        )
    public_hosts = [host for host in ALLOWED_HOSTS if host != "backend"]
    if not public_hosts or any(
        host in {"*", "localhost", "127.0.0.1", "[::1]"}
        for host in public_hosts
    ):
        raise ImproperlyConfigured(
            "DJANGO_ALLOWED_HOSTS must list the public production hostnames "
            "when DEBUG is False."
        )
    if not FRONTEND_URL.startswith("https://"):
        raise ImproperlyConfigured(
            "FRONTEND_URL must use https when DEBUG is False."
        )
    if not CSRF_TRUSTED_ORIGINS or any(
        not origin.startswith("https://") for origin in CSRF_TRUSTED_ORIGINS
    ):
        raise ImproperlyConfigured(
            "CSRF_TRUSTED_ORIGINS must contain only https origins when DEBUG "
            "is False."
        )
    if any(
        not origin.startswith("https://") for origin in CORS_ALLOWED_ORIGINS
    ):
        raise ImproperlyConfigured(
            "CORS_ALLOWED_ORIGINS must contain only https origins when DEBUG "
            "is False."
        )
    if not SECURE_SSL_REDIRECT:
        raise ImproperlyConfigured(
            "SECURE_SSL_REDIRECT must be enabled when DEBUG is False."
        )
    if not SESSION_COOKIE_SECURE or not CSRF_COOKIE_SECURE:
        raise ImproperlyConfigured(
            "SESSION_COOKIE_SECURE and CSRF_COOKIE_SECURE must be enabled when "
            "DEBUG is False."
        )
    if SECURE_HSTS_SECONDS <= 0:
        raise ImproperlyConfigured(
            "SECURE_HSTS_SECONDS must be greater than zero when DEBUG is False."
        )
    insecure_email_backends = {
        "django.core.mail.backends.console.EmailBackend",
        "django.core.mail.backends.filebased.EmailBackend",
        "django.core.mail.backends.locmem.EmailBackend",
        "django.core.mail.backends.dummy.EmailBackend",
    }
    if EMAIL_BACKEND in insecure_email_backends:
        raise ImproperlyConfigured(
            "A real email backend must be configured when DEBUG is False."
        )
    if (
        EMAIL_BACKEND.endswith("smtp.EmailBackend")
        and not EMAIL_HOST
    ):
        raise ImproperlyConfigured(
            "EMAIL_HOST must be set when using the SMTP email backend in "
            "production."
        )
    database_password = DATABASES["default"].get("PASSWORD", "")
    if DB_ENGINE != "sqlite" and (
        len(database_password) < 12
        or database_password in {"postgres", "password", "roadline"}
        or any(
            marker in database_password.lower()
            for marker in placeholder_markers
        )
    ):
        raise ImproperlyConfigured(
            "POSTGRES_PASSWORD must be a strong, unique value when DEBUG is "
            "False."
        )

DATA_UPLOAD_MAX_MEMORY_SIZE = 5 * 1024 * 1024
FILE_UPLOAD_MAX_MEMORY_SIZE = 5 * 1024 * 1024

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "verbose": {
            "format": "[{asctime}] {levelname} {name}: {message}",
            "style": "{",
        }
    },
    "handlers": {
        "console": {"class": "logging.StreamHandler", "formatter": "verbose"},
    },
    "root": {"handlers": ["console"], "level": os.getenv("DJANGO_LOG_LEVEL", "INFO")},
}
