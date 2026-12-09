export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <main className="page">
      <section className="card">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <span>Auth App</span>
        </div>
        <h1>{title}</h1>
        {subtitle ? <p className="subtitle">{subtitle}</p> : null}
        {children}
        {footer ? <div className="card-footer">{footer}</div> : null}
      </section>
    </main>
  );
}
