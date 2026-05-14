import os
import secrets
import sqlite3
from datetime import datetime
from typing import Optional

from fastapi import Depends, FastAPI, Header, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from passlib.context import CryptContext
from pydantic import BaseModel

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "app.db")

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class RegisterRequest(BaseModel):
    username: str
    password: str


class LoginRequest(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    token: str


class TodoCreateRequest(BaseModel):
    text: str


class TodoItem(BaseModel):
    id: int
    text: str
    completed: bool
    created_at: str


def get_db() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute(
        """
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL
        )
        """
    )
    cursor.execute(
        """
        CREATE TABLE IF NOT EXISTS tokens (
            token TEXT PRIMARY KEY,
            username TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
        """
    )
    cursor.execute(
        """
        CREATE TABLE IF NOT EXISTS todos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL,
            text TEXT NOT NULL,
            completed INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL
        )
        """
    )
    conn.commit()
    conn.close()


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(password: str, hashed: str) -> bool:
    return pwd_context.verify(password, hashed)


def create_token(username: str) -> str:
    token = secrets.token_hex(24)
    conn = get_db()
    conn.execute(
        "INSERT INTO tokens (token, username, created_at) VALUES (?, ?, ?)",
        (token, username, datetime.utcnow().isoformat()),
    )
    conn.commit()
    conn.close()
    return token


def get_username_from_token(token: str) -> Optional[str]:
    conn = get_db()
    row = conn.execute("SELECT username FROM tokens WHERE token = ?", (token,)).fetchone()
    conn.close()
    return row["username"] if row else None


def require_token(authorization: Optional[str] = Header(None)) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing or invalid token")
    token = authorization.removeprefix("Bearer ").strip()
    username = get_username_from_token(token)
    if not username:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")
    return username


@app.post("/register", response_model=TokenResponse)
def register(request: RegisterRequest):
    conn = get_db()
    cursor = conn.cursor()
    try:
        cursor.execute(
            "INSERT INTO users (username, password_hash) VALUES (?, ?)",
            (request.username, hash_password(request.password)),
        )
        conn.commit()
    except sqlite3.IntegrityError:
        conn.close()
        raise HTTPException(status_code=400, detail="Username already exists")
    conn.close()
    token = create_token(request.username)
    return {"token": token}


@app.post("/login", response_model=TokenResponse)
def login(request: LoginRequest):
    conn = get_db()
    row = conn.execute(
        "SELECT password_hash FROM users WHERE username = ?",
        (request.username,),
    ).fetchone()
    conn.close()
    if not row or not verify_password(request.password, row["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = create_token(request.username)
    return {"token": token}


@app.get("/protected")
def protected(username: str = Depends(require_token)):
    return {"message": "Access granted", "user": username}


@app.get("/todos", response_model=list[TodoItem])
def list_todos(username: str = Depends(require_token)):
    conn = get_db()
    rows = conn.execute(
        "SELECT id, text, completed, created_at FROM todos WHERE username = ? ORDER BY id DESC",
        (username,),
    ).fetchall()
    conn.close()
    return [
        TodoItem(
            id=row["id"],
            text=row["text"],
            completed=bool(row["completed"]),
            created_at=row["created_at"],
        )
        for row in rows
    ]


@app.post("/todos", response_model=TodoItem)
def create_todo(request: TodoCreateRequest, username: str = Depends(require_token)):
    created_at = datetime.utcnow().isoformat()
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO todos (username, text, completed, created_at) VALUES (?, ?, 0, ?)",
        (username, request.text, created_at),
    )
    todo_id = cursor.lastrowid
    conn.commit()
    conn.close()
    return TodoItem(id=todo_id, text=request.text, completed=False, created_at=created_at)


@app.put("/todos/{todo_id}/toggle", response_model=TodoItem)
def toggle_todo(todo_id: int, username: str = Depends(require_token)):
    conn = get_db()
    row = conn.execute(
        "SELECT text, completed, created_at FROM todos WHERE id = ? AND username = ?",
        (todo_id, username),
    ).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Todo not found")
    new_completed = 0 if row["completed"] else 1
    conn.execute(
        "UPDATE todos SET completed = ? WHERE id = ? AND username = ?",
        (new_completed, todo_id, username),
    )
    conn.commit()
    conn.close()
    return TodoItem(
        id=todo_id,
        text=row["text"],
        completed=bool(new_completed),
        created_at=row["created_at"],
    )


@app.delete("/todos/{todo_id}")
def delete_todo(todo_id: int, username: str = Depends(require_token)):
    conn = get_db()
    result = conn.execute(
        "DELETE FROM todos WHERE id = ? AND username = ?",
        (todo_id, username),
    )
    conn.commit()
    conn.close()
    if result.rowcount == 0:
        raise HTTPException(status_code=404, detail="Todo not found")
    return {"detail": "Deleted"}


init_db()
