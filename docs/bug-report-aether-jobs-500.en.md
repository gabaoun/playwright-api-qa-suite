# BUG: GET /jobs/{id} returned 500 for a malformed ID

> **Historical record.** Project Aether later removed the ingestion queue and the `/jobs` routes. The steps below cannot be reproduced against the current version, and the regression test and Postman request referenced here were removed along with them.

- **Project:** Project Aether (public API)
- **Status:** fixed (commit `355d9ee` in Project Aether, regression test in `tests/test_api.py`)
- **Severity:** medium. It does not leak data, but a client error shows up as a server failure and pollutes alerts and metrics.

## Steps to reproduce

1. `GET {baseUrl}/jobs/not-a-uuid`

## Expected result

A `4xx` response (FastAPI `422`) with the `detail` field pointing to the invalid parameter.

## Actual result (before the fix)

`500 Internal Server Error`. The route passed the raw string straight to the query, which expected a UUID.

## Root cause

The route parameter was typed as `str`. Validation only happened inside the database query, where the conversion error became an unhandled exception.

## Fix

Type the route parameter as `uuid.UUID` so FastAPI rejects invalid input before running the query, and add a regression test covering malformed IDs.

## Verification

The Postman request `GET /jobs/{id} with malformed id is rejected` asserts `4xx` and never `5xx`.
