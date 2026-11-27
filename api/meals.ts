import type { IncomingMessage, ServerResponse } from 'http';
import { getMealsByRange } from '../server/neis.ts';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'GET') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Method Not Allowed' }));
    return;
  }

  const parsedUrl = new URL(req.url || '/', 'http://localhost');
  const { status, body } = await getMealsByRange({
    atptCode: parsedUrl.searchParams.get('atptCode') || '',
    schoolCode: parsedUrl.searchParams.get('schoolCode') || '',
    fromDate: parsedUrl.searchParams.get('fromDate') || '',
    toDate: parsedUrl.searchParams.get('toDate') || '',
  });

  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}
