# CloudComputing-Final Project

## Task manager

Open `client/index.html` in a browser to use the task manager. Tasks are saved
in your browser using local storage.

## REST API

The FastAPI backend is in `server/`. Accounts, sessions, and tasks are held in
memory and are cleared whenever the API restarts; no database is used.

Install dependencies and run the API from the repository root:

```powershell
python -m pip install -r server/requirements.txt
python -m uvicorn server:app --app-dir server --reload
```

The API is available at `http://127.0.0.1:8000`. Interactive endpoint
documentation is available at `http://127.0.0.1:8000/docs`.

- `POST /api/accounts` — create an account
- `POST /api/login` — log in and receive a bearer token
- `GET /api/tasks` — list tasks for the authenticated account
- `GET /api/tasks/{id}` — view one of the authenticated account's tasks
- `POST /api/tasks` — create a task for the authenticated account
- `GET /api/health` — check API availability

Send task requests with `Authorization: Bearer <access_token>`.

Install test dependencies and run the API tests with:

```powershell
python -m pip install -r server/requirements-dev.txt
python -m unittest discover -s server -v
```
