import { useEffect, useState } from 'react';

type TodoItem = {
  id: number;
  text: string;
  completed: bool;
  created_at: string;
};

type ProtectedPageProps = {
  token: string;
  onLogout: () => void;
  baseUrl: string;
};

export default function ProtectedPage({ token, onLogout, baseUrl }: ProtectedPageProps) {
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [newTodo, setNewTodo] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadTodos = async () => {
      setLoading(true);
      setError('');
      try {
        const response = await fetch(`${baseUrl}/todos`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.status === 401) {
          onLogout();
          return;
        }
        if (!response.ok) {
          throw new Error('Failed to load todos');
        }
        const data = (await response.json()) as TodoItem[];
        setTodos(data);
      } catch (fetchError) {
        setError(fetchError instanceof Error ? fetchError.message : 'Unexpected error');
      } finally {
        setLoading(false);
      }
    };

    loadTodos();
  }, [baseUrl, onLogout, token]);

  const handleAddTodo = async () => {
    if (!newTodo.trim()) {
      return;
    }

    setSaving(true);
    setError('');
    try {
      const response = await fetch(`${baseUrl}/todos`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ text: newTodo.trim() }),
      });
      if (response.status === 401) {
        onLogout();
        return;
      }
      if (!response.ok) {
        throw new Error('Unable to add todo');
      }
      const created = (await response.json()) as TodoItem;
      setTodos((current) => [created, ...current]);
      setNewTodo('');
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : 'Unexpected error');
    } finally {
      setSaving(false);
    }
  };

  const updateTodo = async (todoId: number) => {
    setError('');
    try {
      const response = await fetch(`${baseUrl}/todos/${todoId}/toggle`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.status === 401) {
        onLogout();
        return;
      }
      if (!response.ok) {
        throw new Error('Unable to update todo');
      }
      const updated = (await response.json()) as TodoItem;
      setTodos((current) => current.map((item) => (item.id === todoId ? updated : item)));
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : 'Unexpected error');
    }
  };

  const removeTodo = async (todoId: number) => {
    setError('');
    try {
      const response = await fetch(`${baseUrl}/todos/${todoId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.status === 401) {
        onLogout();
        return;
      }
      if (!response.ok) {
        throw new Error('Unable to delete todo');
      }
      setTodos((current) => current.filter((item) => item.id !== todoId));
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : 'Unexpected error');
    }
  };

  return (
    <div className="card protected-card">
      <div className="protected-header">
        <div>
          <h2>Your To-Do List</h2>
          <p>Authenticated access verified with the backend.</p>
        </div>
        <button className="logout-button" type="button" onClick={onLogout}>
          Logout
        </button>
      </div>

      <div className="todo-input-row">
        <input
          type="text"
          placeholder="Add a new task"
          value={newTodo}
          onChange={(event) => setNewTodo(event.target.value)}
        />
        <button type="button" onClick={handleAddTodo} disabled={saving || !newTodo.trim()}>
          {saving ? 'Saving...' : 'Add'}
        </button>
      </div>

      {error && <p className="error">{error}</p>}

      {loading ? (
        <p className="loading">Loading todos...</p>
      ) : todos.length === 0 ? (
        <p className="empty-state">No todos yet. Add one to get started.</p>
      ) : (
        <ul className="todo-list">
          {todos.map((todo) => (
            <li key={todo.id} className={todo.completed ? 'todo completed' : 'todo'}>
              <button type="button" className="todo-toggle" onClick={() => updateTodo(todo.id)}>
                {todo.completed ? '✓' : '◻'}
              </button>
              <span>{todo.text}</span>
              <button type="button" className="delete-button" onClick={() => removeTodo(todo.id)}>
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
