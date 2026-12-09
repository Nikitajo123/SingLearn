import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { LANGUAGES } from '@/data/songs';
import { GOALS, SCHOOL_YEARS, LEVELS, type LearnerProfile } from '@/lib/learnerProfile';

/**
 * Uvodni vprašalnik (Član 3): 3 kratki koraki – jezik in letnik, raven, cilj.
 * Podpira avtonomijo (teorija samodeterminacije): dijak sam izbere, kaj in zakaj se uči.
 */
interface Props {
  /** Zapri brez shranjevanja (»Preskoči za zdaj« ali ✕). */
  onClose: () => void;
  /** Klicano po uspešnem shranjevanju. */
  onDone?: () => void;
}

const STEPS = ['Jezik in letnik', 'Raven', 'Cilj'] as const;

type ChoiceProps = {
  name: string;
  value: string;
  checked: boolean;
  onSelect: () => void;
  title: string;
  description?: string;
};

const Choice = ({ name, value, checked, onSelect, title, description }: ChoiceProps) => (
  <label
    className={`flex gap-3 items-start rounded-2xl border-2 bg-card p-4 cursor-pointer transition-colors ${
      checked ? 'border-y2k-purple' : 'border-border hover:border-muted-foreground'
    }`}
  >
    <input
      type="radio"
      name={name}
      value={value}
      checked={checked}
      onChange={onSelect}
      className="mt-1 h-5 w-5 min-h-0 accent-[hsl(var(--y2k-purple))]"
    />
    <span className="flex flex-col gap-0.5">
      <span className="font-semibold text-foreground">{title}</span>
      {description && <span className="text-sm text-muted-foreground">{description}</span>}
    </span>
  </label>
);

const Onboarding = ({ onClose, onDone }: Props) => {
  const { user, updateLearnerProfile } = useAuth();
  const [step, setStep] = useState(0);
  const [profile, setProfile] = useState<LearnerProfile>({
    targetLanguage: user?.targetLanguage ?? null,
    level: user?.level ?? null,
    schoolYear: user?.schoolYear ?? null,
    goal: user?.goal ?? null,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => { headingRef.current?.focus(); }, [step]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = <K extends keyof LearnerProfile>(key: K, value: LearnerProfile[K]) =>
    setProfile(p => ({ ...p, [key]: value }));

  const stepComplete = [
    !!profile.targetLanguage && !!profile.schoolYear,
    !!profile.level,
    !!profile.goal,
  ][step];

  const languageName = LANGUAGES.find(l => l.code === profile.targetLanguage)?.name ?? 'jezik';

  const next = async () => {
    if (!stepComplete) return;
    if (step < STEPS.length - 1) { setStep(step + 1); return; }
    setSaving(true);
    setError('');
    const ok = await updateLearnerProfile(profile);
    setSaving(false);
    if (ok) (onDone ?? onClose)();
    else setError('Shranjevanje ni uspelo. Preveri povezavo in poskusi znova.');
  };

  return (
    <div className="fixed inset-0 z-50 bg-background overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby="onboarding-heading">
      <div className="min-h-full max-w-lg mx-auto flex flex-col gap-5 px-5 py-5">
        {/* napredek */}
        <div className="flex items-center justify-between min-h-11">
          {step > 0 ? (
            <button type="button" onClick={() => setStep(step - 1)} className="flex items-center gap-1 min-h-11 text-sm font-semibold text-y2k-purple">
              <ArrowLeft className="h-4 w-4" aria-hidden /> Nazaj
            </button>
          ) : <span />}
          <span className="text-sm text-muted-foreground">Korak {step + 1} / {STEPS.length}</span>
        </div>
        <div className="grid grid-cols-3 gap-1.5" aria-hidden>
          {STEPS.map((_, i) => (
            <div key={i} className={`h-1.5 rounded-full ${i <= step ? 'bg-y2k-purple' : 'bg-muted'}`} />
          ))}
        </div>
        <ol className="flex gap-3 text-xs text-muted-foreground -mt-2">
          {STEPS.map((s, i) => (
            <li key={s} aria-current={i === step ? 'step' : undefined} className={i === step ? 'font-semibold text-foreground' : ''}>
              {i + 1} {s}{i < step && <Check className="inline h-3 w-3 ml-0.5" aria-label="opravljeno" />}
            </li>
          ))}
        </ol>

        {step === 0 && (
          <>
            <div>
              <h1 id="onboarding-heading" ref={headingRef} tabIndex={-1} className="font-pixel text-2xl text-foreground outline-none">
                Kateri jezik se učiš?
              </h1>
              <p className="text-muted-foreground mt-1">Pesmi in vaje ti bomo priporočali v tem jeziku. Kasneje ga lahko spremeniš.</p>
            </div>
            <fieldset className="grid grid-cols-2 gap-2">
              <legend className="sr-only">Ciljni jezik</legend>
              {LANGUAGES.map(l => (
                <Choice key={l.code} name="language" value={l.code} checked={profile.targetLanguage === l.code}
                  onSelect={() => set('targetLanguage', l.code)} title={`${l.flag} ${l.name}`} />
              ))}
            </fieldset>
            <fieldset className="flex flex-col gap-2">
              <legend className="font-semibold text-foreground mb-2">V katerem letniku si?</legend>
              <div className="grid grid-cols-4 gap-2">
                {SCHOOL_YEARS.map(g => (
                  <label key={g}
                    className={`grid place-items-center min-h-12 rounded-2xl border-2 bg-card font-semibold cursor-pointer ${
                      profile.schoolYear === g ? 'border-y2k-purple text-y2k-purple' : 'border-border text-foreground'
                    }`}
                  >
                    <input type="radio" name="schoolYear" value={g} checked={profile.schoolYear === g} onChange={() => set('schoolYear', g)} className="sr-only" />
                    {g}.
                  </label>
                ))}
              </div>
            </fieldset>
          </>
        )}

        {step === 1 && (
          <>
            <div>
              <h1 id="onboarding-heading" ref={headingRef} tabIndex={-1} className="font-pixel text-2xl text-foreground outline-none">
                Kako dobro že znaš {languageName === 'jezik' ? 'ta jezik' : languageName}?
              </h1>
              <p className="text-muted-foreground mt-1">Izberi opis, ki ti najbolj ustreza. Raven lahko kadarkoli spremeniš v profilu.</p>
            </div>
            <fieldset className="flex flex-col gap-2">
              <legend className="sr-only">Raven znanja</legend>
              {LEVELS.map(l => (
                <Choice key={l.value} name="level" value={l.value} checked={profile.level === l.value}
                  onSelect={() => set('level', l.value)} title={`${l.value} · ${l.name}`} description={l.canDo} />
              ))}
            </fieldset>
            <p className="text-sm text-muted-foreground">Ne veš? Izberi A2. Ko boš opravil/a nekaj vaj, boš videl/a, ali so pretežke ali prelahke.</p>
          </>
        )}

        {step === 2 && (
          <>
            <div>
              <h1 id="onboarding-heading" ref={headingRef} tabIndex={-1} className="font-pixel text-2xl text-foreground outline-none">
                Zakaj se učiš?
              </h1>
              <p className="text-muted-foreground mt-1">Glede na cilj ti predlagamo pesmi in vaje.</p>
            </div>
            <fieldset className="flex flex-col gap-2">
              <legend className="sr-only">Cilj učenja</legend>
              {GOALS.map(g => (
                <Choice key={g.value} name="goal" value={g.value} checked={profile.goal === g.value}
                  onSelect={() => set('goal', g.value)} title={g.name} description={g.description} />
              ))}
            </fieldset>
          </>
        )}

        <div className="flex-1" />

        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <button
          type="button"
          onClick={next}
          disabled={!stepComplete || saving}
          className="min-h-12 rounded-2xl bg-y2k-purple text-background font-semibold text-base disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {saving ? 'Shranjujem …' : step < STEPS.length - 1 ? 'Naprej' : 'Začni'}
        </button>
        <button type="button" onClick={onClose} className="min-h-11 text-sm text-muted-foreground hover:text-foreground">
          Preskoči za zdaj
        </button>
      </div>
    </div>
  );
};

export default Onboarding;
