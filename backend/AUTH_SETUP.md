# ImmuniTrack ASHA-only authentication setup

This patch changes the app to provision ASHA accounts administratively. There is no public registration route.

## 1. Install backend dependencies

From the `backend` directory:

```powershell
python -m pip install -r requirements.txt
```

Ensure the existing `backend/.env` contains `MONGODB_URL` (or `MONGO_URI`), `JWT_SECRET_KEY`, and an appropriate `CORS_ORIGINS` value. Do not share `.env` files.

Example local CORS setting:

```dotenv
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

Keep the actual JWT secret random and private.

## 2. Create the first administrator

From the `backend` directory:

```powershell
python -m scripts.create_admin
```

The script prompts for the administrator name, phone, ID, and password. Password input is hidden. It creates the first admin in the `asha_workers` collection. It refuses to create another admin if one already exists.

## 3. Start the backend

```powershell
python -m uvicorn app.main:app --reload
```

The API docs can be used by the administrator to provision ASHA accounts after signing in as admin.

## 4. Create individual ASHA accounts

Authenticate as admin using `POST /api/auth/login` with:

```json
{
  "phone": "10-digit-phone",
  "password": "admin-password"
}
```

Use the returned bearer token for admin endpoints.

Create one worker with `POST /api/auth/admin/asha`:

```json
{
  "name": "Worker Name",
  "phone": "10-digit-phone",
  "asha_id": "ASHA-001",
  "state": "Madhya Pradesh",
  "district": "Bhopal",
  "assigned_area": "Ward 4"
}
```

The response includes a randomly generated initial password once. Share it with the worker through a secure channel; do not store plaintext passwords in spreadsheets.

## 5. Bulk create accounts

Use `POST /api/auth/admin/asha/bulk-csv` as multipart form data with the field name `file`.

CSV header:

```csv
name,phone,asha_id,state,district,assigned_area
```

`asha_id` is optional; if blank, the server generates one. The response contains one-time initial passwords for newly created accounts and line-level errors for rejected rows.

A blank template is included as `scripts/asha_workers_template.csv`.

## 6. Data isolation

Every ASHA-owned child, task, prediction, vaccine inventory, and import record created through the authenticated API is tagged with the authenticated worker's `asha_id`. The server ignores client-supplied ownership fields. Reads and updates are filtered by that ID, including child detail and vaccination routes.

Existing records that do not have an `asha_id` are intentionally not visible to any ASHA account. This patch does not assign, delete, or rewrite those legacy records. A separate, reviewed migration is required if any existing records should be assigned to a worker.

## 7. Admin account operations

- `GET /api/auth/admin/asha` — list accounts (password hashes excluded)
- `PATCH /api/auth/admin/asha/{asha_id}/status?is_active=false` — deactivate/reactivate a worker
- `POST /api/auth/admin/asha/{asha_id}/reset-password` — generate a new one-time initial password

All admin routes require a valid administrator token.

## 8. Frontend

From `frontend`:

```powershell
npm run build
```

Then start the frontend as usual:

```powershell
npm run dev
```

The login page accepts phone number and password only. Demo login and public registration have been removed. All `/app` routes require a valid login session.

## 9. Important rollout checks

1. Keep the existing database backup untouched.
2. Create the administrator.
3. Create two test ASHA accounts with different assigned areas.
4. Log in as worker A and create a test child.
5. Log in as worker B and confirm that worker A's child does not appear and direct access by child ID returns 404.
6. Confirm worker B cannot update worker A's task or record a vaccination for worker A's child.
7. Do not migrate or delete legacy records until a separate ownership plan is approved.
