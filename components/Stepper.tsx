// Indicateur « Étape X sur 4 » (même principe que les écrans de création de compte des plateformes de menu).
export default function Stepper({ step, total = 4 }: { step: number; total?: number }) {
  return (
    <div className="mb-6 flex flex-col items-center gap-2" aria-label={`Étape ${step} sur ${total}`}>
      <div className="flex items-center">
        {Array.from({ length: total }, (_, i) => {
          const n = i + 1;
          const done = n < step, on = n === step;
          return (
            <div key={n} className="flex items-center">
              <span className={`block rounded-full ${on ? "h-4 w-4 bg-[#0f7a55] ring-4 ring-[#0f7a55]/25" : done ? "h-3 w-3 bg-[#0f7a55]" : "h-3 w-3 bg-[#d6e2dc]"}`} />
              {n < total && <span className={`mx-1 block h-0.5 w-10 ${done ? "bg-[#0f7a55]" : "bg-[#d6e2dc]"}`} />}
            </div>
          );
        })}
      </div>
      <span className="text-sm font-medium">Étape {step} sur {total}</span>
    </div>
  );
}
