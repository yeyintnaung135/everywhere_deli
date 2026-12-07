---
name: Phase 1 Architecture
overview: "Phase 1 assessment of the existing EverywhereDeli Django backend: reuse current models and migrations, keep Django’s User, introduce a layered DRF API, and publish OpenAPI 3 docs with Swagger UI and ReDoc via drf-spectacular."
todos:
  - id: phase-2-auth
    content: "Phase 2: JWT auth, role permissions, shared API foundation, OpenAPI/Swagger/ReDoc, auth tests"
    status: completed
  - id: phase-3-catalog
    content: "Phase 3: Customer and Product APIs with search, filters, pagination"
    status: completed
  - id: phase-4-orders-payments
    content: "Phase 4: Transactional orders, totals, partial payments, overpay rejection"
    status: completed
  - id: phase-5-deliveries
    content: "Phase 5: Delivery assignment, status workflow, manual provider payments"
    status: completed
  - id: phase-6-returns
    content: "Phase 6: Return models, quantity validation, refund records"
    status: completed
  - id: phase-7-docs-tests
    content: "Phase 7: Verify OpenAPI/Swagger/ReDoc completeness and remaining automated tests"
    status: completed
  - id: phase-8-security
    content: "Phase 8: Security hardening and deployment readiness"
    status: completed
isProject: false
---

# EverywhereDeli Phase 1 Backend Architecture Plan

This document is the Phase 1 deliverable. No files will be changed until you approve it and explicitly ask to start Phase 2.

Work stays inside [`back/`](back/). Existing [`0001_initial.py`](back/apps/customers/migrations/0001_initial.py) migrations stay untouched. New schema, if needed, is additive only.

## 1. Current architecture assessment

The backend is a Django 6.1 project with domain apps already created. The database design is usable. The HTTP API, auth, services, and tests are not.

**Stack already present**

- Django project: [`back/config/settings.py`](back/config/settings.py), [`back/config/urls.py`](back/config/urls.py)
- MySQL via PyMySQL, env loaded from repo-root `.env`
- Apps: `common`, `customers`, `products`, `orders`, `payments`, `deliveries`, `returns`
- Django admin registered for customers, products, orders, payments, deliveries
- Demo seed command: [`back/apps/common/management/commands/seed_data.py`](back/apps/common/management/commands/seed_data.py)
- Local MySQL 8.4 via [`docker-compose.yml`](docker-compose.yml)

**What is already well designed**

- `Customer` has name, indexed phone, address, note, `is_active`
- `Product` has unique SKU, Decimal price, `is_active`
- `Order` stores `order_number`, status, subtotal, discount, delivery fee, total
- `Order.customer` and `OrderItem.product` use `PROTECT`, which already blocks accidental hard deletes
- `Payment` supports cash / KPay / AYA Pay, multiple rows per order, Decimal amounts
- `Delivery` is one-to-one with `Order`, with Royal/Biker, tracking, rider fields, provider charge
- `DeliveryPayment` records provider charges separately from customer payments
- All money fields use `DecimalField`

**User model decision**

- There is no custom User model
- Django’s default `auth.User` is already installed
- Recommendation: keep `django.contrib.auth.models.User`
- Map roles without a new user table:
  - Admin: `is_superuser=True`
  - Staff: `is_staff=True` and `is_superuser=False`
- Do not introduce `AUTH_USER_MODEL` now. Auth tables already exist conceptually with Django’s default user, and a custom user would be a high-risk migration with no current benefit

**Current request flow**

```mermaid
flowchart LR
  Client --> AdminSite["/admin/"]
  AdminSite --> Models[Existing models]
  Models --> MySQL[(MySQL)]
```

There is no `/api/v1/` surface yet. [`config/urls.py`](back/config/urls.py) only registers Django admin.

## 2. Problems and missing components

**API layer**

- All app `views.py` files are Django stubs (`render` placeholders)
- No serializers, services, selectors, filters, permissions, or app URLConfs
- No DRF default config, pagination, or exception handler
- No OpenAPI 3 schema, Swagger UI, or ReDoc
- `drf-spectacular` is not installed
- No JWT Bearer security scheme documentation

**Auth and security**

- No Simple JWT
- `SECRET_KEY` is hardcoded
- `DEBUG = True` always
- `ALLOWED_HOSTS = []`
- `corsheaders` is installed but `CorsMiddleware` is missing
- No CORS origin config
- No logging policy for secrets/tokens

**Domain gaps**

- [`back/apps/returns/models.py`](back/apps/returns/models.py) is empty and has no migration
- No order status-transition rules
- No payment overpay / remaining-balance logic
- No computed order payment state (`unpaid` / `partial` / `paid`)
- No delivery status workflow
- Seed data writes totals directly; API services must become the source of truth later
- Customer `phone` is indexed but not unique
- Frontend mock customers include `email`; backend `Customer` has no email. Spec does not require email, so this is a later optional additive field, not a Phase 2 blocker

**Testing and ops**

- All `tests.py` files are empty
- CI and Makefile use `manage.py test`, not pytest
- Requirements are unpinned
- [`back/apps/common`](back/apps/common) has no `apps.py`

## 3. Proposed folder structure

Keep existing apps. Add layers inside them. Put shared API infrastructure in `common`. Do not create duplicate domain apps.

```text
back/
  config/
    settings.py
    urls.py
    exceptions.py
  apps/
    common/
      apps.py
      permissions.py
      pagination.py
      responses.py
      exceptions.py
      authentication.py
      serializers.py
      views.py
      urls.py
      schema.py
      management/commands/seed_data.py
    customers/
      models.py
      serializers.py
      services.py
      selectors.py
      filters.py
      views.py
      urls.py
      tests/
    products/
      models.py
      serializers.py
      services.py
      selectors.py
      filters.py
      views.py
      urls.py
      tests/
    orders/
      models.py
      serializers.py
      services.py
      selectors.py
      filters.py
      views.py
      urls.py
      tests/
    payments/
      models.py
      serializers.py
      services.py
      selectors.py
      filters.py
      views.py
      urls.py
      tests/
    deliveries/
      models.py
      serializers.py
      services.py
      selectors.py
      filters.py
      views.py
      urls.py
      tests/
    returns/
      models.py
      serializers.py
      services.py
      selectors.py
      filters.py
      views.py
      urls.py
      admin.py
      tests/
  requirements.txt
```

**Layer responsibilities**

- Views: auth, permissions, HTTP status, call services/selectors
- Serializers: input validation and output shape only
- Services: writes, Decimal math, status transitions, `transaction.atomic`
- Selectors: list/search/filter/detail queries, annotations such as `total_paid` and `remaining_balance`
- Common: JWT endpoints, role permissions, pagination, response envelope, exception mapping

**Proposed versioned routes**

- `POST /api/v1/auth/login/`
- `POST /api/v1/auth/refresh/`
- `POST /api/v1/auth/logout/`
- `GET /api/v1/auth/me/`
- `/api/v1/customers/`
- `/api/v1/products/`
- `/api/v1/orders/`
- `/api/v1/orders/{id}/payments/`
- `/api/v1/deliveries/`
- `/api/v1/deliveries/{id}/payments/`
- `/api/v1/returns/`
- `GET /api/v1/schema/` OpenAPI 3 schema
- `GET /api/v1/docs/` Swagger UI
- `GET /api/v1/redoc/` ReDoc

**Response envelope**

```json
{
  "success": true,
  "data": {},
  "meta": { "count": 0, "page": 1, "page_size": 20 }
}
```

Errors use the same envelope with `success: false` and field-level `errors`. Internal exceptions return a generic 500 message.

## 3a. API documentation with drf-spectacular

Swagger UI is required. Use `drf-spectacular` only. Work stays inside [`back/`](back/).

**Required endpoints**

- OpenAPI 3 schema: `GET /api/v1/schema/`
- Swagger UI: `GET /api/v1/docs/`
- ReDoc: `GET /api/v1/redoc/`

**JWT Bearer authentication**

- Register Simple JWT as an OpenAPI HTTP bearer scheme
- Scheme name: `BearerAuth`
- Header: `Authorization: Bearer <access_token>`
- Document login/refresh as public
- Document logout, `/me`, and all domain APIs as requiring the bearer token
- Never include real tokens, passwords, or secrets in examples

**What every endpoint must document**

- Path, query, and header parameters, including search, filter, and pagination
- Request bodies with field types, required flags, and examples
- Success responses and status codes
- Error responses: `400` validation, `401` unauthenticated, `403` forbidden, `404` not found, `409` conflict, `500` generic server error
- The shared success/error envelope

**Tags**

- Authentication
- Customers
- Products
- Orders
- Payments
- Deliveries
- Returns

Each view/viewset gets the matching tag. Payment and delivery-payment routes stay under Payments and Deliveries respectively.

**Implementation approach**

- Add `drf_spectacular` in Phase 2 with the first API routes
- Set `DEFAULT_SCHEMA_CLASS` to `drf_spectacular.openapi.AutoSchema`
- Configure `SPECTACULAR_SETTINGS` in [`back/config/settings.py`](back/config/settings.py): title, version `v1`, OpenAPI 3, JWT bearer, tags
- Wire schema/docs/redoc in [`back/config/urls.py`](back/config/urls.py)
- Use `@extend_schema`, `@extend_schema_view`, and serializer field help text on every new endpoint
- Shared error serializers live in `apps.common.schema` so error docs stay consistent
- Each later API phase updates schema annotations in the same change set as the endpoint
- Phase 7 verifies schema generation, Swagger UI, ReDoc, tags, JWT security, and error docs

## 4. Required dependencies

Keep current packages. Add only what the spec requires:

- `djangorestframework-simplejwt` with `token_blacklist`
- `django-filter`
- `drf-spectacular` for OpenAPI 3 schema, Swagger UI, and ReDoc. If the installed spectacular version needs the UI extras, add `drf-spectacular[sidecar]` rather than a separate Swagger package.

Do not add pytest unless you later want it. CI and [`Makefile`](Makefile) already run Django `TestCase` via `manage.py test`.

Pin versions in [`back/requirements.txt`](back/requirements.txt) during Phase 2.

JWT settings to add later:

- Access: 15 minutes
- Refresh: 7 days
- `ROTATE_REFRESH_TOKENS = True`
- `BLACKLIST_AFTER_ROTATION = True`
- Install `rest_framework_simplejwt.token_blacklist`

## 5. Database and model changes

Reuse current models. Do not recreate them. Do not edit existing `0001_initial` files.

**No change required for Phase 2 auth**, except applying Simple JWT blacklist migrations, which are new third-party tables.

**Additive changes for later phases**

- `returns` app initial models:
  - `ReturnRequest`: order, reason, status, timestamps
  - `ReturnItem`: return request, order item, quantity
  - `Refund`: return request, amount, method, status, reference
- Optional `OrderStatusHistory` for audit of status transitions
- Optional later: `Customer.email` if the frontend contract needs it

**Rules that stay in services, not extra columns**

- Order payment state is derived from completed payments vs `total_amount`
- Remaining balance = `total_amount - completed_payments`
- Overpayment is rejected in the payment service
- Customer/product delete is blocked when protected relations exist; prefer `is_active=False`

**Returns status workflow to implement later**

- `requested` -> `approved` -> `received` -> `refunded`
- `requested` -> `rejected`
- Returned quantity cannot exceed remaining unreturned order-item quantity
- Duplicate open returns for the same item/quantity are rejected

**Order status workflow to implement later**

- `pending` -> `confirmed` -> `processing` -> `shipping` -> `completed`
- Cancel allowed from `pending`, `confirmed`, `processing`
- Cancel blocked once `shipping` or `completed`
- Item edits allowed only before `shipping`

## 6. Implementation sequence

Phase 1 is complete once this plan is approved. Implementation starts only when you ask for the next phase.

**Phase 2 — Auth and shared API foundation**

- Add JWT, filter, and spectacular packages
- Configure DRF, JWT, CORS, env-based secrets
- Shared permissions, pagination, exception handler, response envelope
- Auth endpoints using Django `User`
- Wire `/api/v1/schema/`, `/api/v1/docs/`, and `/api/v1/redoc/`
- Document JWT Bearer auth and Authentication-tagged endpoints, including error responses
- Auth tests: login, refresh rotation, logout blacklist, `/me`, role checks
- Docs tests: schema returns OpenAPI 3, Swagger UI and ReDoc load, login is documented as public

**Phase 3 — Customers and products**

- CRUD, search, filters, pagination, active flags
- SKU uniqueness and price validation
- Protected delete converted to a clean 409
- Update Swagger docs for Customers and Products tags, query params, bodies, and errors
- Tests for CRUD and permissions

**Phase 4 — Orders and payments**

- Transactional order create/update with Decimal totals
- Status transitions and cancel rules
- Multiple/partial payments, overpay rejection, payment history
- Derived unpaid/partial/paid state
- Update Swagger docs for Orders and Payments tags, including nested payment routes and error responses
- Tests for calculations, partial pay, overpay

**Phase 5 — Deliveries**

- Assign Royal/Biker, tracking, rider, status workflow
- Provider charge tracking
- Manual delivery payments, including Royal AYA Pay recording
- Update Swagger docs for Deliveries tag, nested delivery-payment routes, and errors
- Tests for delivery payments

**Phase 6 — Returns**

- Create return models and first returns migration
- Quantity validation, duplicate prevention, refund records
- Update Swagger docs for Returns tag, request bodies, status workflow, and errors
- Tests for return workflow

**Phase 7 — Docs and tests**

- Verify OpenAPI 3 schema at `/api/v1/schema/`
- Verify Swagger UI at `/api/v1/docs/` and ReDoc at `/api/v1/redoc/`
- Confirm JWT Bearer auth, all required tags, parameters, bodies, success responses, and error responses
- Fill remaining API tests
- Keep `manage.py test` as the runner

**Phase 8 — Security and deployment readiness**

- Env secrets, CORS, DEBUG/ALLOWED_HOSTS
- Hide internal errors
- Confirm `.env` is not committed
- `manage.py check` and full test suite

## Architectural decisions to confirm

- Keep Django’s default User; Admin/Staff via `is_superuser` / `is_staff`
- Keep all current domain models and migrations
- Put shared auth/API plumbing in `apps.common`, not a new users app
- Use Django TestCase to match existing CI
- Compute payment status instead of adding a stored order payment column
- Record Royal AYA Pay as manual `DeliveryPayment` rows
- Leave frontend email/mock fields out of the backend unless you later ask for `Customer.email`
- Document the API with drf-spectacular only: schema `/api/v1/schema/`, Swagger UI `/api/v1/docs/`, ReDoc `/api/v1/redoc/`
- Keep Swagger/OpenAPI annotations in the same change set as every API endpoint change
- Use tags Authentication, Customers, Products, Orders, Payments, Deliveries, and Returns

After you approve this plan, say when to start Phase 2. Phase 2 will be the first code change set.
