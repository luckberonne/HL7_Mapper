// Declaracion para los modulos por version de `hl7-dictionary` (CommonJS sin tipos).
// La forma real se tipa en dictionary.ts (VersionDef).
declare module 'hl7-dictionary/lib/*' {
  const def: {
    fields: Record<string, unknown>;
    segments: Record<string, unknown>;
    messages: Record<string, unknown>;
  };
  export default def;
}
