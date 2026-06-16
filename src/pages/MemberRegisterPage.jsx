import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthLayout from "../components/AuthLayout";
import AuthInfoPanel from "../components/AuthInfoPanel";
import GoogleSignInButton from "../components/GoogleSignInButton";
import { useAuth } from "../context/AuthContext";

const BRAND_NAME = "Six's Seven Barbershop";
const PHONE_OPTIONS = [
  { value: "+62", label: "+62 (ID)" },
  { value: "+60", label: "+60 (MY)" },
  { value: "+65", label: "+65 (SG)" },
  { value: "+1", label: "+1 (US)" },
  { value: "+44", label: "+44 (UK)" },
];

function MemberRegisterPage() {
  const { register, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [phoneCountry, setPhoneCountry] = useState("+62");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!fullName || !email || !password) {
      setError("Full name, email, dan password wajib diisi.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Konfirmasi password tidak sama.");
      return;
    }
    setLoading(true);
    const result = await register({
      full_name: fullName,
      email,
      password,
      phone_number: `${phoneCountry} ${phoneNumber}`.trim(),
    });
    setLoading(false);
    if (result.success) {
      setError("");
      navigate("/member", { replace: true, state: { registeredEmail: email } });
    } else {
      setError(result.message || "Registration failed");
    }
  };

  const handleGoogleCredential = async (credential) => {
    const result = await loginWithGoogle(credential);
    if (result.success) {
      setError("");
      navigate("/member/dashboard", { replace: true });
    } else {
      setError(result.message || "Google sign-in failed");
    }
  };

  return (
    <AuthLayout info={<AuthInfoPanel brandName={BRAND_NAME} />}>
      <div className="auth-card-head">
        <p className="auth-brand">{BRAND_NAME}</p>
        <h1>Create Account</h1>
        <p>Sync bookings, keep a record of every cut, and unlock exclusive events.</p>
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
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="form-field">
            <span>Full Name</span>
            <input
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Haqi Saputra"
              type="text"
              value={fullName}
            />
          </label>
          <label className="form-field">
            <span>Phone</span>
            <div className="flex gap-2">
              <select
                className="w-28 rounded-xl border border-white/15 bg-slate-900 text-sm text-white outline-none transition focus:border-amber-300 focus:ring-2 focus:ring-amber-300/30"
                value={phoneCountry}
                onChange={(e) => setPhoneCountry(e.target.value)}
                style={{ colorScheme: "dark" }}
              >
                {PHONE_OPTIONS.map((opt) => (
                  <option
                    key={opt.value}
                    value={opt.value}
                    style={{ backgroundColor: "#0f172a", color: "#e5e7eb" }}
                  >
                    {opt.label}
                  </option>
                ))}
              </select>
              <input
                className="flex-1 min-w-0"
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="812 3456 7890"
                type="tel"
                value={phoneNumber}
              />
            </div>
          </label>
        </div>
        <label className="form-field">
          <span>Email</span>
          <input
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@email.com"
            type="email"
            value={email}
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="form-field">
            <span>Password</span>
            <input
              onChange={(e) => setPassword(e.target.value)}
              placeholder="********"
              type="password"
              value={password}
            />
          </label>
          <label className="form-field">
            <span>Confirm Password</span>
            <input
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="********"
              type="password"
              value={confirmPassword}
            />
          </label>
        </div>
        {error && <p className="text-sm text-red-300">{error}</p>}
        <button className="auth-submit" disabled={loading} type="submit">
          {loading ? "Processing..." : "Register Now"}
        </button>
      </form>
      <div className="auth-footer">
        <p>
          Already have an account?{" "}
          <Link className="auth-link" to="/member">
            Sign in here
          </Link>
        </p>
        <Link className="auth-link" to="/">
          Back to Home
        </Link>
      </div>
    </AuthLayout>
  );
}

export default MemberRegisterPage;
