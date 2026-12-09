import { useTheme } from 'next-themes';
import { Moon, Sun } from 'lucide-react';

/** Preklop svetli/temni način. Privzeto sledi nastavitvi sistema. */
const ThemeToggle = ({ className = '' }: { className?: string }) => {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      aria-label={isDark ? 'Preklopi na svetli način' : 'Preklopi na temni način'}
      title={isDark ? 'Svetli način' : 'Temni način'}
      className={`bevel-box h-11 w-11 shrink-0 grid place-items-center text-foreground hover:text-y2k-purple ${className}`}
    >
      {isDark ? <Sun className="h-5 w-5" aria-hidden /> : <Moon className="h-5 w-5" aria-hidden />}
    </button>
  );
};

export default ThemeToggle;
