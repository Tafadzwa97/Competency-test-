import { FormEvent, useState } from 'react';

type AuthFormProps = {
  loading: boolean;
  error: string;
  onSubmit: (username: string, password: string) => Promise<void>;
  onSwitchPage: () => void;
};

export default function RegisterPage({ loading, error, onSubmit, onSwitchPage }: AuthFormProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await onSubmit(username.trim(), password);
  };

  return (
    <div className="card">
      <h2>Register</h2>
      <form onSubmit={handleSubmit}>
        <label>
          Username
          <input
            type="text"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            required
            minLength={3}
          />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            minLength={6}
          />
        </label>
        <button type="submit" disabled={loading}>
          {loading ? 'Registering...' : 'Create Account'}
        </button>
      </form>
      {error && <p className="error">{error}</p>}
      <p>
        Already have an account?{' '}
        <button className="link-button" type="button" onClick={onSwitchPage}>
          Login
        </button>
      </p>
    </div>
  );
}
