import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout.jsx';
import GoogleButton from '../components/GoogleButton.jsx';
import Spinner from '../components/Spinner.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function Register() {
  const { register, loginWithGoogle, user, loading: sessionLoading } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (sessionLoading) return <Spinner label="Checking your session..." />;
  if (user) return <Navigate to="/" replace />;

  const update = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
    setFormError('');
  };

  const validate = () => {
    const next = {};
    if (!form.email.trim()) next.email = 'Email is required.';
    else if (!EMAIL_RE.test(form.email.trim())) next.email = 'Enter a valid email address.';
    if (!form.password) next.password = 'Password is required.';
    else if (form.password.length < 8) next.password = 'Use at least 8 characters.';
    else if (form.password.length > 72) next.password = 'Use at most 72 characters.';
    if (form.confirmPassword !== form.password) next.confirmPassword = 'Passwords do not match.';
    return next;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');

    const validation = validate();
    setErrors(validation);
    if (Object.keys(validation).length) return;

    setSubmitting(true);
    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      navigate('/', { replace: true });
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
      navigate('/', { replace: true });
    } catch (error) {
      setFormError(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="It takes less than a minute."
      footer={
        <span>
          Already registered? <Link to="/login">Sign in</Link>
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
          <span>Name <em className="muted">(optional)</em></span>
          <input
            type="text"
            name="name"
            value={form.name}
            onChange={update}
            autoComplete="name"
            placeholder="Ada Lovelace"
            maxLength={80}
            disabled={submitting}
          />
          {errors.name ? <small className="field-error">{errors.name}</small> : null}
        </label>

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
            autoComplete="new-password"
            placeholder="At least 8 characters"
            aria-invalid={Boolean(errors.password)}
            disabled={submitting}
            required
          />
          {errors.password ? <small className="field-error">{errors.password}</small> : null}
        </label>

        <label className="field">
          <span>Confirm password</span>
          <input
            type="password"
            name="confirmPassword"
            value={form.confirmPassword}
            onChange={update}
            autoComplete="new-password"
            placeholder="Repeat your password"
            aria-invalid={Boolean(errors.confirmPassword)}
            disabled={submitting}
            required
          />
          {errors.confirmPassword ? (
            <small className="field-error">{errors.confirmPassword}</small>
          ) : null}
        </label>

        <button type="submit" className="btn" disabled={submitting}>
          {submitting ? 'Creating account...' : 'Create account'}
        </button>
      </form>

      <GoogleButton onCredential={handleGoogle} disabled={submitting} />
    </AuthLayout>
  );
}
