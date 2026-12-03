import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { PlaygroundPlate } from "./components/layout/PlaygroundPlate";
import { Footer } from "./components/layout/Footer";
import { Hero } from "./components/sections/Hero";
import { Journey } from "./components/sections/Journey";
import { Projects } from "./components/sections/Projects";
import { Contact } from "./components/sections/Contact";
import { Artworks } from "./components/sections/Artworks";
import { FloatingShapes } from "./components/physics/FloatingShapes";
import { useLanguage } from "./context/LanguageContext";
import { panelBackgroundTint } from "./utils/color";

interface OpenPanel {
  pageId: string;
  accentColor: string;
}

function App() {
  const [openPanel, setOpenPanel] = useState<OpenPanel | null>(null);
  const [measuringPageId, setMeasuringPageId] = useState<string | null>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const { t, setLang } = useLanguage();

  function renderPanelBody(pageId: string) {
    if (pageId === "journey") {
      return (
        <>
          <h2 className="font-display text-2xl font-semibold text-ink sm:text-3xl">{t("journeyTitle")}</h2>
          <div className="mt-8">
            <Journey />
          </div>
        </>
      );
    }
    if (pageId === "projects") {
      return (
        <>
          <h2 className="font-display text-2xl font-semibold text-ink sm:text-3xl">{t("projectsTitle")}</h2>
          <div className="mt-8">
            <Projects />
          </div>
        </>
      );
    }
    if (pageId === "contact") {
      return (
        <>
          <h2 className="font-display text-2xl font-semibold text-ink sm:text-3xl">{t("contactTitle")}</h2>
          <div className="mt-8">
            <Contact />
          </div>
        </>
      );
    }
    if (pageId === "artworks") {
      return (
        <>
          <h2 className="font-display text-2xl font-semibold text-ink sm:text-3xl">{t("artworksTitle")}</h2>
          <div className="mt-8">
            <Artworks />
          </div>
        </>
      );
    }
    return null;
  }

  function measurePanel(pageId: string): { width: number; height: number } | null {
    // flushSync commits the hidden clone now, so it can be measured before the
    // grow animation starts toward its size.
    flushSync(() => setMeasuringPageId(pageId));
    const rect = measureRef.current?.getBoundingClientRect();
    setMeasuringPageId(null);
    return rect ? { width: rect.width, height: rect.height } : null;
  }

  return (
    <div className="relative w-full bg-canvas">
      <div className="relative h-[200dvh] w-full">
        <PlaygroundPlate />

        <div className="absolute inset-x-0 top-0 h-dvh">
          <Hero />
        </div>

        <div className="pointer-events-none absolute inset-x-4 top-[100dvh] z-10 flex h-dvh flex-col items-center pt-16 text-center sm:inset-x-10 sm:pt-24">
          <p className="font-pixel text-xs uppercase tracking-widest text-ditto sm:text-sm">{t("pageHintKicker")}</p>
          <h2 className="mt-4 font-display text-3xl font-semibold text-ink sm:text-4xl">{t("pageHintTitle")}</h2>
        </div>
      </div>

      <FloatingShapes
        onOpenPanel={(pageId, accentColor) => setOpenPanel({ pageId, accentColor })}
        onClosePanel={() => setOpenPanel(null)}
        onToggleLanguage={setLang}
        onMeasurePanel={measurePanel}
      />
      <Footer />

      {openPanel && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center p-6">
          <div
            data-panel-overlay
            style={{ borderColor: openPanel.accentColor, backgroundColor: panelBackgroundTint(openPanel.accentColor) }}
            className="pointer-events-auto max-h-[78vh] w-full max-w-[760px] overflow-y-auto overscroll-contain rounded-[2rem] border-[3px] p-8 shadow-[0_30px_60px_-20px_rgba(36,31,46,0.35)] sm:p-10"
          >
            <div key={openPanel.pageId} className="animate-[panel-content-in_320ms_ease_both]">
              {renderPanelBody(openPanel.pageId)}
            </div>
          </div>
        </div>
      )}

      {measuringPageId && (
        <div
          className="pointer-events-none fixed inset-0 z-0 flex items-center justify-center p-6"
          style={{ visibility: "hidden" }}
          aria-hidden
        >
          <div
            ref={measureRef}
            className="w-full max-w-[760px] max-h-[78vh] overflow-y-auto rounded-[2rem] border-[3px] p-8 sm:p-10"
          >
            {renderPanelBody(measuringPageId)}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
