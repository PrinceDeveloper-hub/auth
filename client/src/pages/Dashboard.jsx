import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const handleLogout = async () => {
    setBusy(true);
    await logout();
    navigate('/login', { replace: true });
  };

  const joined = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '—';

  return (
    <main className="page">
      <section className="card card-wide">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <span>Auth App</span>
        </div>

        <h1>You&apos;re signed in</h1>
        <p className="subtitle">This page is only reachable with a valid session token.</p>

        <dl className="details">
          <div>
            <dt>Name</dt>
            <dd>{user?.name || 'Not provided'}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{user?.email}</dd>
          </div>
          <div>
            <dt>Member since</dt>
            <dd>{joined}</dd>
          </div>
        </dl>

        <button type="button" className="btn btn-ghost" onClick={handleLogout} disabled={busy}>
          {busy ? 'Signing out...' : 'Sign out'}
        </button>
      </section>
    </main>
  );
}
