import os

from celery import Celery

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

app = Celery("sam_services_group")
app.config_from_object("django.conf:settings", namespace="CELERY")
app.autodiscover_tasks()
