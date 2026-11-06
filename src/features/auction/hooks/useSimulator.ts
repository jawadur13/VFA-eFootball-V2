import { useCallback, useEffect, useRef, useState } from "react";
import { initialState, purchase, validateBid, type BidError, type KeepMode, type TeamState } from "../lib/auction";
import { keptNames, type Scenario } from "../data/scenarios";
import { usePrefersReducedMotion } from "./motion";

export type Flash =
  | { kind: "success"; name: string; price: number; id: number }
  | { kind: "error"; error: BidError | { code: "duplicate" }; id: number }
  | { kind: "loaded"; scenario: string; id: number }
  | null;

export interface Keep {
  mode: KeepMode;
  count: number;
}

export function useSimulator() {
  const reduce = usePrefersReducedMotion();
  const [keep, setKeepState] = useState<Keep>({ mode: "retain", count: 0 });
  const [state, setState] = useState<TeamState>(() => initialState());
  const [flash, setFlash] = useState<Flash>(null);
  const [playing, setPlaying] = useState(false);
  const timers = useRef<number[]>([]);
  const seq = useRef(0);

  const clearTimers = () => {
    timers.current.forEach((t) => clearTimeout(t));
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  const fresh = (k: Keep) => initialState(keptNames(k.mode, k.count));

  const isDuplicate = (s: TeamState, name: string) => {
    const key = name.trim().toLowerCase();
    return s.history.some((h) => h.player.toLowerCase() === key) || s.kept.some((k) => k.player.toLowerCase() === key);
  };

  /** Returns true on success. */
  const buy = useCallback(
    (name: string, price: number) => {
      const err = validateBid(state, price, name);
      if (err) {
        setFlash({ kind: "error", error: err, id: ++seq.current });
        return false;
      }
      if (isDuplicate(state, name)) {
        setFlash({ kind: "error", error: { code: "duplicate" }, id: ++seq.current });
        return false;
      }
      setState((s) => purchase(s, name, price));
      setFlash({ kind: "success", name: name.trim(), price, id: ++seq.current });
      return true;
    },
    [state],
  );

  const reset = useCallback(() => {
    clearTimers();
    setPlaying(false);
    setState(fresh(keep));
    setFlash(null);
  }, [keep]);

  /** Change retention / direct signing — restarts the simulation. */
  const setKeep = useCallback((k: Keep) => {
    clearTimers();
    setPlaying(false);
    setKeepState(k);
    setState(fresh(k));
    setFlash(null);
  }, []);

  const loadScenario = useCallback(
    (sc: Scenario) => {
      clearTimers();
      setFlash(null);
      const k: Keep = sc.keep ?? { mode: keep.mode, count: 0 };
      setKeepState(k);
      const base = fresh(k);
      if (reduce || sc.buys.length === 0) {
        setPlaying(false);
        setState(sc.buys.reduce((s, b) => purchase(s, b.player, b.price), base));
        setFlash({ kind: "loaded", scenario: sc.id, id: ++seq.current });
        return;
      }
      setState(base);
      setPlaying(true);
      sc.buys.forEach((b, i) => {
        timers.current.push(
          window.setTimeout(() => {
            setState((s) => purchase(s, b.player, b.price));
            setFlash({ kind: "success", name: b.player, price: b.price, id: ++seq.current });
          }, 700 + i * 750),
        );
      });
      timers.current.push(
        window.setTimeout(() => {
          setPlaying(false);
          setFlash({ kind: "loaded", scenario: sc.id, id: ++seq.current });
        }, 700 + sc.buys.length * 750),
      );
    },
    [reduce, keep.mode],
  );

  return { state, flash, playing, keep, setKeep, buy, reset, loadScenario, setFlash };
}

export type Sim = ReturnType<typeof useSimulator>;
