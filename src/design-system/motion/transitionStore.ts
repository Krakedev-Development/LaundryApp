import { useSyncExternalStore } from "react";

export type TransitionPhase =
  | "idle"
  | "login-enter"
  | "login-wash"
  | "login-reject"
  | "login-exit"
  | "logout-cover"
  | "logout-reveal";

export const LOGIN_TIMING = {
  enter: 480,
  minWash: 1200,
  reject: 620,
  exit: 720,
} as const;

export const LOGOUT_TIMING = {
  cover: 900,
  reveal: 800,
} as const;

let phase: TransitionPhase = "idle";
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((listener) => listener());

const setPhase = (next: TransitionPhase) => {
  phase = next;
  emit();
};

const wait = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

export function getTransitionPhase() {
  return phase;
}

export function useTransitionPhase() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getTransitionPhase,
    getTransitionPhase,
  );
}

export function transitionBlocksTouches(current: TransitionPhase) {
  return (
    current === "login-enter" ||
    current === "login-wash" ||
    current === "login-reject" ||
    current === "login-exit" ||
    current === "logout-cover"
  );
}

/** Login visual: la tarjeta entra, la lavadora gira al menos 1,2 s y el inicio sale. */
export async function runClientLogin<T>(
  task: () => Promise<T>,
  commit: (value: T) => void,
  animated: boolean,
) {
  if (!animated || phase !== "idle") {
    commit(await task());
    return;
  }
  setPhase("login-enter");
  const started = Date.now();
  const pending = task().then(
    (value) => ({ ok: true as const, value }),
    (error: unknown) => ({ ok: false as const, error }),
  );
  await wait(LOGIN_TIMING.enter);
  setPhase("login-wash");
  const result = await pending;
  const minimum = LOGIN_TIMING.enter + LOGIN_TIMING.minWash;
  const elapsed = Date.now() - started;
  if (elapsed < minimum) await wait(minimum - elapsed);
  if (!result.ok) {
    setPhase("login-reject");
    await wait(LOGIN_TIMING.reject);
    setPhase("idle");
    throw result.error;
  }
  commit(result.value);
  setPhase("login-exit");
  await wait(LOGIN_TIMING.exit);
  setPhase("idle");
}

/** Logout visual: las burbujas cubren, se cierra la sesión y el login queda libre. */
export async function runClientLogout(commit: () => void, animated: boolean) {
  if (!animated || phase !== "idle") {
    commit();
    return;
  }
  setPhase("logout-cover");
  await wait(LOGOUT_TIMING.cover);
  commit();
  setPhase("logout-reveal");
  await wait(LOGOUT_TIMING.reveal);
  setPhase("idle");
}
