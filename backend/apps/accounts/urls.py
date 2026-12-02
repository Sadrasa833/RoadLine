from django.urls import path

from .views import (
    StaffLoginView,
    StaffLogoutView,
    StaffMeView,
    StaffTokenRefreshView,
)

urlpatterns = [
    path("login/", StaffLoginView.as_view(), name="staff-login"),
    path("refresh/", StaffTokenRefreshView.as_view(), name="staff-refresh"),
    path("logout/", StaffLogoutView.as_view(), name="staff-logout"),
    path("me/", StaffMeView.as_view(), name="staff-me"),
]
