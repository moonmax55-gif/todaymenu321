import type {
  MealDish,
  MealRecord,
  MealsResponse,
  NutritionItem,
  OriginItem,
  SchoolInfo,
  SchoolSearchResponse,
} from '../src/types/meal.ts';

const NEIS_BASE_URL = 'https://open.neis.go.kr/hub';

export function getNeisApiKey(): string {
  return (process.env.NEIS_API_KEY || '').trim();
}

function splitBreakLines(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/<br\s*\/?>/gi)
    .map((line) => line.trim())
    .filter(Boolean);
}

function parseDishes(rawDishText: string | undefined): MealDish[] {
  const lines = splitBreakLines(rawDishText);
  return lines.map((line) => {
    const match = line.match(/\(([0-9.\s]+)\)\s*$/);
    if (!match) {
      return {
        name: line.replace(/[*@#]+$/g, '').trim(),
        allergens: [],
        raw: line,
      };
    }

    const allergens = match[1]
      .split('.')
      .map((num) => Number.parseInt(num.trim(), 10))
      .filter((num) => Number.isInteger(num) && num >= 1 && num <= 19);

    const name = line
      .slice(0, match.index)
      .replace(/[*@#]+$/g, '')
      .trim();

    return {
      name: name || line,
      allergens: Array.from(new Set(allergens)),
      raw: line,
    };
  });
}

function parseNutrition(rawNutrition: string | undefined): NutritionItem[] {
  return splitBreakLines(rawNutrition).map((line) => {
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) {
      return { label: line, value: '' };
    }
    return {
      label: line.slice(0, colonIdx).trim(),
      value: line.slice(colonIdx + 1).trim(),
    };
  });
}

function parseOrigins(rawOrigins: string | undefined): OriginItem[] {
  return splitBreakLines(rawOrigins).map((line) => {
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) {
      return { ingredient: line, origin: '' };
    }
    return {
      ingredient: line.slice(0, colonIdx).trim(),
      origin: line.slice(colonIdx + 1).trim(),
    };
  });
}

async function fetchNeisJson(
  endpoint: 'schoolInfo' | 'mealServiceDietInfo',
  params: Record<string, string>,
): Promise<Record<string, unknown>> {
  const url = new URL(`${NEIS_BASE_URL}/${endpoint}`);
  const apiKey = getNeisApiKey();
  if (apiKey) {
    url.searchParams.set('KEY', apiKey);
    url.searchParams.set('pIndex', '1');
    url.searchParams.set('pSize', '100');
  }
  url.searchParams.set('Type', 'json');

  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch(url.toString(), {
      method: 'GET',
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`NEIS HTTP ${response.status}`);
    }

    return (await response.json()) as Record<string, unknown>;
  } finally {
    clearTimeout(timer);
  }
}

function extractNeisResult(data: Record<string, unknown>): { code: string; message: string } | null {
  const directResult = data.RESULT as { CODE?: string; MESSAGE?: string } | undefined;
  if (directResult?.CODE) {
    return {
      code: directResult.CODE,
      message: directResult.MESSAGE || '',
    };
  }
  return null;
}

function mapNeisErrorMessage(code: string, fallback: string): string {
  switch (code) {
    case 'ERROR-290':
      return '등록된 나이스(NEIS) API 키가 유효하지 않습니다. 환경 변수 설정에서 키를 확인해 주세요.';
    case 'ERROR-300':
    case 'ERROR-310':
      return '요청 파라미터 또는 나이스(NEIS) 서비스 경로를 확인해 주세요.';
    case 'ERROR-333':
    case 'ERROR-336':
    case 'ERROR-337':
      return '일일 API 호출 한도를 초과했습니다. 인증키 설정을 확인해 주세요.';
    case 'INFO-300':
      return '인증키가 제한된 상태입니다. NEIS_API_KEY를 등록하면 안정적으로 조회됩니다.';
    default:
      return fallback || '나이스(NEIS) 급식 정보를 불러오는 중 오류가 발생했습니다.';
  }
}

export async function searchSchools(
  rawQuery: string,
): Promise<{ status: number; body: SchoolSearchResponse }> {
  const query = rawQuery.trim();
  const apiKeyConfigured = Boolean(getNeisApiKey());

  if (!query || query.length > 50) {
    return {
      status: 400,
      body: {
        schools: [],
        apiKeyConfigured,
        notice: '검색할 학교 이름을 1자 이상 50자 이하로 입력해 주세요.',
      },
    };
  }

  try {
    const data = await fetchNeisJson('schoolInfo', { SCHUL_NM: query });
    const result = extractNeisResult(data);

    if (result) {
      if (result.code === 'INFO-200') {
        return {
          status: 200,
          body: {
            schools: [],
            apiKeyConfigured,
            notice: `'${query}'에 해당하는 학교를 찾지 못했습니다.`,
          },
        };
      }
      return {
        status: 502,
        body: {
          schools: [],
          apiKeyConfigured,
          notice: mapNeisErrorMessage(result.code, result.message),
        },
      };
    }

    const blocks = Array.isArray(data.schoolInfo) ? data.schoolInfo : [];
    const rowContainer = blocks.find(
      (item): item is { row: Array<Record<string, string>> } =>
        Boolean(item && typeof item === 'object' && 'row' in item && Array.isArray((item as { row?: unknown }).row)),
    );

    const rows = rowContainer?.row || [];
    const schools: SchoolInfo[] = rows.map((row) => ({
      atptCode: row.ATPT_OFCDC_SC_CODE || '',
      officeName: row.ATPT_OFCDC_SC_NM || '',
      schoolCode: row.SD_SCHUL_CODE || '',
      schoolName: row.SCHUL_NM || '',
      schoolType: row.SCHUL_KND_SC_NM || '',
      address: row.ORG_RDNMA || '',
    }));

    return {
      status: 200,
      body: {
        schools,
        apiKeyConfigured,
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('NEIS school search failed:', message);
    return {
      status: 502,
      body: {
        schools: [],
        apiKeyConfigured,
        notice: '나이스(NEIS) 서버와 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.',
      },
    };
  }
}

export async function getMealsByRange(params: {
  atptCode: string;
  schoolCode: string;
  fromDate: string;
  toDate: string;
}): Promise<{ status: number; body: MealsResponse }> {
  const atptCode = params.atptCode.trim();
  const schoolCode = params.schoolCode.trim();
  const fromDate = params.fromDate.trim();
  const toDate = params.toDate.trim();
  const apiKeyConfigured = Boolean(getNeisApiKey());

  if (!/^[A-Za-z0-9]{1,10}$/.test(atptCode) || !/^[0-9]{5,12}$/.test(schoolCode)) {
    return {
      status: 400,
      body: {
        meals: [],
        apiKeyConfigured,
        notice: '유효한 교육청 코드와 학교 코드가 필요합니다.',
      },
    };
  }

  if (!/^[0-9]{8}$/.test(fromDate) || !/^[0-9]{8}$/.test(toDate)) {
    return {
      status: 400,
      body: {
        meals: [],
        apiKeyConfigured,
        notice: '조회 날짜 형식이 올바르지 않습니다 (YYYYMMDD).',
      },
    };
  }

  try {
    const data = await fetchNeisJson('mealServiceDietInfo', {
      ATPT_OFCDC_SC_CODE: atptCode,
      SD_SCHUL_CODE: schoolCode,
      MLSV_FROM_YMD: fromDate,
      MLSV_TO_YMD: toDate,
    });

    const result = extractNeisResult(data);
    if (result) {
      if (result.code === 'INFO-200') {
        return {
          status: 200,
          body: {
            meals: [],
            apiKeyConfigured,
          },
        };
      }
      return {
        status: 502,
        body: {
          meals: [],
          apiKeyConfigured,
          notice: mapNeisErrorMessage(result.code, result.message),
        },
      };
    }

    const blocks = Array.isArray(data.mealServiceDietInfo) ? data.mealServiceDietInfo : [];
    const rowContainer = blocks.find(
      (item): item is { row: Array<Record<string, string>> } =>
        Boolean(item && typeof item === 'object' && 'row' in item && Array.isArray((item as { row?: unknown }).row)),
    );

    const rows = rowContainer?.row || [];
    const meals: MealRecord[] = rows
      .map((row) => ({
        date: row.MLSV_YMD || '',
        mealCode: row.MMEAL_SC_CODE || '2',
        mealName: row.MMEAL_SC_NM || '중식',
        dishes: parseDishes(row.DDISH_NM),
        calories: (row.CAL_INFO || '').trim(),
        nutrition: parseNutrition(row.NTR_INFO),
        origins: parseOrigins(row.ORPLC_INFO),
      }))
      .sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return a.mealCode.localeCompare(b.mealCode);
      });

    return {
      status: 200,
      body: {
        meals,
        apiKeyConfigured,
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('NEIS meal fetch failed:', message);
    return {
      status: 502,
      body: {
        meals: [],
        apiKeyConfigured,
        notice: '급식 정보를 불러오는 중 나이스(NEIS) 서버 연결에 실패했습니다.',
      },
    };
  }
}
