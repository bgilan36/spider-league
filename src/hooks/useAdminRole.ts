import { useState, useEffect } from 'react';
import { useAuth } from '@/auth/AuthProvider';
import { supabase } from '@/integrations/supabase/client';

export const useAdminRole = () => {
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id ?? null;
  const [result, setResult] = useState<{ userId: string; isAdmin: boolean } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    const checkAdminRole = async () => {
      let isAdmin = false;
      try {
        const { data, error } = await supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', userId)
          .eq('role', 'admin')
          .maybeSingle();

        if (error) console.error('Error checking admin role:', error);
        else isAdmin = !!data;
      } catch (err) {
        console.error('Error checking admin role:', err);
      }
      if (!cancelled) setResult({ userId, isAdmin });
    };

    checkAdminRole();
    return () => { cancelled = true; };
  }, [userId]);

  // Stay "loading" until this user's role is known, so pages never redirect an admin too early.
  const known = !!userId && result?.userId === userId;
  return { isAdmin: known && result.isAdmin, loading: authLoading || (!!userId && !known) };
};
