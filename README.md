# TeamPulse — Team Availability Tracker

TeamPulse is a responsive workforce availability dashboard developed for VirtualWorks Full Stack Development Internship — Task 5.

## Objectives

- Maintain persistent team availability in SQLite.
- Provide a professional, accessible dashboard for viewing and updating team status.
- Demonstrate a Flask REST API, Fetch-based frontend communication and reliable optimistic UI rollback.

## Features

- Eight initialized team profiles and role-based departments.
- Server-confirmed availability toggles with pending and rollback handling.
- Live statistics, donut overview, search, status/role filters and sorting.
- Refresh/retry flows, skeleton loading, toasts and empty states.
- Persistent light/dark theme and responsive desktop/mobile navigation.

## Technology

HTML5, CSS3, JavaScript, Python Flask, SQLite, Fetch API and pytest.

## Architecture

The browser loads the dashboard and calls Flask REST endpoints. Flask uses parameterized SQLite queries and commits updates before JSON responses are returned.

```text
Browser UI -> Fetch API -> Flask routes -> SQLite members table
```

## Database schema

```sql
CREATE TABLE members (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  available INTEGER NOT NULL DEFAULT 0 CHECK (available IN (0, 1))
);
```

The database is created automatically. Seed rows are inserted only when the table is empty; restarting never resets availability or duplicates members.

## API

| Method | Endpoint | Success | Error |
|---|---|---|---|
| GET | `/members` | `200` JSON member array | `500` database error |
| PATCH | `/members/{id}` | `200` updated member JSON | `400` invalid body/value, `404` unknown id, `500` database error |

PATCH example:

```json
{"available": true}
```

## Run locally

```powershell
cd "team-availability-tracker"
py -m pip install -r requirements.txt
py app.py
```

Open `http://localhost:5000`.

## Deployment

GitHub Pages only serves static files and cannot run this Flask/SQLite application. It will show the repository README (or a 404) instead of the dashboard.

Deploy as a Python web service on Render, Railway, or another platform that supports Flask:

1. Create a new web service from this GitHub repository.
2. Use `pip install -r requirements.txt` as the build command.
3. Use `gunicorn app:app` as the start command.
4. Ensure the service is configured to use Python and the repository root.

The included `render.yaml` can create a Render web service. Render's filesystem is ephemeral unless persistent disk is configured, so availability changes may reset across deployments or restarts.

## Tests

Run from the project folder:

```powershell
py -m pytest -q
```

Tests use a temporary separate SQLite database. At the time of final verification, the project test suite should be reported only from an actual run.
Actual verification: `9 passed in 2.02s` with `py -m pytest -q`.

## Screenshots

Place final captures in `screenshots/desktop.png` and `screenshots/mobile.png`.

To capture manually:

1. Start the app and open `http://localhost:5000` in a desktop browser.
2. Capture the 1440px-wide dashboard to `screenshots/desktop.png`.
3. Set viewport to a mobile size (390px wide), open the menu and capture to `screenshots/mobile.png`.

Captured application views:

![TeamPulse desktop dashboard](screenshots/desktop.png)

![TeamPulse mobile dashboard](screenshots/mobile.png)

## Folder structure

```text
team-availability-tracker/
├── app.py
├── templates/index.html
├── static/css/style.css
├── static/js/app.js
├── tests/test_app.py
├── screenshots/
├── requirements.txt
├── README.md
└── .gitignore
```

## Future enhancements

- Role/department administration
- Team schedule and calendar integration
- Authentication and role-based permissions
- Real-time updates with WebSockets
- Exportable availability reports
