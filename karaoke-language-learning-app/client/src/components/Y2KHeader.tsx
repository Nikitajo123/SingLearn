import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { LogIn, Mic } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import AuthModal from './AuthModal';
import ThemeToggle from './ThemeToggle';
import MobileNav from './MobileNav';

const navClass = ({ isActive }: { isActive: boolean }) =>
  `px-3 py-2 rounded-full text-sm font-semibold no-underline transition-colors ${
    isActive ? 'bg-muted text-y2k-purple' : 'text-foreground hover:text-y2k-purple'
  }`;

/**
 * Glava aplikacije (Član 3, prenova za srednješolce):
 * kompaktna vrstica z logotipom, navigacijo (namizje) in preklopom teme;
 * na telefonu je navigacija spodaj (MobileNav).
 */
const Y2KHeader = () => {
  const [showAuth, setShowAuth] = useState(false);
  const { user } = useAuth();

  return (
    <header className="px-3 pt-3 sm:px-6">
      <div className="bevel-box px-3 py-2 sm:px-5 max-w-6xl mx-auto flex items-center justify-between gap-3">
        <Link to="/" className="flex items-center gap-2 no-underline min-w-0" aria-label="SingLearn, domov">
          <span className="grid place-items-center h-10 w-10 rounded-xl y2k-gradient text-background shrink-0" aria-hidden>
            <Mic className="h-5 w-5" />
          </span>
          <span className="min-w-0">
            <span className="block font-pixel text-xl sm:text-2xl y2k-text-gradient leading-tight">SingLearn</span>
            <span className="hidden sm:block text-xs text-muted-foreground">jeziki skozi glasbo</span>
          </span>
        </Link>

        <nav aria-label="Glavna navigacija" className="hidden sm:flex items-center gap-1">
          <NavLink to="/" end className={navClass}>Domov</NavLink>
          {user && <NavLink to="/class" className={navClass}>Razred</NavLink>}
          {user && <NavLink to="/vocab" className={navClass}>Besede</NavLink>}
          {user && <NavLink to="/profile" className={navClass}>Profil</NavLink>}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          {user ? (
            <Link
              to="/profile"
              className="hidden sm:flex bevel-box h-11 items-center px-3 text-sm font-semibold text-foreground no-underline max-w-[160px] truncate"
            >
              {user.username}
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => setShowAuth(true)}
              className="hidden sm:flex bevel-box h-11 px-3 items-center gap-2 text-sm font-semibold text-y2k-purple"
            >
              <LogIn className="h-4 w-4" aria-hidden />
              Prijava
            </button>
          )}
        </div>
      </div>

      <MobileNav onLogin={() => setShowAuth(true)} />
      {showAuth && <AuthModal onClose={() => setShowAuth(false)} />}
    </header>
  );
};

export default Y2KHeader;