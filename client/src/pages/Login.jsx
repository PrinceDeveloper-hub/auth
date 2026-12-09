import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout.jsx';
import GoogleButton from '../components/GoogleButton.jsx';
import Spinner from '../components/Spinner.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function Login() {
  const { login, loginWithGoogle, user, loading: sessionLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (sessionLoading) return <Spinner label="Checking your session..." />;
  if (user) return <Navigate to={location.state?.from || '/'} replace />;

  const update = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
    setFormError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    setErrors({});

    if (!form.email.trim() || !form.password) {
      setFormError('Enter your email and password.');
      return;
    }

    setSubmitting(true);
    try {
      await login({ email: form.email.trim(), password: form.password });
      navigate(location.state?.from || '/', { replace: true });
    } catch (error) {
      setFormError(error.message);
      setErrors(error.fields || {});
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async (credential) => {
    setFormError('');
    setErrors({});
    setSubmitting(true);
    try {
      await loginWithGoogle(credential);
      navigate(location.state?.from || '/', { replace: true });
    } catch (error) {
      setFormError(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to continue to your dashboard."
      footer={
        <span>
          New here? <Link to="/register">Create an account</Link>
        </span>
      }
    >
      <form onSubmit={handleSubmit} noValidate>
        {formError ? (
          <p className="alert alert-error" role="alert">
            {formError}
          </p>
        ) : null}

        <label className="field">
          <span>Email</span>
          <input
            type="email"
            name="email"
            value={form.email}
            onChange={update}
            autoComplete="email"
            placeholder="you@example.com"
            aria-invalid={Boolean(errors.email)}
            disabled={submitting}
            required
          />
          {errors.email ? <small className="field-error">{errors.email}</small> : null}
        </label>

        <label className="field">
          <span>Password</span>
          <input
            type="password"
            name="password"
            value={form.password}
            onChange={update}
            autoComplete="current-password"
            placeholder="••••••••"
            aria-invalid={Boolean(errors.password)}
            disabled={submitting}
            required
          />
          {errors.password ? <small className="field-error">{errors.password}</small> : null}
        </label>

        <button type="submit" className="btn" disabled={submitting}>
          {submitting ? 'Signing in...' : 'Sign in'}
        </button>
      </form>

      <GoogleButton onCredential={handleGoogle} disabled={submitting} />
    </AuthLayout>
  );
}
