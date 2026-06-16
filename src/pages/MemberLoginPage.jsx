import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AuthLayout from "../components/AuthLayout";
import AuthInfoPanel from "../components/AuthInfoPanel";
import GoogleSignInButton from "../components/GoogleSignInButton";
import { useAuth } from "../context/AuthContext";

const BRAND_NAME = "Six's Seven Barbershop";

function MemberLoginPage() {
  const { login, loginWithGoogle, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState(user?.email ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (location.state?.registeredEmail) {
      setEmail(location.state.registeredEmail);
    }
  }, [location.state]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const result = await login({ email, password });
    setLoading(false);
    if (result.success) {
      setError("");
      const redirect = location.state?.redirectTo || "/member/dashboard";
      navigate(redirect, { replace: true });
    } else {
      setError(result.message || "Unable to sign in. Check your credentials.");
    }
  };

  const handleGoogleCredential = async (credential) => {
    const result = await loginWithGoogle(credential);
    if (result.success) {
      setError("");
      const redirect = location.state?.redirectTo || "/member/dashboard";
      navigate(redirect, { replace: true });
    } else {
      setError(result.message || "Unable to sign in with Google.");
    }
  };

  return (
    <AuthLayout info={<AuthInfoPanel brandName={BRAND_NAME} />}>
      <div className="auth-card-head">
        <p className="auth-brand">{BRAND_NAME}</p>
        <h1>Login</h1>
        <p>Access reservations, perks, and tailored style notes from any device.</p>
      </div>
      <div className="space-y-3">
        <GoogleSignInButton onCredential={handleGoogleCredential} />
        <div className="flex items-center gap-3 text-xs uppercase tracking-[0.3em] text-white/50">
          <span className="h-px flex-1 bg-white/10" />
          <span>or</span>
          <span className="h-px flex-1 bg-white/10" />
        </div>
      </div>
      <form className="auth-form" onSubmit={handleSubmit}>
        <label className="form-field">
          <span>Email</span>
          <input
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@email.com"
            type="email"
            value={email}
          />
        </label>
        <label className="form-field">
          <span>Password</span>
          <input
            onChange={(e) => setPassword(e.target.value)}
            placeholder="********"
            type="password"
            value={password}
          />
        </label>
        <div className="auth-forgot">
          <button className="auth-link-button" type="button">
            Forgot password?
          </button>
        </div>
        {error && <p className="text-sm text-red-300">{error}</p>}
        <button className="auth-submit" disabled={loading} type="submit">
          {loading ? "Signing in..." : "Sign In"}
        </button>
      </form>
      <div className="auth-footer">
        <p>
          New to our studio?{" "}
          <Link className="auth-link" to="/member/register">
            Create an account
          </Link>
        </p>
        <Link className="auth-link" to="/">
          Back to Home
        </Link>
      </div>
    </AuthLayout>
  )
}

export default MemberLoginPage;
