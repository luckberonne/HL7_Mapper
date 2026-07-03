// Wrapper sobre `hl7-dictionary` (paquete de datos puros). Aisla el resto del
// codigo de la forma exacta del paquete y resuelve version/estructura.
//
// Cada version del diccionario se carga de forma perezosa (dynamic import) para
// que el bundle inicial no incluya las ~10 versiones (~4 MB): solo se descarga
// la version que realmente se usa al analizar.
//
// Forma del paquete (por version):
//   { fields, segments, messages }
//   segments[SEG].fields[] = { datatype, desc, opt, rep, len, table? }   (opt: 1 = opcional, 2 = requerido)
//   messages[STRUCT].segments.segments[] = { name, desc, min, max }
//   fields[DATATYPE].subfields[] = { datatype, desc, opt, rep, len }

export interface FieldDef {
  datatype: string;
  desc: string;
  /** Optionality del diccionario: 1 = opcional, 2 = requerido. */
  opt: number;
  rep: number;
  len?: number;
  table?: string;
}

/** Optionality requerida segun el diccionario hl7-dictionary. */
export const OPT_REQUIRED = 2;

export interface SegmentDef {
  desc: string;
  fields: FieldDef[];
}

export interface MessageSegmentRef {
  name: string;
  desc: string;
  min: number;
  max: number;
  children?: MessageSegmentRef[];
}

export interface MessageDef {
  desc: string;
  name: string;
  segments: { desc: string; segments: MessageSegmentRef[] };
}

interface VersionDef {
  fields: Record<string, { desc: string; subfields?: FieldDef[] }>;
  segments: Record<string, SegmentDef>;
  messages: Record<string, MessageDef>;
}

// Un import explicito por version para que Vite genere un chunk separado por cada una.
const LOADERS: Record<string, () => Promise<{ default: unknown }>> = {
  '2.1': () => import('hl7-dictionary/lib/2.1/index.js'),
  '2.2': () => import('hl7-dictionary/lib/2.2/index.js'),
  '2.3': () => import('hl7-dictionary/lib/2.3/index.js'),
  '2.3.1': () => import('hl7-dictionary/lib/2.3.1/index.js'),
  '2.4': () => import('hl7-dictionary/lib/2.4/index.js'),
  '2.5': () => import('hl7-dictionary/lib/2.5/index.js'),
  '2.5.1': () => import('hl7-dictionary/lib/2.5.1/index.js'),
  '2.6': () => import('hl7-dictionary/lib/2.6/index.js'),
  '2.7': () => import('hl7-dictionary/lib/2.7/index.js'),
  '2.7.1': () => import('hl7-dictionary/lib/2.7.1/index.js'),
};

/** Versiones con diccionario local, en orden ascendente. */
export const SUPPORTED_VERSIONS = [
  '2.1', '2.2', '2.3', '2.3.1', '2.4', '2.5', '2.5.1', '2.6', '2.7', '2.7.1',
];

/**
 * Versiones HL7 v2.x publicadas mas nuevas que el diccionario local (la ultima
 * es 2.9, de 2019). Se validan contra la version soportada mas cercana:
 * el estandar v2.x es retrocompatible.
 */
export const NEWER_HL7_VERSIONS = ['2.8', '2.8.1', '2.8.2', '2.9'];

const cache = new Map<string, VersionDef>();

/** Version usada cuando la declarada en MSH-12 no se puede mapear a ninguna soportada. */
export const DEFAULT_VERSION = '2.5.1';

/** Lista de versiones soportadas por el diccionario. */
export function availableVersions(): string[] {
  return [...SUPPORTED_VERSIONS];
}

function parseVersion(v: string): number[] | null {
  if (!/^\d+(\.\d+){0,2}$/.test(v)) return null;
  return v.split('.').map(Number);
}

function compareVersions(a: number[], b: number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/** Version soportada mas cercana <= a la declarada, o null si no hay ninguna. */
function nearestSupported(declared: string): string | null {
  const target = parseVersion(declared);
  if (!target) return null;
  let best: string | null = null;
  let bestParts: number[] | null = null;
  for (const v of SUPPORTED_VERSIONS) {
    const parts = parseVersion(v)!;
    if (compareVersions(parts, target) <= 0 && (!bestParts || compareVersions(parts, bestParts) > 0)) {
      best = v;
      bestParts = parts;
    }
  }
  return best;
}

export interface VersionResolution {
  /** Version del diccionario con la que se valida. */
  version: string;
  /** true si no se pudo usar exactamente la version declarada. */
  fallback: boolean;
  /** true si el usuario forzo la version manualmente. */
  forced: boolean;
  /** Version declarada que se sustituyo por cercania (p.ej. 2.9 -> 2.7.1). */
  mappedFrom?: string;
  /** true si la declarada es una version HL7 publicada mas nueva que el diccionario. */
  newer?: boolean;
}

/**
 * Resuelve la version a usar para validar.
 * - `forced` (seleccion manual del usuario) tiene prioridad absoluta.
 * - Si la declarada existe en el diccionario, se usa tal cual.
 * - Si es mas nueva o intermedia (2.8, 2.8.1, 2.8.2, 2.9, ...), se usa la
 *   soportada mas cercana hacia abajo (HL7 v2.x es retrocompatible).
 * - En cualquier otro caso se usa la version por defecto.
 */
export function resolveVersion(declared: string, forced?: string): VersionResolution {
  if (forced && LOADERS[forced]) {
    return { version: forced, fallback: forced !== declared, forced: true };
  }
  if (declared && LOADERS[declared]) {
    return { version: declared, fallback: false, forced: false };
  }
  const nearest = declared ? nearestSupported(declared) : null;
  if (nearest) {
    const parsedDeclared = parseVersion(declared)!;
    const maxSupported = parseVersion(SUPPORTED_VERSIONS[SUPPORTED_VERSIONS.length - 1])!;
    return {
      version: nearest,
      fallback: true,
      forced: false,
      mappedFrom: declared,
      newer: compareVersions(parsedDeclared, maxSupported) > 0,
    };
  }
  return { version: DEFAULT_VERSION, fallback: true, forced: false };
}

/** Descarga (si hace falta) y cachea el diccionario de una version soportada. */
export async function loadVersion(version: string): Promise<void> {
  if (cache.has(version)) return;
  const loader = LOADERS[version];
  if (!loader) {
    throw new Error(`La version HL7 "${version}" no esta soportada por el diccionario.`);
  }
  const mod = await loader();
  // Interop CJS: segun el empaquetador, el objeto puede venir en `default` o plano.
  cache.set(version, (mod.default ?? mod) as VersionDef);
}

function getDefinitions(version: string): VersionDef | undefined {
  return cache.get(version);
}

export function getSegmentDef(version: string, segment: string): SegmentDef | undefined {
  return getDefinitions(version)?.segments?.[segment];
}

/**
 * Busca la definicion de estructura del mensaje probando variantes:
 * structureId directo (ADT_A01), luego TIPO_EVENTO, luego solo TIPO.
 */
export function getMessageDef(
  version: string,
  structureId: string,
  messageType: string,
  triggerEvent: string,
): MessageDef | undefined {
  const messages = getDefinitions(version)?.messages;
  if (!messages) return undefined;
  const candidates = [
    structureId,
    messageType && triggerEvent ? `${messageType}_${triggerEvent}` : '',
    messageType,
  ].filter(Boolean);
  for (const key of candidates) {
    if (messages[key]) return messages[key];
  }
  return undefined;
}
