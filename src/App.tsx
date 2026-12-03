import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import { RotateCcw, Sparkles } from "lucide-react";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AnimationControls } from "./components/AnimationControls";
import { Celebration } from "./components/Celebration";
import {
  AdditionalMessage,
  ChristmasMessage,
} from "./components/ChristmasMessage";
import { ChristmasIntro } from "./components/ChristmasIntro";
import { Countdown } from "./components/Countdown";
import { CreatorCredit } from "./components/CreatorCredit";
import { DonationSection } from "./components/DonationSection";
import { useMusicPlayer } from "./hooks/useMusicPlayer";
import { ShareButton } from "./components/ShareButton";
import { ShareWithFriends } from "./components/ShareWithFriends";
import { SceneErrorBoundary } from "./components/ui/SceneErrorBoundary";
import { SceneFallback } from "./components/ui/SceneFallback";
import { useIsCountdownComplete } from "./hooks/useChristmasCountdown";
import { useReducedMotion } from "./hooks/useReducedMotion";
import { getQualitySettings, isWebGLAvailable } from "./utils/device";
import type { OpeningStage } from "./components/scene/opening";

const ChristmasScene = lazy(() => import("./components/scene/ChristmasScene"));

function ChristmasDayCard() {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 1.2, delay: 0.85, ease: [0.22, 1, 0.36, 1] }}
      className="glass countdown-card relative mx-auto flex max-w-md items-center overflow-hidden gap-4 rounded-3xl px-6 py-5 text-left wide:mx-0"
    >
      <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-gold/15 shadow-[0_0_40px_-4px_rgb(255_200_110/0.7)]">
        <Sparkles className="size-6 text-gold-bright" aria-hidden="true" />
      </span>
      <p className="text-sm leading-relaxed text-snow/90 sm:text-base">
        <span className="font-display block text-xl italic text-gold-bright sm:text-2xl">
          It’s Christmas!
        </span>
        The countdown is complete — go and enjoy every moment.
      </p>
    </motion.div>
  );
}

export default function App() {
  const reducedMotion = useReducedMotion();
  const quality = useMemo(() => getQualitySettings(), []);
  const webgl = useMemo(() => isWebGLAvailable(), []);
  const complete = useIsCountdownComplete();

  /**
   * 'waiting'  (phase one): the night sky, the teaser line and "Open Your Christmas Surprise".
   * 'arriving' (after the click): Santa flies in close while the tree lights up.
   * 'revealed' (phase two): the star ignites, then headline, countdown and buttons.
   */
  const [stage, setStage] = useState<OpeningStage>("waiting");
  const [runKey, setRunKey] = useState(0);
  const [userPaused, setUserPaused] = useState<boolean | null>(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [sceneFailed, setSceneFailed] = useState(false);
  // Reduced-motion visitors start paused (no auto-play); they can still press play or open.
  const paused = userPaused ?? reducedMotion;
  const revealed = stage === "revealed";
  // Santa's flight needs the running 3D scene; otherwise the button opens phase two directly.
  const canFly = webgl && !sceneFailed && !paused;
  const headline = useRef<HTMLHeadingElement>(null);
  const focusHeadline = useRef(false);
  const [focusIntro, setFocusIntro] = useState(false);

  const reveal = useCallback(() => {
    // Move focus to the headline if it was on the intro (whose button is about to disappear) or nowhere.
    const active = document.activeElement;
    focusHeadline.current =
      !active || active === document.body || !!active.closest("[data-intro]");
    setStage("revealed");
  }, []);

  /** "Open Your Christmas Surprise": Santa flies in close, then phase two opens (the scene calls `reveal`). */
  const music = useMusicPlayer();
  const startMusic = music.play;
  const open = useCallback(() => {
    // Music starts from this click (browsers only allow audio after one). Replays don't restart it.
    void startMusic();
    if (canFly) setStage("arriving");
    else reveal();
  }, [canFly, reveal, startMusic]);

  const replay = useCallback(() => {
    window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
    setFocusIntro(true);
    setStage(canFly ? "arriving" : "waiting");
    setRunKey((k) => k + 1);
  }, [reducedMotion, canFly]);

  // Fail-safe: if the flight can't finish (e.g. a very slow device), open phase two anyway.
  useEffect(() => {
    if (stage !== "arriving" || paused) return;
    const id = window.setTimeout(reveal, 13000);
    return () => window.clearTimeout(id);
  }, [stage, paused, runKey, reveal]);

  useEffect(() => {
    if (revealed && focusHeadline.current)
      headline.current?.focus({ preventScroll: true });
  }, [revealed, runKey]);

  const onSceneReady = useCallback(() => setSceneReady(true), []);
  const onSceneError = useCallback(() => setSceneFailed(true), []);

  return (
    <MotionConfig reducedMotion="user">
      <div data-paused={paused} className="relative min-h-svh overflow-x-clip">
        {/* ───────── Backdrop: 3D scene (or illustrated fallback) ───────── */}
        <div className="fixed inset-0 z-0">
          {webgl ? (
            <SceneErrorBoundary
              fallback={<SceneFallback variant="static" />}
              onError={onSceneError}
            >
              <SceneFallback variant="loading" />
              <Suspense fallback={null}>
                <motion.div
                  className="absolute inset-0"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: sceneReady ? 1 : 0 }}
                  transition={{ duration: 1.6 }}
                >
                  <ChristmasScene
                    stage={stage}
                    runKey={runKey}
                    paused={paused}
                    reducedMotion={reducedMotion}
                    celebrate={complete && revealed}
                    quality={quality}
                    onReady={onSceneReady}
                    onReveal={reveal}
                  />
                </motion.div>
              </Suspense>
            </SceneErrorBoundary>
          ) : (
            <SceneFallback variant="static" />
          )}
          {/* Wide layout: a gentle scrim behind the left-hand content column. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 hidden wide:block"
            style={{
              background:
                "linear-gradient(90deg, rgb(3 8 22 / 0.55) 0%, rgb(3 8 22 / 0.3) 38%, transparent 60%)",
            }}
          />
          {/* Soft top/bottom shading keeps text legible over any part of the scene. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgb(3 8 22 / 0.6) 0%, rgb(3 8 22 / 0.15) 30%, transparent 45%, transparent 55%, rgb(3 8 22 / 0.35) 78%, rgb(3 8 22 / 0.7) 100%)",
            }}
          />
        </div>

        {/* Warm bloom as the star ignites and the surprise is revealed (slow fade — no flashing). */}
        <AnimatePresence>
          {revealed && (
            <motion.div
              key={runKey}
              aria-hidden="true"
              className="pointer-events-none fixed inset-0 z-[6] wide:[--bloom-x:68%]"
              style={{
                background:
                  "radial-gradient(circle at var(--bloom-x, 50%) 40%, rgb(255 205 120 / 0.32), transparent 58%)",
              }}
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 1, 0] }}
              transition={{
                duration: 3,
                times: [0, 0.3, 1],
                ease: "easeInOut",
              }}
            />
          )}
        </AnimatePresence>

        {complete && revealed && <Celebration />}

        <AnimationControls
          paused={paused}
          onTogglePause={() => setUserPaused(!paused)}
        />

        <AnimatePresence>
          {!revealed && (
            <ChristmasIntro
              key={runKey}
              onOpen={open}
              showButton={stage === "waiting"}
              complete={complete}
              autoFocusButton={focusIntro}
            />
          )}
        </AnimatePresence>

        {/* ───────── Main experience ───────── */}
        {revealed && (
          <main
            key={runKey}
            className="relative z-10 mx-auto flex min-h-svh w-full max-w-5xl flex-col px-4 pt-[max(4.5rem,env(safe-area-inset-top))] sm:px-6 sm:pt-20 wide:mx-0 wide:w-[56%] wide:max-w-3xl wide:pl-[6vw] wide:pt-0"
          >
            <div className="flex flex-1 flex-col wide:my-auto wide:flex-none wide:pt-16">
              <ChristmasMessage ref={headline} complete={complete} />

              {/* Window onto the tree (stacked layouts only — on wide screens the tree sits to the right) */}
              <div
                aria-hidden="true"
                className="min-h-[26svh] flex-1 sm:min-h-[30svh] wide:hidden"
              />

              <div className="flex flex-col items-center gap-6 sm:gap-7 wide:mt-12 wide:items-start">
                {complete ? <ChristmasDayCard /> : <Countdown delay={0.85} />}
                <AdditionalMessage />
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.9,
                    delay: 1.9,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row"
                >
                  <ShareWithFriends className="w-full max-w-xs sm:w-auto" />
                  <ShareButton className="w-full max-w-xs sm:w-auto" />
                  <button
                    type="button"
                    onClick={replay}
                    className="btn-gold group relative inline-flex min-h-12 w-full max-w-xs items-center justify-center gap-2.5 rounded-full px-6 text-sm font-bold tracking-wide transition hover:brightness-110 active:scale-[0.98] sm:w-auto"
                  >
                    <RotateCcw
                      className="size-4 transition-transform duration-500 group-hover:-rotate-180"
                      aria-hidden="true"
                    />
                    Replay the Magic
                  </button>
                </motion.div>
              </div>
            </div>

            <DonationSection />
            <CreatorCredit />
          </main>
        )}
      </div>
    </MotionConfig>
  );
}
