import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handle = async (e) => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      await login(form);
      nav('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <h1 style={styles.title}>Chat App</h1>
        <h2 style={styles.sub}>Sign in</h2>
        {error && <p style={styles.error}>{error}</p>}
        <form onSubmit={handle} style={styles.form}>
          <input style={styles.input} type="email" placeholder="Email"
            value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} required />
          <input style={styles.input} type="password" placeholder="Password"
            value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} required />
          <button style={styles.btn} disabled={loading}>{loading ? 'Signing in…' : 'Sign in'}</button>
        </form>
        <p style={styles.link}>No account? <Link to="/register" style={{ color: '#6366f1' }}>Register</Link></p>
      </div>
    </div>
  );
}

const styles = {
  page: { minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0f172a' },
  card: { background: '#1e293b', borderRadius: 12, padding: '2.5rem', width: 360, boxShadow: '0 8px 32px rgba(0,0,0,0.4)' },
  title: { color: '#6366f1', margin: '0 0 0.25rem', fontSize: '1.8rem', textAlign: 'center' },
  sub: { color: '#e2e8f0', margin: '0 0 1.5rem', textAlign: 'center', fontWeight: 400 },
  form: { display: 'flex', flexDirection: 'column', gap: 12 },
  input: { background: '#0f172a', border: '1px solid #334155', borderRadius: 8, padding: '0.7rem 1rem', color: '#e2e8f0', fontSize: '0.95rem', outline: 'none' },
  btn: { background: '#6366f1', color: '#fff', border: 'none', borderRadius: 8, padding: '0.75rem', fontSize: '1rem', cursor: 'pointer', marginTop: 4 },
  error: { background: '#7f1d1d', color: '#fca5a5', borderRadius: 6, padding: '0.5rem 0.75rem', marginBottom: 8, fontSize: '0.9rem' },
  link: { color: '#94a3b8', textAlign: 'center', marginTop: 16, fontSize: '0.9rem' },
};
