import { useEffect } from 'react';
import { X, Check, RotateCcw } from 'lucide-react';
import { ALLERGEN_LABELS } from '../types/meal.ts';

interface AllergyModalProps {
  isOpen: boolean;
  selectedAllergens: number[];
  onToggleAllergen: (code: number) => void;
  onResetAllergens: () => void;
  onClose: () => void;
}

export function AllergyModal({
  isOpen,
  selectedAllergens,
  onToggleAllergen,
  onResetAllergens,
  onClose,
}: AllergyModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const entries = Object.entries(ALLERGEN_LABELS).map(([code, label]) => ({
    code: Number(code),
    label,
  }));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#06291F]/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="allergy-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-3xl border border-[#BFE6D7] bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-[#E6F4EE] pb-4">
          <div>
            <h2 id="allergy-modal-title" className="text-xl font-bold text-[#0A362A]">
              알레르기 강조 표시 설정
            </h2>
            <p className="mt-1 text-sm text-[#4D776A]">
              유의해야 할 알레르기 식품을 선택하면 식단 카드에서 주의 표시로 강조됩니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#4D776A] transition-colors hover:bg-[#ECF9F3] hover:text-[#0A362A]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {entries.map(({ code, label }) => {
            const active = selectedAllergens.includes(code);
            return (
              <button
                key={code}
                type="button"
                onClick={() => onToggleAllergen(code)}
                aria-pressed={active}
                className={`flex h-11 items-center justify-between gap-2 rounded-xl border px-3 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#D97706] bg-[#FEF3C7] text-[#92400E]'
                    : 'border-[#DCEFE7] bg-[#F7FCFA] text-[#1A473A] hover:border-[#9ADAC3] hover:bg-[#EDF9F4]'
                }`}
              >
                <span className="truncate">
                  <span className="mr-1.5 font-mono text-xs tabular-nums opacity-75">{code}.</span>
                  {label}
                </span>
                {active && <Check className="h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        <div className="mt-6 flex items-center justify-between gap-3 border-t border-[#E6F4EE] pt-4">
          <button
            type="button"
            onClick={onResetAllergens}
            disabled={selectedAllergens.length === 0}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-[#4D776A] transition-colors hover:bg-[#ECF9F3] hover:text-[#0A362A] disabled:opacity-40 whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            선택 초기화
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-xl bg-[#0D9488] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#0B7C72] whitespace-nowrap"
          >
            완료
          </button>
        </div>
      </div>
    </div>
  );
}
