import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

import { AuthContext } from "./useAuth";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined);
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState("");
  const [revision, setRevision] = useState(0);
  const userId = user?.id;

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    supabase.from("profiles").select("*").eq("id", userId).single()
      .abortSignal(controller.signal).then(({ data, error }) => {
        if (controller.signal.aborted) return;
        setProfile(data);
        setProfileError(error ? "Your profile could not be loaded. Try again." : "");
      });
    return () => controller.abort();
  }, [userId, revision]);

  const activeProfile = userId && profile?.id === userId ? profile : null;
  const loading = user === undefined || Boolean(userId && !activeProfile && !profileError);

  async function signUp(email, password, fullName, phone) {
    const { data, error } = await supabase.auth.signUp({
      email, password, options: { data: { full_name: fullName, phone } },
    });
    if (data.session) await supabase.auth.signOut();
    return { error, alreadyRegistered: data.user?.identities?.length === 0,
      needsVerification: Boolean(data.user && !data.session) };
  }

  function refreshProfile() {
    setProfileError("");
    setRevision((value) => value + 1);
  }

  return (
    <AuthContext.Provider value={{
      user, profile: activeProfile, loading, profileError, refreshProfile, signUp,
      signIn: (email, password) => supabase.auth.signInWithPassword({ email, password }),
      signOut: () => supabase.auth.signOut(),
    }}>
      {children}
    </AuthContext.Provider>
  );
}
