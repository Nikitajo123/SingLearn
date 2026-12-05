import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { INSTRUCTION_LANGUAGES, type SchoolYear } from '@/lib/model';


interface Props { onClose: () => void; }

const AuthModal = ({ onClose }: Props) => {
  const { login, loginWithGoogle, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');

  // Login fields
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  // Register extra fields
  const [email, setEmail] = useState('');
  const [schoolYear, setSchoolYear] = useState('');
  const [instructionLanguage, setInstructionLanguage] = useState('sl');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const resetFields = () => {
    setUsername(''); setPassword(''); setEmail('');
    setSchoolYear(''); setInstructionLanguage('sl'); setConfirmPassword('');
    setError('');
  };

  const handleSubmit = async () => {
    setError('');

    if (mode === 'login') {
      if (!email || !password) return setError('Izpolni vsa polja!');
      setBusy(true);
      const err = await login(email, password);
      setBusy(false);
      if (err) setError(err);
      else onClose();
      return;
    }

    // Register validations
    if (!username || !password || !email || !schoolYear || !instructionLanguage || !confirmPassword)
      return setError('Izpolni vsa polja!');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return setError('Vnesi veljaven e-poštni naslov!');
    if (password !== confirmPassword)
      return setError('Gesli se ne ujemata!');
    if (password.length < 6)
      return setError('Geslo mora imeti vsaj 6 znakov!');

    setBusy(true);
    const err = await register(username, password, email, Number(schoolYear) as SchoolYear, instructionLanguage);
    setBusy(false);
    if (err) setError(err);
    else onClose();
  };

  const handleGoogle = async () => {
    setError('');
    setBusy(true);
    const err = await loginWithGoogle();
    setBusy(false);
    if (err === null) onClose();
    else if (err) setError(err);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70">
      <div className="bevel-box p-6 w-full max-w-sm mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <h2 className="font-pixel text-[10px] text-y2k-yellow">
            {mode === 'login' ? '🔑 PRIJAVA' : '📝 REGISTRACIJA'}
          </h2>
          <button onClick={onClose} className="font-pixel text-[10px] text-y2k-pink hover:text-y2k-yellow">✕</button>
        </div>

        <div className="space-y-3">
          {/* Common fields */}
          {mode === 'register' && (
            <input
              type="text"
              placeholder="Uporabniško ime ..."
              value={username}
              onChange={e => { setUsername(e.target.value); setError(''); }}
              className="w-full bevel-box-inset px-3 py-2 font-retro text-y2k-cyan bg-background focus:outline-none"
            />
          )}
          <input
            type="email"
            placeholder="E-poštni naslov ..."
            value={email}
            onChange={e => { setEmail(e.target.value); setError(''); }}
            className="w-full bevel-box-inset px-3 py-2 font-retro text-y2k-cyan bg-background focus:outline-none"
          />
          <input
            type="password"
            placeholder="Geslo ..."
            value={password}
            onChange={e => { setPassword(e.target.value); setError(''); }}
            className="w-full bevel-box-inset px-3 py-2 font-retro text-y2k-cyan bg-background focus:outline-none"
          />

          {/* Register-only fields */}
          {mode === 'register' && (
            <>
              <input
                type="password"
                placeholder="Ponovi geslo ..."
                value={confirmPassword}
                onChange={e => { setConfirmPassword(e.target.value); setError(''); }}
                className="w-full bevel-box-inset px-3 py-2 font-retro text-y2k-cyan bg-background focus:outline-none"
              />
              <select
                value={schoolYear}
                onChange={e => { setSchoolYear(e.target.value); setError(''); }}
                className="w-full bevel-box-inset px-3 py-2 font-retro text-y2k-cyan bg-background focus:outline-none cursor-pointer"
              >
                <option value="">Izberi letnik ...</option>
                {[1, 2, 3, 4].map(y => (
                  <option key={y} value={y}>{y}. letnik</option>
                ))}
              </select>
              <select
                value={instructionLanguage}
                onChange={e => { setInstructionLanguage(e.target.value); setError(''); }}
                className="w-full bevel-box-inset px-3 py-2 font-retro text-y2k-cyan bg-background focus:outline-none cursor-pointer"
              >
                {INSTRUCTION_LANGUAGES.map(l => (
                  <option key={l.code} value={l.code}>Jezik pouka: {l.name}</option>
                ))}
              </select>
              <p className="font-retro text-xs text-muted-foreground">
                🔒 Zbiramo samo vzdevek, e-pošto, letnik in jezik pouka. Ne sprašujemo po starosti ali narodnosti.
              </p>
            </>
          )}

          {error && <p className="font-pixel text-[8px] text-y2k-pink">{error}</p>}

          <button
            onClick={handleSubmit}
            disabled={busy}
            className="w-full bevel-box py-2 font-pixel text-[9px] text-y2k-lime hover:text-y2k-yellow transition-colors"
          >
            {busy ? '...' : mode === 'login' ? '→ PRIJAVI SE' : '→ USTVARI RAČUN'}
          </button>

          <button
            onClick={handleGoogle}
            disabled={busy}
            className="w-full bevel-box py-2 font-pixel text-[9px] text-y2k-cyan hover:text-y2k-yellow transition-colors"
          >
            G → NADALJUJ Z GOOGLE
          </button>

          <p className="font-retro text-center text-muted-foreground">
            {mode === 'login' ? "Še nimaš računa? " : "Že imaš račun? "}
            <button
              onClick={() => { resetFields(); setMode(mode === 'login' ? 'register' : 'login'); }}
              className="text-y2k-cyan hover:text-y2k-yellow"
            >
              {mode === 'login' ? 'Ustvari ga tukaj!' : 'Prijavi se!'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
};

export default AuthModal;
