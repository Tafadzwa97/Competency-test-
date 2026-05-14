# Full-Stack To-Do Application

This project contains a Python backend with FastAPI and a React + TypeScript frontend.

## Backend

Install dependencies:

```bash
cd backend
pip install -r requirements.txt
```

Run the backend:

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

## Frontend

Install dependencies:

```bash
cd frontend
npm install
```

Run the frontend:

```bash
npm run dev
```

## Notes

- The backend logs requests and errors to backend/app.log.
- Authentication uses a mock token returned from /login and /register.
- Protected endpoints require Authorization: Bearer <token>.

## Notes

- The backend logs requests and errors to `backend/app.log`.
- Authentication uses a mock token returned from `/login` and `/register`.
- Protected endpoints require `Authorization: Bearer <token>`.
