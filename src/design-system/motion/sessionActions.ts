import { runClientLogout } from "./transitionStore";

/** Cierra la sesión con burbujas cuando el movimiento está permitido. */
export function logoutWithBubbles(commit: () => void, reduced: boolean) {
  void runClientLogout(commit, !reduced);
}
