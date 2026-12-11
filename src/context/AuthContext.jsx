import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { compressAvatarImage } from '../lib/imageUtils';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const isSuperAdmin = profile?.role === 'super_admin';
  const isStaff = profile?.role === 'super_admin' || profile?.role === 'admin';

  const fetchOrCreateProfile = useCallback(async (authUser) => {
    if (!supabase || !authUser) {
      setProfile(null);
      return null;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', authUser.id)
      .maybeSingle();

    if (data) {
      setProfile(data);
      return data;
    }

    if (!error || error.code === 'PGRST116') {
      const fallbackUsername = `reader_${authUser.id.replace(/-/g, '').slice(0, 6)}`;
      const { data: created } = await supabase
        .from('profiles')
        .upsert({ id: authUser.id, username: fallbackUsername })
        .select()
        .single();
      if (created) {
        setProfile(created);
        return created;
      }
    }
    return null;
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoadingAuth(false);
      return;
    }

    let mounted = true;

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!mounted) return;
      const currentUser = session?.user ?? null;
      setUser(currentUser);
      if (currentUser) {
        await fetchOrCreateProfile(currentUser);
      }
      setLoadingAuth(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const currentUser = session?.user ?? null;
      setUser(currentUser);
      if (currentUser) {
        await fetchOrCreateProfile(currentUser);
      } else {
        setProfile(null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [fetchOrCreateProfile]);

  const signIn = async (email, password) => {
    if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw error;
    setAuthModalOpen(false);
    return data;
  };

  const signUp = async (email, password, customUsername) => {
    if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
    const cleanUser = customUsername
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '');

    if (cleanUser.length < 3 || cleanUser.length > 20) {
      throw new Error('Username harus 3–20 karakter (huruf kecil, angka, underscore).');
    }

    const { data: existing } = await supabase
      .from('profiles')
      .select('id')
      .eq('username', cleanUser)
      .maybeSingle();

    if (existing) {
      throw new Error(`Username "@${cleanUser}" sudah dipakai orang lain.`);
    }

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
    });
    if (error) throw error;

    if (data?.user) {
      await supabase
        .from('profiles')
        .upsert({ id: data.user.id, username: cleanUser });
      await fetchOrCreateProfile(data.user);
    }

    setAuthModalOpen(false);
    return data;
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
  };

  const updateUsername = async (newUsername) => {
    if (!supabase || !user) throw new Error('Harus login terlebih dahulu.');
    const clean = newUsername.trim().toLowerCase();

    if (!/^[a-z0-9_]{3,20}$/.test(clean)) {
      throw new Error('Username wajib 3–20 karakter: huruf kecil (a-z), angka (0-9), atau underscore (_).');
    }

    if (clean === profile?.username) return profile;

    const { data: existing } = await supabase
      .from('profiles')
      .select('id')
      .eq('username', clean)
      .maybeSingle();

    if (existing && existing.id !== user.id) {
      throw new Error(`Username "@${clean}" sudah digunakan.`);
    }

    const { data, error } = await supabase
      .from('profiles')
      .update({ username: clean, updated_at: new Date().toISOString() })
      .eq('id', user.id)
      .select()
      .single();

    if (error) throw error;
    setProfile(data);
    return data;
  };

  const uploadAvatar = async (file) => {
    if (!supabase || !user) throw new Error('Harus login terlebih dahulu.');
    const compressedBlob = await compressAvatarImage(file, 256);
    const filePath = `${user.id}/avatar.webp`;

    const { error: uploadError } = await supabase.storage
      .from('avatars')
      .upload(filePath, compressedBlob, {
        contentType: 'image/webp',
        upsert: true,
      });

    if (uploadError) throw uploadError;

    const {
      data: { publicUrl },
    } = supabase.storage.from('avatars').getPublicUrl(filePath);

    const freshUrl = `${publicUrl}?t=${Date.now()}`;

    const { data, error } = await supabase
      .from('profiles')
      .update({ avatar_url: freshUrl, updated_at: new Date().toISOString() })
      .eq('id', user.id)
      .select()
      .single();

    if (error) throw error;
    setProfile(data);
    return data;
  };

  const refreshProfile = useCallback(async () => {
    if (user) await fetchOrCreateProfile(user);
  }, [user, fetchOrCreateProfile]);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        isSuperAdmin,
        isStaff,
        loadingAuth,
        authModalOpen,
        setAuthModalOpen,
        signIn,
        signUp,
        signOut,
        updateUsername,
        uploadAvatar,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
