from django.urls import path

from .views import CompanySettingsView, ContactCreateView, PublicWebsitePageView

urlpatterns = [
    path("site/", CompanySettingsView.as_view(), name="site-settings"),
    path("contact/", ContactCreateView.as_view(), name="contact-create"),
    path("pages/<slug:slug>/", PublicWebsitePageView.as_view(), name="website-page"),
]
