import { useCallback, useEffect, useMemo, useState } from 'react';
import { Building2, Maximize2, Minimize2, ShieldAlert, Printer, KeyRound } from 'lucide-react';
import type { MealRecord, MealsResponse, SchoolInfo, SchoolSearchResponse } from './types/meal.ts';
import { ALLERGEN_LABELS } from './types/meal.ts';
import {
  addDaysYmd,
  formatShortDate,
  getKstTodayYmd,
  getSchoolWeekDays,
  getTomorrowYmd,
} from './utils/date.ts';
import { NextDayMealWidget } from './components/NextDayMealWidget.tsx';
import { SchoolSearchModal } from './components/SchoolSearchModal.tsx';
import { AllergyModal } from './components/AllergyModal.tsx';

const STORAGE_SCHOOL_KEY = 'mint_meal_selected_school_v1';
const STORAGE_ALLERGENS_KEY = 'mint_meal_allergens_v1';

const FALLBACK_DEFAULT_SCHOOL: SchoolInfo = {
  atptCode: 'B10',
  officeName: '서울특별시교육청',
  schoolCode: '7010083',
  schoolName: '서울고등학교',
  schoolType: '고등학교',
  address: '서울특별시 서초구 효령로 197',
};

function loadSavedSchool(): SchoolInfo | null {
  try {
    const raw = localStorage.getItem(STORAGE_SCHOOL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SchoolInfo;
    if (parsed && parsed.atptCode && parsed.schoolCode && parsed.schoolName) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function loadSavedAllergens(): number[] {
  try {
    const raw = localStorage.getItem(STORAGE_ALLERGENS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.filter((n): n is number => typeof n === 'number' && n >= 1 && n <= 19);
    }
    return [];
  } catch {
    return [];
  }
}

export default function App() {
  const todayYmd = useMemo(() => getKstTodayYmd(), []);
  const tomorrowYmd = useMemo(() => getTomorrowYmd(), []);

  const [school, setSchool] = useState<SchoolInfo>(() => loadSavedSchool() || FALLBACK_DEFAULT_SCHOOL);
  const [selectedYmd, setSelectedYmd] = useState<string>(tomorrowYmd);
  const [meals, setMeals] = useState<MealRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [apiKeyConfigured, setApiKeyConfigured] = useState<boolean>(true);

  const [selectedAllergens, setSelectedAllergens] = useState<number[]>(loadSavedAllergens);
  const [isSchoolModalOpen, setIsSchoolModalOpen] = useState(false);
  const [isAllergyModalOpen, setIsAllergyModalOpen] = useState(false);
  const [boardMode, setBoardMode] = useState(false);

  // Verify default school against live NEIS search on first launch when nothing is stored
  useEffect(() => {
    const saved = loadSavedSchool();
    if (saved) return;

    let cancelled = false;
    fetch('/api/school/search?q=' + encodeURIComponent('서울고등학교'))
      .then((res) => res.json())
      .then((data: SchoolSearchResponse) => {
        if (cancelled) return;
        setApiKeyConfigured(data.apiKeyConfigured);
        const match = data.schools?.find((s) => s.schoolName === '서울고등학교') || data.schools?.[0];
        if (match) {
          setSchool(match);
        }
      })
      .catch(() => {
        // Keep fallback school info quietly
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const weekDays = useMemo(() => getSchoolWeekDays(selectedYmd), [selectedYmd]);

  const fetchMeals = useCallback(async (targetSchool: SchoolInfo, anchorYmd: string) => {
    setLoading(true);
    setErrorMsg(null);

    const anchorWeek = getSchoolWeekDays(anchorYmd);
    const weekStart = anchorWeek[0];
    const rangeStart = weekStart < anchorYmd ? weekStart : anchorYmd;
    const rangeEndCandidate = addDaysYmd(anchorYmd, 10);
    const weekEnd = anchorWeek[anchorWeek.length - 1];
    const rangeEnd = weekEnd > rangeEndCandidate ? weekEnd : rangeEndCandidate;

    try {
      const rangeParams = new URLSearchParams({
        atptCode: targetSchool.atptCode,
        schoolCode: targetSchool.schoolCode,
        fromDate: rangeStart,
        toDate: rangeEnd,
      });

      const rangeRes = await fetch(`/api/meals?${rangeParams.toString()}`);
      const rangeData = (await rangeRes.json()) as MealsResponse;
      setApiKeyConfigured(rangeData.apiKeyConfigured);

      if (!rangeRes.ok) {
        setMeals([]);
        setErrorMsg(rangeData.notice || '급식 데이터를 불러오는 중 문제가 발생했습니다.');
        return;
      }

      let combinedMeals = rangeData.meals || [];

      // Without NEIS_API_KEY, NEIS caps range responses at 5 rows.
      // Ensure the target date (and upcoming days) are always fetched directly too.
      if (!rangeData.apiKeyConfigured) {
        const exactParams = new URLSearchParams({
          atptCode: targetSchool.atptCode,
          schoolCode: targetSchool.schoolCode,
          fromDate: anchorYmd,
          toDate: addDaysYmd(anchorYmd, 4),
        });
        const exactRes = await fetch(`/api/meals?${exactParams.toString()}`);
        if (exactRes.ok) {
          const exactData = (await exactRes.json()) as MealsResponse;
          const map = new Map<string, MealRecord>();
          for (const item of [...combinedMeals, ...(exactData.meals || [])]) {
            map.set(`${item.date}-${item.mealCode}`, item);
          }
          combinedMeals = Array.from(map.values()).sort((a, b) =>
            a.date !== b.date ? a.date.localeCompare(b.date) : a.mealCode.localeCompare(b.mealCode),
          );
        }
      }

      setMeals(combinedMeals);
    } catch {
      setMeals([]);
      setErrorMsg('서버와 통신하지 못했습니다. 네트워크 연결을 확인해 주세요.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchMeals(school, selectedYmd);
  }, [school, selectedYmd, fetchMeals]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        // Keep boardMode controllable cleanly even if user exits native fullscreen with Esc
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && boardMode && !isSchoolModalOpen && !isAllergyModalOpen) {
        setBoardMode(false);
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      window.removeEventListener('keydown', handleKey);
    };
  }, [boardMode, isSchoolModalOpen, isAllergyModalOpen]);

  function handleSelectSchool(nextSchool: SchoolInfo) {
    setSchool(nextSchool);
    try {
      localStorage.setItem(STORAGE_SCHOOL_KEY, JSON.stringify(nextSchool));
    } catch {
      // Ignore storage quota issues
    }
  }

  function handleToggleAllergen(code: number) {
    setSelectedAllergens((prev) => {
      const next = prev.includes(code)
        ? prev.filter((item) => item !== code)
        : [...prev, code].sort((a, b) => a - b);
      try {
        localStorage.setItem(STORAGE_ALLERGENS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  function handleResetAllergens() {
    setSelectedAllergens([]);
    try {
      localStorage.removeItem(STORAGE_ALLERGENS_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  async function toggleBoardMode() {
    const nextState = !boardMode;
    setBoardMode(nextState);
    try {
      if (nextState && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      } else if (!nextState && document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Safe fallback inside iframe where native fullscreen may be restricted
    }
  }

  const mealsForSelectedDate = useMemo(
    () => meals.filter((m) => m.date === selectedYmd),
    [meals, selectedYmd],
  );

  const nextAvailableMealDate = useMemo(() => {
    const upcoming = meals.find((m) => m.date > selectedYmd);
    return upcoming ? upcoming.date : null;
  }, [meals, selectedYmd]);

  return (
    <div className="min-h-screen text-[#0B3A2D]">
      <div
        className={`mx-auto w-full px-4 sm:px-8 ${
          boardMode ? 'max-w-6xl py-6 sm:py-10' : 'max-w-5xl py-6 sm:py-10'
        }`}
      >
        {/* Top School Header — School Name at the Very Top */}
        <header className="flex flex-col gap-4 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-medium text-[#366A5B]">
              {school.officeName} · {school.schoolType || '학교 급식 게시판'}
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-[#072E23] sm:text-4xl text-balance">
              {school.schoolName}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print shrink-0">
            {!boardMode && (
              <>
                <button
                  type="button"
                  onClick={() => setIsSchoolModalOpen(true)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#B2E2D0] bg-white px-4 text-sm font-semibold text-[#0B3A2D] transition-colors hover:bg-[#F2FBF7] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D9488]"
                >
                  <Building2 className="h-4 w-4 text-[#0D9488]" aria-hidden="true" />
                  학교 변경
                </button>
                <button
                  type="button"
                  onClick={() => setIsAllergyModalOpen(true)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#B2E2D0] bg-white px-4 text-sm font-semibold text-[#0B3A2D] transition-colors hover:bg-[#F2FBF7] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D9488]"
                >
                  <ShieldAlert className="h-4 w-4 text-[#D97706]" aria-hidden="true" />
                  알레르기 설정
                  {selectedAllergens.length > 0 && (
                    <span className="font-mono text-xs text-[#B45309] tabular-nums">
                      ({selectedAllergens.length})
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#B2E2D0] bg-white px-3.5 text-sm font-semibold text-[#0B3A2D] transition-colors hover:bg-[#F2FBF7] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D9488]"
                  title="학교 게시판 출력용 인쇄"
                >
                  <Printer className="h-4 w-4 text-[#366A5B]" aria-hidden="true" />
                  인쇄
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => void toggleBoardMode()}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#0D9488] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0B7C72] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D9488]"
            >
              {boardMode ? (
                <>
                  <Minimize2 className="h-4 w-4" aria-hidden="true" />
                  게시 모드 종료
                </>
              ) : (
                <>
                  <Maximize2 className="h-4 w-4" aria-hidden="true" />
                  게시 모드
                </>
              )}
            </button>
          </div>
        </header>

        {/* Admin Notice when NEIS_API_KEY is not yet configured in Secrets */}
        {!apiKeyConfigured && !boardMode && (
          <div
            className="mb-6 flex items-start gap-3 rounded-2xl border border-[#B7E3D2] bg-white/85 px-5 py-3.5 text-sm text-[#17483A] no-print"
            role="status"
          >
            <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488]" aria-hidden="true" />
            <p className="leading-relaxed">
              현재 <span className="font-mono font-semibold">NEIS_API_KEY</span> 환경 변수가 설정되지 않아 기본 조회 모드로 실행 중입니다. AI Studio의{' '}
              <strong className="font-semibold text-[#0A362A]">Secrets</strong> 설정에{' '}
              <span className="font-mono font-semibold">NEIS_API_KEY</span>를 등록하면 나이스(NEIS) 전체 급식 데이터를 제한 없이 불러옵니다.
            </p>
          </div>
        )}

        {/* Primary Hero Widget: Next Day's Meal Card */}
        <main>
          <NextDayMealWidget
            selectedYmd={selectedYmd}
            todayYmd={todayYmd}
            tomorrowYmd={tomorrowYmd}
            mealsForDate={mealsForSelectedDate}
            nextAvailableMealDate={nextAvailableMealDate}
            selectedAllergens={selectedAllergens}
            loading={loading}
            errorMsg={errorMsg}
            boardMode={boardMode}
            onPrevDay={() => setSelectedYmd((prev) => addDaysYmd(prev, -1))}
            onNextDay={() => setSelectedYmd((prev) => addDaysYmd(prev, 1))}
            onJumpToDate={(ymd) => setSelectedYmd(ymd)}
            onRetry={() => void fetchMeals(school, selectedYmd)}
          />

          {/* Weekly Meal Preview Strip */}
          <section className="mt-6 no-print" aria-label="주간 급식 미리보기">
            <div className="mb-3 flex items-center justify-between gap-4 px-1">
              <h2 className="text-base font-bold text-[#0A362A]">주간 급식 한눈에 보기</h2>
              <span className="text-xs text-[#3E6B5D] tabular-nums">
                {formatShortDate(weekDays[0])} — {formatShortDate(weekDays[4])}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
              {weekDays.map((ymd) => {
                const dayMeals = meals.filter((m) => m.date === ymd);
                const lunch = dayMeals.find((m) => m.mealCode === '2') || dayMeals[0];
                const isSelected = ymd === selectedYmd;
                const isTomorrowCard = ymd === tomorrowYmd;

                return (
                  <button
                    key={ymd}
                    type="button"
                    onClick={() => setSelectedYmd(ymd)}
                    className={`flex flex-col items-start justify-between rounded-2xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D9488] ${
                      isSelected
                        ? 'border-[#0D9488] bg-white shadow-[0_8px_24px_-12px_rgba(13,148,136,0.28)]'
                        : 'border-[#C5E9DA] bg-white/80 hover:border-[#8FD4BB] hover:bg-white'
                    }`}
                  >
                    <div className="w-full">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[#0A362A] tabular-nums">
                          {formatShortDate(ymd)}
                        </span>
                        {isTomorrowCard && (
                          <span className="text-xs font-bold text-[#0D9488]">내일</span>
                        )}
                      </div>

                      {lunch ? (
                        <ul className="mt-2.5 space-y-1 text-xs leading-snug text-[#275346]">
                          {lunch.dishes.slice(0, 4).map((dish, i) => (
                            <li key={`${ymd}-${i}`} className="truncate">
                              {dish.name}
                            </li>
                          ))}
                          {lunch.dishes.length > 4 && (
                            <li className="text-[#568275]">외 {lunch.dishes.length - 4}개</li>
                          )}
                        </ul>
                      ) : (
                        <p className="mt-3 text-xs text-[#5E887B]">급식 없음</p>
                      )}
                    </div>

                    {lunch?.calories && (
                      <p className="mt-3 w-full border-t border-[#ECF7F2] pt-2 font-mono text-[11px] text-[#4D776A] tabular-nums">
                        {lunch.calories}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        </main>

        {/* Quiet Allergen Guide Footer */}
        <footer className="mt-8 border-t border-[#C4E7D9] pt-5 text-xs leading-relaxed text-[#3B685B]">
          <p className="font-semibold text-[#0A362A]">알레르기 유발 식품 번호 안내</p>
          <p className="mt-1 tabular-nums">
            {Object.entries(ALLERGEN_LABELS)
              .map(([code, label]) => `${code}.${label}`)
              .join(' · ')}
          </p>
        </footer>
      </div>

      <SchoolSearchModal
        isOpen={isSchoolModalOpen}
        currentSchool={school}
        onClose={() => setIsSchoolModalOpen(false)}
        onSelectSchool={handleSelectSchool}
      />

      <AllergyModal
        isOpen={isAllergyModalOpen}
        selectedAllergens={selectedAllergens}
        onToggleAllergen={handleToggleAllergen}
        onResetAllergens={handleResetAllergens}
        onClose={() => setIsAllergyModalOpen(false)}
      />
    </div>
  );
}
