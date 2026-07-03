// Estado compartido entre paginas (se conserva al navegar entre vistas).

import type { IntegrityReport, ParsedMessage } from './hl7/types';

const FORCED_VERSION_KEY = 'hl7mapper.forcedVersion';

export interface AppState {
  /** Texto del mensaje en el editor; se conserva al cambiar de pagina. */
  currentMessage: string;
  lastParsed: ParsedMessage | null;
  lastReport: IntegrityReport | null;
  /** Version del diccionario forzada por el usuario; null = auto (MSH-12). */
  forcedVersion: string | null;
}

export const state: AppState = {
  currentMessage: '',
  lastParsed: null,
  lastReport: null,
  forcedVersion: localStorage.getItem(FORCED_VERSION_KEY) || null,
};

/** Fija (y persiste) la version forzada del diccionario. null = auto. */
export function setForcedVersion(version: string | null): void {
  state.forcedVersion = version;
  if (version) {
    localStorage.setItem(FORCED_VERSION_KEY, version);
  } else {
    localStorage.removeItem(FORCED_VERSION_KEY);
  }
}
