/**
 * Petite visite guidée (V6.3) : à la première connexion d'un joueur sur ce téléphone, une fenêtre
 * présente les 5 onglets et le menu de l'avatar. « Revoir la visite » dans le menu du compte.
 */
import { useState } from 'react';
import { shouldShowTour, tourKey, tourSteps } from '../lib/tour.ts';
import { Button, Sheet } from './ui.tsx';

function readSeen(playerId: string): string | null {
  try {
    return localStorage.getItem(tourKey(playerId));
  } catch {
    return 'indisponible';
  }
}

export function markTourSeen(playerId: string): void {
  try {
    localStorage.setItem(tourKey(playerId), new Date().toISOString());
  } catch {
    /* stockage interdit : la visite reviendra, sans gravité */
  }
}

export function useFirstTour(playerId: string): [boolean, (open: boolean) => void] {
  const [open, setOpen] = useState(() => shouldShowTour(readSeen(playerId)));
  return [open, setOpen];
}

export function TourSheet({ playerId, onClose }: { playerId: string; onClose: () => void }) {
  const steps = tourSteps();
  const [i, setI] = useState(0);
  const step = steps[i]!;
  const last = i === steps.length - 1;
  const close = () => {
    markTourSeen(playerId);
    onClose();
  };
  return (
    <Sheet
      open
      onClose={close}
      title={`${step.emoji} ${step.title}`}
      footer={
        <div className="flex gap-2">
          {i > 0 && (
            <Button variant="secondary" className="flex-1" onClick={() => setI(i - 1)}>
              ‹ Avant
            </Button>
          )}
          <Button className="flex-1" onClick={() => (last ? close() : setI(i + 1))}>
            {last ? "C'est parti !" : 'Suivant ›'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 pb-4" data-testid="tour">
        <p className="text-base leading-relaxed text-ink">{step.text}</p>
        <div className="flex justify-center gap-1.5" aria-label={`Étape ${i + 1} sur ${steps.length}`}>
          {steps.map((s, k) => (
            <span key={s.key} className={k === i ? 'h-2 w-5 rounded-full bg-wood-600' : 'h-2 w-2 rounded-full bg-parchment-300'} />
          ))}
        </div>
        {!last && (
          <button onClick={close} className="mx-auto block min-h-9 text-sm text-ink-soft underline">
            Passer la visite
          </button>
        )}
      </div>
    </Sheet>
  );
}
