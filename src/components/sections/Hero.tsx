import { useLanguage } from "../../context/LanguageContext";

export function Hero() {
  const { t } = useLanguage();
  return (
    <div className="absolute inset-4 z-10 flex flex-col items-center justify-center overflow-hidden px-6 text-center sm:inset-10">
      <div
        aria-hidden
        className="pointer-events-none absolute h-[32rem] w-[32rem] rounded-full bg-pastel-pink/50 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute h-72 w-72 -translate-x-40 translate-y-24 rounded-full bg-pastel-blue/40 blur-3xl"
      />

      <div className="relative flex w-full flex-col items-center">
        <p className="font-pixel text-xs uppercase tracking-widest text-ditto sm:text-sm">{t("heroTagline")}</p>
        <h1
          data-shape-knockout
          className="mt-6 text-balance text-center font-display text-7xl font-semibold tracking-tight text-ink sm:text-8xl lg:text-9xl"
        >
          William Shiao
        </h1>
        <p className="mx-auto mt-8 max-w-xl text-balance text-lg text-ink-soft sm:text-xl">{t("heroBio")}</p>
      </div>
    </div>
  );
}
