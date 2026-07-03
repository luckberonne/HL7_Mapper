import { defineConfig } from 'vite';

// hl7-dictionary es un paquete CommonJS; cada version se importa de forma
// perezosa (chunk separado), asi que se pre-empaquetan los subpaths por version.
const HL7_VERSIONS = ['2.1', '2.2', '2.3', '2.3.1', '2.4', '2.5', '2.5.1', '2.6', '2.7', '2.7.1'];

export default defineConfig({
  optimizeDeps: {
    include: HL7_VERSIONS.map((v) => `hl7-dictionary/lib/${v}/index.js`),
  },
  build: {
    // Los chunks grandes son los diccionarios por version, que se cargan
    // bajo demanda (no afectan la carga inicial).
    chunkSizeWarningLimit: 700,
  },
});
