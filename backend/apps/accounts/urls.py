from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .views import StaffLoginView, StaffLogoutView, StaffMeView

urlpatterns = [
    path("login/", StaffLoginView.as_view(), name="staff-login"),
    path("refresh/", TokenRefreshView.as_view(), name="staff-refresh"),
    path("logout/", StaffLogoutView.as_view(), name="staff-logout"),
    path("me/", StaffMeView.as_view(), name="staff-me"),
]
