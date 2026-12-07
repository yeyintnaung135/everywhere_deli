---
name: Custom User Migration
overview: Replace Django’s default auth.User with a custom User that belongs to a Role, while keeping JWT rotation and preserving existing tables and data. AUTH_USER_MODEL can be changed only with an additive copy-and-retarget migration, not a settings-only switch.
todos:
  - id: inspect-complete
    content: Auth architecture, migrations, and auth_user FK dependencies have been inspected
    status: completed
  - id: accounts-user-model
    content: Add custom User model with Role FK and integer PK, without deleting auth_user
    status: completed
  - id: copy-and-remap
    content: Copy auth_user rows into users, remap roles, retarget admin and JWT FKs
    status: completed
  - id: rbac-jwt-api
    content: Update JWT login, role permissions, user-create hierarchy, seed, Swagger, and tests
    status: completed
isProject: false
---

# Custom User and Role Migration Plan

Work stays inside [`back/`](back/). No database reset, no dropped tables, no deleted rows. Existing [`0001_initial.py`](back/apps/customers/migrations/0001_initial.py) domain migrations stay untouched.

## Current architecture

The backend still uses Django’s default user model. `AUTH_USER_MODEL` is unset, so Django uses `auth.User` and table `auth_user`.

Current auth pieces:

- Login/refresh/logout/me: [`back/apps/common/views.py`](back/apps/common/views.py)
- JWT: Simple JWT, 15-minute access, 7-day refresh, rotation and blacklist in [`back/config/settings.py`](back/config/settings.py)
- App roles already exist in `roles` and `user_roles`: [`back/apps/common/models.py`](back/apps/common/models.py)
- Current role names: `superuser`, `admin`, `staff`
- Permissions still mix role rows with `is_staff` / `is_superuser` fallbacks: [`back/apps/common/permissions.py`](back/apps/common/permissions.py)

Live data in `everywheredeli`:

- Users: `yankee` and `superadmin` = superuser; `admin` = admin; `staff` and `staff2` = staff
- 6 outstanding JWT rows, 2 blacklisted
- Domain tables (`customers`, `products`, `orders`, `payments`, `deliveries`) have **no** foreign keys to `auth_user`

## Migration and FK inspection

Applied auth-related migrations include all `auth.*`, `admin.*`, `token_blacklist.*`, `common.0001_initial`, and `common.0002_seed_roles`.

Foreign keys that currently point at `auth_user`:

- `user_roles.user_id` (`int` -> `auth_user.id`)
- `token_blacklist_outstandingtoken.user_id`
- `django_admin_log.user_id`
- `auth_user_groups.user_id`
- `auth_user_user_permissions.user_id`

`auth_user.id` is `INT`, not `BIGINT`. Any custom user table must keep integer IDs so those FKs and existing JWT `user_id` claims stay valid.

## Is changing AUTH_USER_MODEL still safe?

A settings-only switch is **not** safe. Django already created `auth_user`, and admin plus Simple JWT blacklist tables already reference it.

It **is** safe if the change is additive:

- Create a new `users` table
- Copy existing users with the same IDs and password hashes
- Retarget FKs to `users`
- Leave `auth_user`, `auth_group`, and current rows in place

Do not run `migrate` with a new `AUTH_USER_MODEL` until the copy/retarget migrations exist. Do not delete `auth_user`.

## Target model

Keep Django auth installed for permissions/admin internals, but stop using `auth.User` as the login principal.

- New app: `apps.accounts`
- Custom user: `accounts.User`, `db_table = users`
- Inherit `AbstractBaseUser` plus the fields needed for login/admin compatibility
- `User.role` is a `PROTECT` FK to `Role`
- Keep `roles`; add the new role names without deleting old rows
- `user_roles` stays in the database as historical data; runtime role comes from `users.role_id`

Roles:

- `admin`
- `manager`
- `staff`
- `delivery_staff`

Confirmed mapping of current users:

- `superuser` -> `admin` (`yankee`, `superadmin`)
- current `admin` -> `manager` (`admin`)
- current `staff` -> `staff` (`staff`, `staff2`)
- add a demo `delivery_staff` user in seed, without removing existing users

Confirmed create rules:

- Admin: can create Manager, Staff, Delivery Staff
- Manager: can create Staff, Delivery Staff
- Staff: cannot create users
- Delivery Staff: cannot create users
- No role can create another Admin through the API. Existing Admin accounts are migrated from current superusers.

```mermaid
flowchart LR
  Login[POST /api/v1/auth/login] --> UsersTable[users]
  UsersTable --> RoleFK[roles]
  Login --> JWT[access plus refresh]
  JWT --> Blacklist[token_blacklist_outstandingtoken]
  Blacklist --> UsersTable
```

## Safe migration strategy

1. Add `apps.accounts` with `Role` usage from `apps.common` or move Role ownership carefully. Prefer keeping `Role` in `common` and pointing `accounts.User.role` at `common.Role` to avoid rewriting `common.0001_initial`.
2. Create custom user migration that:
   - uses integer PK, not `BigAutoField`
   - creates `users`
   - copies `auth_user` rows with identical `id`, `password`, names, email, active flags
3. Additive role migration:
   - insert `manager` and `delivery_staff` if missing
   - remap copied users onto the new role IDs
   - leave old `superuser` role row in `roles`
4. Retarget FKs, without dropping source tables:
   - `token_blacklist_outstandingtoken.user_id` -> `users.id`
   - `django_admin_log.user_id` -> `users.id`
   - keep `user_roles.user_id` pointing at `auth_user` so historical rows remain valid
5. Set `AUTH_USER_MODEL = "accounts.User"` only together with those migrations.
6. Update runtime code to `get_user_model()`:
   - permissions, login allow-list, `/me`, user create/list, seed, tests
7. Keep JWT endpoints and rotation/blacklist behavior unchanged.
8. Update Swagger annotations in the same change set.
9. Verify with `manage.py check`, migrate, seed, and `manage.py test`.

## Risks

- Switching `AUTH_USER_MODEL` before copy/retarget migrations will break admin, JWT blacklist, and login.
- Using `BigAutoField` on `users.id` will break existing `INT` FK columns.
- Changing user IDs will invalidate outstanding refresh tokens.
- Editing old `auth` or domain `0001` migrations is unsafe and unnecessary.
- Dropping `auth_user` would violate the no-delete constraint and break leftover FKs.
- Test DB creation is fine after the new migrations exist; local/dev DB must be migrated in place.

## Implementation files

- [`back/config/settings.py`](back/config/settings.py): add `apps.accounts`, set `AUTH_USER_MODEL`
- New [`back/apps/accounts/`](back/apps/accounts/) models, admin, migrations
- [`back/apps/common/models.py`](back/apps/common/models.py): extend Role choices; do not delete old role names
- [`back/apps/common/permissions.py`](back/apps/common/permissions.py), [`services.py`](back/apps/common/services.py), [`views.py`](back/apps/common/views.py), [`serializers.py`](back/apps/common/serializers.py), [`selectors.py`](back/apps/common/selectors.py)
- [`back/apps/common/management/commands/seed_data.py`](back/apps/common/management/commands/seed_data.py)
- [`back/apps/common/tests/test_auth.py`](back/apps/common/tests/test_auth.py)

## Out of scope unless later requested

- Dropping `auth_user` or `auth_group`
- Resetting MySQL
- Frontend login screens
- Changing JWT lifetimes or refresh rotation
