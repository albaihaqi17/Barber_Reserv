import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { API_BASE_URL } from "../config/api";

const AuthContext = createContext(null);

function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const stored = localStorage.getItem("authUser");
    if (!stored) return null;
    try {
      return JSON.parse(stored);
    } catch {
      localStorage.removeItem("authUser");
      return null;
    }
  });

  useEffect(() => {
    if (user) {
      localStorage.setItem("authUser", JSON.stringify(user));
    } else {
      localStorage.removeItem("authUser");
    }
  }, [user]);

  const mapProfileToUser = useCallback((profile, token) => {
    if (!profile && !token) return null;
    const fullName = profile?.full_name || profile?.name || "";
    const phoneNumber = profile?.phone_number || profile?.phone || "";
    const avatarUrl = profile?.avatar_url || profile?.picture || "";
    const hasPassword =
      profile?.has_password !== undefined ? profile.has_password : profile?.password_hash ? true : false;
    return {
      token: token || profile?.token || "",
      user_id: profile?.user_id,
      email: profile?.email || "",
      name: fullName,
      phone: phoneNumber,
      is_member: !!profile?.is_member,
      membership_start: profile?.membership_start || null,
      membership_end: profile?.membership_end || null,
      auth_provider: profile?.auth_provider || "local",
      avatar_url: avatarUrl,
      has_password: hasPassword,
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    async function refreshProfile() {
      if (!user?.token) return;
      const hasAllAuthFlags = user.has_password !== undefined && user.auth_provider !== undefined;
      const hasAvatar = Boolean(user.avatar_url);
      if (hasAllAuthFlags && hasAvatar) return;
      try {
        const res = await fetch(`${API_BASE_URL}/api/auth/me`, {
          headers: { Authorization: `Bearer ${user.token}` },
          signal: controller.signal,
        });
        if (res.ok) {
          const data = await res.json();
          setUser(mapProfileToUser(data, user.token));
        }
      } catch {
        // ignore refresh errors
      }
    }
    refreshProfile();
    return () => controller.abort();
  }, [mapProfileToUser, user?.auth_provider, user?.has_password, user?.avatar_url, user?.token]);

  const register = async ({ full_name, email, password, phone_number }) => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name, email, password, phone_number }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Registration failed");
      }
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.message || "Registration failed" };
    }
  };

  const login = async ({ email, password }) => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.token) {
        throw new Error(data.error || "Invalid credentials");
      }

      let profile = null;
      try {
        const profileRes = await fetch(`${API_BASE_URL}/api/auth/me`, {
          headers: { Authorization: `Bearer ${data.token}` },
        });
        if (profileRes.ok) {
          profile = await profileRes.json();
        }
      } catch {
        profile = null;
      }

      const fallbackProfile = profile || { email, full_name: "", has_password: true };
      const authUser = mapProfileToUser(fallbackProfile, data.token);
      setUser(authUser);
      return { success: true, user: authUser };
    } catch (err) {
      return { success: false, message: err.message || "Login failed" };
    }
  };

  const loginWithGoogle = async (credential) => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.token || !data.user) {
        throw new Error(data.error || data.message || "Google sign-in failed");
      }
      const authUser = mapProfileToUser(data.user, data.token);
      setUser(authUser);
      return { success: true, user: authUser };
    } catch (err) {
      return { success: false, message: err.message || "Google sign-in failed" };
    }
  };

  const logout = () => setUser(null);

  const updateProfile = async ({ name, email, phone }) => {
    if (!user?.token) return { success: false, message: "Not authenticated" };
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/me`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({
          full_name: name,
          email,
          phone_number: phone,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to update profile");
      }
      const authUser = mapProfileToUser(data, user.token);
      setUser(authUser);
      return { success: true, user: authUser };
    } catch (err) {
      return { success: false, message: err.message || "Failed to update profile" };
    }
  };

  const setPassword = async (newPassword) => {
    if (!user?.token) return { success: false, message: "Not authenticated" };
    try {
      const res = await fetch(`${API_BASE_URL}/api/users/set-password`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({ password: newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to set password");
      }
      const authUser = mapProfileToUser(data.user, user.token);
      setUser(authUser);
      return { success: true, user: authUser };
    } catch (err) {
      return { success: false, message: err.message || "Failed to set password" };
    }
  };

  const changePassword = async ({ oldPassword, newPassword }) => {
    if (!user?.token) return { success: false, message: "Not authenticated" };
    try {
      const res = await fetch(`${API_BASE_URL}/api/users/change-password`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({ old_password: oldPassword, new_password: newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to change password");
      }
      const authUser = mapProfileToUser(data.user, user.token);
      setUser(authUser);
      return { success: true, user: authUser };
    } catch (err) {
      return { success: false, message: err.message || "Failed to update profile" };
    }
  };

  const value = useMemo(
    () => ({
      user,
      login,
      loginWithGoogle,
      register,
      logout,
      updateProfile,
      setPassword,
      changePassword,
    }),
    [changePassword, login, loginWithGoogle, register, logout, setPassword, updateProfile, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}

export { AuthProvider, useAuth };
