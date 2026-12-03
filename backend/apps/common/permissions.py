from rest_framework.permissions import BasePermission


class IsOperationsStaff(BasePermission):
    message = "Operations access requires an active dispatcher or administrator account."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user.is_staff
            and user.role in {"admin", "dispatcher"}
        )


class IsContentStaff(BasePermission):
    message = "Content access requires an active editor or administrator account."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user.is_staff
            and user.role in {"admin", "editor"}
        )


class IsExecutiveStaff(BasePermission):
    message = "Executive access requires an active executive or administrator account."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user.is_staff
            and user.role in {"admin", "executive"}
        )
