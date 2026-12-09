export default function Spinner({ label = 'Loading...' }) {
  return (
    <div className="centered" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span className="muted">{label}</span>
    </div>
  );
}
