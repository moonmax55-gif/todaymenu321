import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  MealDish,
  MealRecord,
  NutritionItem,
  OriginItem,
  SchoolInfo,
} from './src/types/meal.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const NEIS_BASE_URL = 'https://open.neis.go.kr/hub';
const PORT = Number(process.env.PORT || 3000);

function getNeisApiKey(): string {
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

async function fetchNeisJson(endpoint: 'schoolInfo' | 'mealServiceDietInfo', params: Record<string, string>) {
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
      return '등록된 나이스(NEIS) API 키가 유효하지 않습니다. Secrets 설정에서 키를 확인해 주세요.';
    case 'ERROR-300':
    case 'ERROR-310':
      return '요청 파라미터 또는 나이스(NEIS) 서비스 경로를 확인해 주세요.';
    case 'ERROR-333':
    case 'ERROR-336':
    case 'ERROR-337':
      return '일일 API 호출 한도를 초과했습니다. 인증키 설정을 확인해 주세요.';
    case 'INFO-300':
      return '인증키가 제한된 상태입니다. Secrets에 NEIS_API_KEY를 등록하면 안정적으로 조회됩니다.';
    default:
      return fallback || '나이스(NEIS) 급식 정보를 불러오는 중 오류가 발생했습니다.';
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/config-status', (_req: Request, res: Response) => {
    res.json({
      neisKeyConfigured: Boolean(getNeisApiKey()),
    });
  });

  app.get('/api/school/search', async (req: Request, res: Response) => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const apiKeyConfigured = Boolean(getNeisApiKey());

    if (!query || query.length > 50) {
      res.status(400).json({
        schools: [],
        apiKeyConfigured,
        notice: '검색할 학교 이름을 1자 이상 50자 이하로 입력해 주세요.',
      });
      return;
    }

    try {
      const data = await fetchNeisJson('schoolInfo', { SCHUL_NM: query });
      const result = extractNeisResult(data);

      if (result) {
        if (result.code === 'INFO-200') {
          res.json({
            schools: [],
            apiKeyConfigured,
            notice: `'${query}'에 해당하는 학교를 찾지 못했습니다.`,
          });
          return;
        }
        res.status(502).json({
          schools: [],
          apiKeyConfigured,
          notice: mapNeisErrorMessage(result.code, result.message),
        });
        return;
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

      res.json({
        schools,
        apiKeyConfigured,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      console.error('NEIS school search failed:', message);
      res.status(502).json({
        schools: [],
        apiKeyConfigured,
        notice: '나이스(NEIS) 서버와 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.',
      });
    }
  });

  app.get('/api/meals', async (req: Request, res: Response) => {
    const atptCode = typeof req.query.atptCode === 'string' ? req.query.atptCode.trim() : '';
    const schoolCode = typeof req.query.schoolCode === 'string' ? req.query.schoolCode.trim() : '';
    const fromDate = typeof req.query.fromDate === 'string' ? req.query.fromDate.trim() : '';
    const toDate = typeof req.query.toDate === 'string' ? req.query.toDate.trim() : '';
    const apiKeyConfigured = Boolean(getNeisApiKey());

    if (!/^[A-Za-z0-9]{1,10}$/.test(atptCode) || !/^[0-9]{5,12}$/.test(schoolCode)) {
      res.status(400).json({
        meals: [],
        apiKeyConfigured,
        notice: '유효한 교육청 코드와 학교 코드가 필요합니다.',
      });
      return;
    }

    if (!/^[0-9]{8}$/.test(fromDate) || !/^[0-9]{8}$/.test(toDate)) {
      res.status(400).json({
        meals: [],
        apiKeyConfigured,
        notice: '조회 날짜 형식이 올바르지 않습니다 (YYYYMMDD).',
      });
      return;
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
          res.json({
            meals: [],
            apiKeyConfigured,
          });
          return;
        }
        res.status(502).json({
          meals: [],
          apiKeyConfigured,
          notice: mapNeisErrorMessage(result.code, result.message),
        });
        return;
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

      res.json({
        meals,
        apiKeyConfigured,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      console.error('NEIS meal fetch failed:', message);
      res.status(502).json({
        meals: [],
        apiKeyConfigured,
        notice: '급식 정보를 불러오는 중 나이스(NEIS) 서버 연결에 실패했습니다.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`School Meal Bulletin Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
