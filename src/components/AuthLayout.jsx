function AuthLayout({ info, children }) {
  const cardClassName = info ? "auth-card has-info" : "auth-card"

  return (
    <div className="auth-wrapper">
      <div className="noise-overlay" aria-hidden="true" />
      <div className="auth-gradient" aria-hidden="true" />
      <div className="auth-shell">
        <div className={cardClassName}>
          {info ? (
            <section className="auth-panel">
              <div className="auth-panel-body">{info}</div>
            </section>
          ) : null}
          <section className="auth-form-panel">
            <div className="auth-card-body">{children}</div>
          </section>
        </div>
      </div>
    </div>
  )
}

export default AuthLayout
