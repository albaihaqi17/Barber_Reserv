import { useEffect, useRef, useState } from "react";

function loadGoogleScript() {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) {
      resolve();
      return;
    }

    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", (err) => reject(err));
      return;
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = (err) => reject(err);
    document.head.appendChild(script);
  });
}

function GoogleSignInButton({ onCredential }) {
  const buttonRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const missingClient = !clientId;

  useEffect(() => {
    loadGoogleScript()
      .then(() => setReady(true))
      .catch(() => setError("Unable to load Google Sign-In"));
  }, []);

  useEffect(() => {
    if (!ready || !buttonRef.current || !window.google?.accounts?.id || !clientId || error) return;
    buttonRef.current.innerHTML = "";
    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: (response) => {
        if (response?.credential) {
          onCredential?.(response.credential);
        }
      },
      ux_mode: "popup",
      context: "signin",
    });
    window.google.accounts.id.renderButton(buttonRef.current, {
      type: "standard",
      theme: "outline",
      text: "continue_with",
      shape: "pill",
      size: "large",
      width: "100%",
    });
  }, [clientId, error, onCredential, ready]);

  if (error || missingClient) {
    return (
      <div className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white/70">
        {missingClient
          ? "Google Sign-In unavailable: set VITE_GOOGLE_CLIENT_ID"
          : "Google Sign-In unavailable at the moment"}
      </div>
    );
  }

  return (
    <div className="w-full" aria-live="polite">
      <div ref={buttonRef} className="flex w-full justify-center" />
      {!ready && <p className="mt-2 text-center text-xs text-white/60">Loading Google Sign-In…</p>}
    </div>
  );
}

export default GoogleSignInButton;
