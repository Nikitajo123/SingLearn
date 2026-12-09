import { NavLink } from 'react-router-dom';
import { BookOpen, Home, LogIn, User, Users, type LucideIcon } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

/** Spodnja navigacija na telefonu (pod 640 px). Na večjih zaslonih je navigacija v glavi. */
const MobileNav = ({ onLogin }: { onLogin: () => void }) => {
  const { user } = useAuth();

  const item = (to: string, label: string, Icon: LucideIcon) => (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        `flex flex-col items-center justify-center gap-0.5 min-h-[52px] text-xs no-underline font-semibold ${
          isActive ? 'text-y2k-purple' : 'text-muted-foreground'
        }`
      }
    >
      <Icon className="h-5 w-5" aria-hidden />
      {label}
    </NavLink>
  );

  return (
    <nav
      aria-label="Glavna navigacija"
      className={`sm:hidden fixed bottom-0 inset-x-0 z-40 bg-card/95 backdrop-blur border-t-2 border-border grid ${user ? 'grid-cols-4' : 'grid-cols-3'}`}
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      {item('/', 'Domov', Home)}
      {user ? (
        <>
          {item('/class', 'Razred', Users)}
          {item('/vocab', 'Besede', BookOpen)}
          {item('/profile', 'Profil', User)}
        </>
      ) : (
        <button
          type="button"
          onClick={onLogin}
          className="col-span-2 flex flex-col items-center justify-center gap-0.5 min-h-[52px] text-xs font-semibold text-y2k-purple"
        >
          <LogIn className="h-5 w-5" aria-hidden />
          Prijava
        </button>
      )}
    </nav>
  );
};

export default MobileNav;
