// Selector compacto de la version del diccionario HL7 para la pagina principal.
// "Auto" usa la version declarada en MSH-12 (con fallback a la mas cercana);
// elegir una version concreta fuerza la validacion contra ella.

import { availableVersions } from '../hl7/dictionary';
import { setForcedVersion, state } from '../state';

function esc(v: string): string {
  return v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Monta el selector de version. `onChange` se invoca al cambiar la seleccion
 * para que la vista vuelva a analizar el mensaje actual.
 */
export function initVersionSelector(container: HTMLElement, onChange: () => void): void {
  const versions = [...availableVersions()].reverse(); // mas nuevas primero
  container.innerHTML = `
    <div class="selector-bar">
      <label class="selector-label">Version HL7
        <select id="version-select" title="Version del diccionario usada para validar">
          <option value="">Auto (MSH-12)</option>
          ${versions.map((v) => `<option value="${esc(v)}">${esc(v)}</option>`).join('')}
        </select>
      </label>
    </div>
  `;
  const select = container.querySelector<HTMLSelectElement>('#version-select')!;
  select.value = state.forcedVersion ?? '';
  if (select.value !== (state.forcedVersion ?? '')) {
    // La version persistida ya no existe en el diccionario: volver a auto.
    setForcedVersion(null);
  }
  select.addEventListener('change', () => {
    setForcedVersion(select.value || null);
    onChange();
  });
}
