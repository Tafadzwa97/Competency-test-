import { useEffect, useState } from 'react';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ProtectedPage from './pages/ProtectedPage';

const BASE_URL = 'http://localhost:8000';

type Page = 'login' | 'register' | 'protected';

export default function App() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('todo_token'));
  const [page, setPage] = useState<Page>(token ? 'protected' : 'login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) {
      return;
    }

    setLoading(true);
    setError('');

    fetch(`${BASE_URL}/protected`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((response) => {
        if (response.status === 401) {
          logout();
          throw new Error('Session expired. Please log in again.');
        }
        if (!response.ok) {
          throw new Error('Unable to verify session');
        }
        return response.json();
      })
      .then(() => {
        setPage('protected');
      })
      .catch((verifyError) => {
        if (verifyError instanceof Error) {
          setError(verifyError.message);
        }
      })
      .finally(() => setLoading(false));
  }, [token]);

  const saveToken = (newToken: string) => {
    localStorage.setItem('todo_token', newToken);
    setToken(newToken);
    setPage('protected');
  };

  const logout = () => {
    localStorage.removeItem('todo_token');
    setToken(null);
    setPage('login');
  };

  const handleAuth = async (path: '/login' | '/register', username: string, password: string) => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`${BASE_URL}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      if (!response.ok) {
        const body = await response.json();
        throw new Error(body.detail || 'Authentication failed');
      }

      const data = await response.json();
      saveToken(data.token);
    } catch (authError) {
      if (authError instanceof Error) {
        setError(authError.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const commonProps = {
    loading,
    error,
    onSubmit: async (username: string, password: string) => handleAuth('/login', username, password),
    onSwitchPage: () => setPage('register'),
  };

  return (
    <div className="page-shell">
      <header>
        <div className="brand">
          <h1>To-Do App</h1>
        </div>
      </header>

      <main>
        {page === 'login' && (
          <LoginPage
            {...commonProps}
            onSubmit={async (username, password) => handleAuth('/login', username, password)}
            onSwitchPage={() => setPage('register')}
          />
        )}
        {page === 'register' && (
          <RegisterPage
            {...commonProps}
            onSubmit={async (username, password) => handleAuth('/register', username, password)}
            onSwitchPage={() => setPage('login')}
          />
        )}
        {page === 'protected' && token && <ProtectedPage token={token} onLogout={logout} baseUrl={BASE_URL} />}
      </main>

      <footer>
        <p>Copyright © 2026 To-Do App. All rights reserved.</p>
      </footer>
    </div>
  );
}
