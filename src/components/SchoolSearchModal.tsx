import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Search, X, MapPin, Check } from 'lucide-react';
import type { SchoolInfo, SchoolSearchResponse } from '../types/meal.ts';

interface SchoolSearchModalProps {
  isOpen: boolean;
  currentSchool: SchoolInfo | null;
  onClose: () => void;
  onSelectSchool: (school: SchoolInfo) => void;
}

const QUICK_SEARCH_EXAMPLES = ['서울고등학교', '경기초등학교', '대전중학교', '부산고등학교'];

export function SchoolSearchModal({
  isOpen,
  currentSchool,
  onClose,
  onSelectSchool,
}: SchoolSearchModalProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SchoolInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
    return () => clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  async function runSearch(searchTerm: string) {
    const trimmed = searchTerm.trim();
    if (!trimmed) {
      setErrorMsg('학교 이름을 입력해 주세요.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setHasSearched(true);

    try {
      const res = await fetch(`/api/school/search?q=${encodeURIComponent(trimmed)}`);
      const data = (await res.json()) as SchoolSearchResponse;
      if (!res.ok && data.notice) {
        setErrorMsg(data.notice);
        setResults([]);
        return;
      }
      setResults(data.schools || []);
      if (data.notice && (!data.schools || data.schools.length === 0)) {
        setErrorMsg(data.notice);
      }
    } catch {
      setErrorMsg('학교 검색 중 네트워크 오류가 발생했습니다.');
      setResults([]);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void runSearch(query);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#06291F]/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="school-search-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-3xl border border-[#BFE6D7] bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-[#E6F4EE] pb-4">
          <div>
            <h2 id="school-search-title" className="text-xl font-bold text-[#0A362A]">
              학교 선택하기
            </h2>
            <p className="mt-1 text-sm text-[#4D776A]">
              나이스(NEIS)에 등록된 전국 초·중·고·특수학교를 검색할 수 있습니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#4D776A] transition-colors hover:bg-[#ECF9F3] hover:text-[#0A362A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D9488]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 flex gap-2">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#4D776A]"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="예: 서울고등학교, 해오름초등학교"
              className="h-11 w-full rounded-xl border border-[#BFE6D7] bg-[#F7FCFA] pr-4 pl-10 text-sm text-[#0A362A] placeholder:text-[#6E978B] focus:border-[#0D9488] focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="h-11 shrink-0 rounded-xl bg-[#0D9488] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#0B7C72] disabled:opacity-60 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D9488]"
          >
            {loading ? '검색 중...' : '검색'}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#4D776A]">
          <span>빠른 검색:</span>
          {QUICK_SEARCH_EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => {
                setQuery(example);
                void runSearch(example);
              }}
              className="rounded-lg bg-[#EDF9F4] px-2.5 py-1 font-medium text-[#0F5241] transition-colors hover:bg-[#D8F3E8] whitespace-nowrap"
            >
              {example}
            </button>
          ))}
        </div>

        <div className="mt-5 max-h-72 overflow-y-auto border-t border-[#E6F4EE] pt-4">
          {errorMsg && (
            <p className="rounded-xl bg-[#FFF7ED] px-4 py-3 text-sm text-[#9A3412]" role="status">
              {errorMsg}
            </p>
          )}

          {!loading && !errorMsg && results.length === 0 && (
            <div className="py-8 text-center text-sm text-[#4D776A]">
              {hasSearched
                ? '검색된 학교가 없습니다. 학교 이름 일부로 다시 검색해 보세요.'
                : '학교 이름을 입력하고 검색 버튼을 눌러 주세요.'}
            </div>
          )}

          {results.length > 0 && (
            <ul className="divide-y divide-[#EAF6F1]">
              {results.map((school) => {
                const isSelected =
                  currentSchool?.schoolCode === school.schoolCode &&
                  currentSchool?.atptCode === school.atptCode;

                return (
                  <li key={`${school.atptCode}-${school.schoolCode}`}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSchool(school);
                        onClose();
                      }}
                      className="flex w-full items-center justify-between gap-4 rounded-xl px-3 py-3 text-left transition-colors hover:bg-[#EFFAF5] focus-visible:outline-2 focus-visible:outline-[#0D9488]"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-base font-semibold text-[#0A362A]">
                            {school.schoolName}
                          </span>
                          <span className="shrink-0 text-xs text-[#4D776A]">
                            · {school.schoolType}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 text-xs text-[#4D776A]">
                          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">
                            {school.officeName} · {school.address || '주소 정보 없음'}
                          </span>
                        </div>
                      </div>
                      {isSelected ? (
                        <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-[#0D9488] whitespace-nowrap">
                          <Check className="h-4 w-4" aria-hidden="true" />
                          선택됨
                        </span>
                      ) : (
                        <span className="shrink-0 text-xs font-semibold text-[#0D9488] whitespace-nowrap">
                          선택
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
