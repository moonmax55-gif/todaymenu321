import { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
  AlertTriangle,
  Flame,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import type { MealRecord } from '../types/meal.ts';
import { ALLERGEN_LABELS } from '../types/meal.ts';
import { formatKoreanDate, formatShortDate, getRelativeBadgeText } from '../utils/date.ts';
import { CuteIllustration } from './CuteIllustration.tsx';

interface NextDayMealWidgetProps {
  selectedYmd: string;
  todayYmd: string;
  tomorrowYmd: string;
  mealsForDate: MealRecord[];
  nextAvailableMealDate: string | null;
  selectedAllergens: number[];
  loading: boolean;
  errorMsg: string | null;
  boardMode: boolean;
  onPrevDay: () => void;
  onNextDay: () => void;
  onJumpToDate: (ymd: string) => void;
  onRetry: () => void;
}

export function NextDayMealWidget({
  selectedYmd,
  todayYmd,
  tomorrowYmd,
  mealsForDate,
  nextAvailableMealDate,
  selectedAllergens,
  loading,
  errorMsg,
  boardMode,
  onPrevDay,
  onNextDay,
  onJumpToDate,
  onRetry,
}: NextDayMealWidgetProps) {
  const [preferredMealCode, setPreferredMealCode] = useState<string>('2');
  const [detailTab, setDetailTab] = useState<'menu' | 'info'>('menu');

  const activeMeal =
    mealsForDate.find((m) => m.mealCode === preferredMealCode) ||
    mealsForDate.find((m) => m.mealCode === '2') ||
    mealsForDate[0] ||
    null;

  const isTomorrow = selectedYmd === tomorrowYmd;
  const headingLabel = getRelativeBadgeText(selectedYmd, todayYmd, tomorrowYmd);
  const formattedDate = formatKoreanDate(selectedYmd);

  return (
    <section
      aria-label="급식 정보 카드 위젯"
      className="w-full rounded-3xl border border-[#BBE6D6] bg-white shadow-[0_20px_48px_-18px_rgba(11,58,45,0.14)] overflow-hidden"
    >
      {/* Widget Top Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5F4EE] bg-[#F8FCFA] px-6 py-4 sm:px-8">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0D9488]">
            <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="tabular-nums">{formattedDate}</span>
            {activeMeal?.calories && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{activeMeal.calories}</span>
              </>
            )}
          </div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#0A362A] sm:text-3xl text-balance">
            {headingLabel}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          {!isTomorrow && (
            <button
              type="button"
              onClick={() => onJumpToDate(tomorrowYmd)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#E3F7EF] px-3.5 text-sm font-semibold text-[#0B5C47] transition-colors hover:bg-[#CBEFE1] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D9488]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              내일로 돌아가기
            </button>
          )}

          <div className="flex items-center gap-1 rounded-xl border border-[#D4EDE3] bg-white p-1">
            <button
              type="button"
              onClick={onPrevDay}
              aria-label="이전 날짜 급식 보기"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#2C5B4D] transition-colors hover:bg-[#ECF9F3] hover:text-[#0A362A] focus-visible:outline-2 focus-visible:outline-[#0D9488]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onJumpToDate(tomorrowYmd)}
              className={`h-8 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isTomorrow
                  ? 'bg-[#0D9488] text-white'
                  : 'text-[#2C5B4D] hover:bg-[#ECF9F3] hover:text-[#0A362A]'
              }`}
            >
              내일
            </button>
            <button
              type="button"
              onClick={onNextDay}
              aria-label="다음 날짜 급식 보기"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#2C5B4D] transition-colors hover:bg-[#ECF9F3] hover:text-[#0A362A] focus-visible:outline-2 focus-visible:outline-[#0D9488]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Widget Body */}
      <div className="p-6 sm:p-8">
        {loading ? (
          <div className="grid gap-8 lg:grid-cols-[320px_1fr] items-stretch" aria-busy="true">
            <div className="aspect-square w-full animate-pulse rounded-2xl bg-[#E8F6F0]" />
            <div className="flex flex-col justify-between gap-4 py-2">
              <div className="space-y-3">
                <div className="h-7 w-40 animate-pulse rounded-lg bg-[#E8F6F0]" />
                <div className="h-6 w-3/4 animate-pulse rounded-lg bg-[#EFF9F5]" />
                <div className="h-6 w-2/3 animate-pulse rounded-lg bg-[#EFF9F5]" />
                <div className="h-6 w-4/5 animate-pulse rounded-lg bg-[#EFF9F5]" />
                <div className="h-6 w-1/2 animate-pulse rounded-lg bg-[#EFF9F5]" />
                <div className="h-6 w-3/5 animate-pulse rounded-lg bg-[#EFF9F5]" />
              </div>
              <div className="h-10 w-full animate-pulse rounded-xl bg-[#EFF9F5]" />
            </div>
          </div>
        ) : errorMsg ? (
          <div className="grid gap-8 lg:grid-cols-[280px_1fr] items-center">
            <div className="overflow-hidden rounded-2xl border border-[#DCEFE7]">
              <CuteIllustration kind="rest" className="aspect-square w-full" />
            </div>
            <div className="space-y-4">
              <h3 className="text-xl font-bold text-[#0A362A]">급식 정보를 불러오지 못했습니다</h3>
              <p className="text-base leading-relaxed text-[#3E685C]">{errorMsg}</p>
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#0D9488] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#0B7C72] whitespace-nowrap"
              >
                다시 불러오기
              </button>
            </div>
          </div>
        ) : !activeMeal ? (
          <div className="grid gap-8 lg:grid-cols-[300px_1fr] items-center">
            <div className="overflow-hidden rounded-2xl border border-[#DCEFE7] bg-[#F5FBF8]">
              <CuteIllustration kind="rest" className="aspect-square w-full" />
            </div>
            <div className="space-y-4">
              <p className="text-sm font-medium text-[#4D776A]">급식 일정 안내</p>
              <h3 className="text-2xl font-bold text-[#0A362A] text-balance">
                {isTomorrow
                  ? '내일은 급식이 없는 날이에요'
                  : `${formatShortDate(selectedYmd)}에는 등록된 급식이 없습니다`}
              </h3>
              <p className="max-w-xl text-base leading-relaxed text-[#3E685C]">
                주말이나 공휴일, 방학, 재량휴업일에는 급식이 제공되지 않습니다.
                {nextAvailableMealDate
                  ? ` 가장 가까운 다음 급식일은 ${formatKoreanDate(nextAvailableMealDate)}입니다.`
                  : ' 위 날짜 화살표를 눌러 다른 날짜의 식단을 확인해 보세요.'}
              </p>
              {nextAvailableMealDate && (
                <div className="pt-1 no-print">
                  <button
                    type="button"
                    onClick={() => onJumpToDate(nextAvailableMealDate)}
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#0D9488] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#0B7C72] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D9488]"
                  >
                    <span>다음 급식일 보기 ({formatShortDate(nextAvailableMealDate)})</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[320px_1fr] items-stretch">
            {/* Left Visual Column */}
            <div className="flex flex-col justify-between gap-5">
              <div className="overflow-hidden rounded-2xl border border-[#DCEFE7] bg-[#F4FBF8]">
                <CuteIllustration
                  kind={detailTab === 'info' ? 'tray' : 'mascot'}
                  className={detailTab === 'info' ? 'aspect-[4/3] w-full' : 'aspect-square w-full'}
                />
              </div>

              <div className="border-t border-[#E6F4EE] pt-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-[#4D776A]">식사 구분</span>
                  <span className="text-sm font-bold text-[#0A362A]">{activeMeal.mealName}</span>
                </div>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-[#4D776A]">총 열량</span>
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0D9488] tabular-nums">
                    <Flame className="h-4 w-4" aria-hidden="true" />
                    {activeMeal.calories || '정보 없음'}
                  </span>
                </div>
              </div>
            </div>

            {/* Right Menu & Details Column */}
            <div className="flex min-w-0 flex-col justify-between">
              <div>
                {/* Meal Switcher & Detail Toggle */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6F4EE] pb-4">
                  <div
                    className="flex items-center gap-1 rounded-xl bg-[#EDF9F4] p-1"
                    role="tablist"
                    aria-label="식사 시간 선택"
                  >
                    {mealsForDate.map((meal) => {
                      const active = meal.mealCode === activeMeal.mealCode;
                      return (
                        <button
                          key={meal.mealCode}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setPreferredMealCode(meal.mealCode)}
                          className={`h-9 rounded-lg px-4 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            active
                              ? 'bg-white text-[#0A362A] shadow-xs'
                              : 'text-[#3F6B5D] hover:text-[#0A362A]'
                          }`}
                        >
                          {meal.mealName}
                        </button>
                      );
                    })}
                  </div>

                  <div
                    className="flex items-center gap-1 rounded-xl bg-[#EDF9F4] p-1 no-print"
                    role="tablist"
                    aria-label="상세 보기 전환"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={detailTab === 'menu'}
                      onClick={() => setDetailTab('menu')}
                      className={`h-9 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        detailTab === 'menu'
                          ? 'bg-white text-[#0A362A] shadow-xs'
                          : 'text-[#3F6B5D] hover:text-[#0A362A]'
                      }`}
                    >
                      식단 메뉴
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={detailTab === 'info'}
                      onClick={() => setDetailTab('info')}
                      className={`h-9 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        detailTab === 'info'
                          ? 'bg-white text-[#0A362A] shadow-xs'
                          : 'text-[#3F6B5D] hover:text-[#0A362A]'
                      }`}
                    >
                      영양 · 원산지
                    </button>
                  </div>
                </div>

                {/* Dish List or Nutrition/Origin View */}
                {detailTab === 'menu' ? (
                  <ul className="mt-4 divide-y divide-[#EFF8F4]">
                    {activeMeal.dishes.map((dish, idx) => {
                      const matchedAllergens = dish.allergens.filter((code) =>
                        selectedAllergens.includes(code),
                      );
                      const hasWarning = matchedAllergens.length > 0;

                      return (
                        <li
                          key={`${dish.name}-${idx}`}
                          className={`flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 transition-colors ${
                            hasWarning ? 'rounded-xl bg-[#FEF3C7]/70 px-3 -mx-3' : ''
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`font-mono text-xs tabular-nums ${
                                hasWarning ? 'text-[#B45309]' : 'text-[#5A877A]'
                              }`}
                            >
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            <span
                              className={`font-semibold tracking-tight ${
                                boardMode ? 'text-xl sm:text-2xl' : 'text-lg sm:text-xl'
                              } ${hasWarning ? 'text-[#78350F]' : 'text-[#0B3A2D]'}`}
                            >
                              {dish.name}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {hasWarning && (
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#B45309] whitespace-nowrap">
                                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                                주의 ({matchedAllergens.map((c) => ALLERGEN_LABELS[c]).join(', ')})
                              </span>
                            )}
                            {dish.allergens.length > 0 && (
                              <span
                                className="font-mono text-xs text-[#5E887B] tabular-nums"
                                title={dish.allergens
                                  .map((c) => `${c}.${ALLERGEN_LABELS[c] || ''}`)
                                  .join(', ')}
                              >
                                ({dish.allergens.join('.')})
                              </span>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className="mt-5 space-y-6">
                    <div>
                      <h3 className="text-sm font-bold text-[#0A362A]">영양 정보</h3>
                      {activeMeal.nutrition.length > 0 ? (
                        <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2.5 sm:grid-cols-3">
                          {activeMeal.nutrition.map((item) => (
                            <div
                              key={item.label}
                              className="flex items-baseline justify-between gap-2 border-b border-[#EFF8F4] pb-1.5"
                            >
                              <dt className="text-xs text-[#4D776A]">{item.label}</dt>
                              <dd className="font-mono text-xs font-semibold text-[#0A362A] tabular-nums">
                                {item.value}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      ) : (
                        <p className="mt-2 text-sm text-[#4D776A]">등록된 영양 정보가 없습니다.</p>
                      )}
                    </div>

                    <div className="border-t border-[#E6F4EE] pt-4">
                      <h3 className="text-sm font-bold text-[#0A362A]">원산지 정보</h3>
                      {activeMeal.origins.length > 0 ? (
                        <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
                          {activeMeal.origins.slice(0, 10).map((item, i) => (
                            <div
                              key={`${item.ingredient}-${i}`}
                              className="flex items-baseline justify-between gap-2 border-b border-[#EFF8F4] pb-1.5"
                            >
                              <dt className="text-xs text-[#4D776A] truncate">{item.ingredient}</dt>
                              <dd className="text-xs font-semibold text-[#0A362A] shrink-0">
                                {item.origin}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      ) : (
                        <p className="mt-2 text-sm text-[#4D776A]">등록된 원산지 정보가 없습니다.</p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Helpful Footer Hint inside Widget */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#E6F4EE] pt-4 text-xs text-[#4D776A]">
                <span>메뉴 옆 괄호 안 숫자는 알레르기 유발 식품 번호입니다.</span>
                {selectedAllergens.length > 0 && (
                  <span className="font-medium text-[#92400E]">
                    강조 중: {selectedAllergens.map((c) => ALLERGEN_LABELS[c]).join(' · ')}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
