import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { needsOnboarding } from '@/lib/learnerProfile';
import Onboarding from './Onboarding';

const SKIP_KEY = 'onboarding-skipped';

/** Ob prijavi pokaže uvodni vprašalnik, če učni profil ni izpolnjen. »Preskoči« velja do konca seje. */
const OnboardingGate = () => {
  const { user, loading } = useAuth();
  const [skipped, setSkipped] = useState(() => {
    try { return sessionStorage.getItem(SKIP_KEY) === '1'; } catch { return false; }
  });

  if (loading || !user || user.role === 'teacher' || skipped || !needsOnboarding(user)) return null;

  const skip = () => {
    try { sessionStorage.setItem(SKIP_KEY, '1'); } catch { /* zasebno okno */ }
    setSkipped(true);
  };

  return <Onboarding onClose={skip} />;
};

export default OnboardingGate;
