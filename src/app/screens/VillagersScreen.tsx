/**
 * Onglet Villageois (V7.8) : tous les résidents, leur poste, leur humeur, et les ordres gratuits
 * (prime, grâce, pilori, bannissement, exécution). Remplace « Résidents au travail » d'Économie.
 */
import { ResidentsAtWork } from '../components/ResidentsAtWork.tsx';

export function VillagersScreen() {
  return (
    <div className="space-y-3">
      <p className="px-1 text-sm text-ink-soft">
        Touchez un villageois : poste de travail, humeur, caractère, puis les ordres. Tout est gratuit en énergie ; les sanctions (pilori, bannissement, exécution) sont limitées à une par jour et par joueur, et laissent un écart à confesser.
      </p>
      <ResidentsAtWork />
    </div>
  );
}
