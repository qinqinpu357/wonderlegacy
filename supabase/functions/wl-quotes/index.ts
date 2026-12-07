// WonderLegacy quote proxy (read-only, public market data). No user data stored.
// GET ?action=quote&symbols=AAPL,0700.HK   |   GET ?action=search&q=apple
// Deployed to Supabase project slmmwohdqpgxlrwbxpry as "wl-quotes" (verify_jwt: false).
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
};
const UA = { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36', 'Accept': 'application/json' };
const cache = new Map<string, { t: number; v: unknown }>();
const TTL = 60_000;
const SYM = /^[A-Za-z0-9.\-^=]{1,20}$/;
// minor-unit currencies -> [major currency, divisor]
const MINOR: Record<string, [string, number]> = { GBp: ['GBP', 100], GBX: ['GBP', 100], ZAc: ['ZAR', 100], ILA: ['ILS', 100] };

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=30' } });
}
async function cached<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < TTL) return hit.v as T;
  const v = await fn();
  cache.set(key, { t: Date.now(), v });
  if (cache.size > 500) cache.delete(cache.keys().next().value!);
  return v;
}
async function getJSON(url: string) {
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error('upstream ' + r.status);
  return await r.json();
}
const rd = (n: number) => Math.round(n * 10000) / 10000;
async function quote(sym: string) {
  return cached('q:' + sym, async () => {
    let data;
    try { data = await getJSON(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=6mo&interval=1d&events=div`); }
    catch { data = await getJSON(`https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=6mo&interval=1d&events=div`); }
    const res = data?.chart?.result?.[0];
    if (!res) throw new Error(data?.chart?.error?.description || 'not found');
    const m = res.meta || {};
    const rawCcy: string = m.currency || 'USD';
    const [ccy, div] = MINOR[rawCcy] || [rawCcy.toUpperCase(), 1];
    const ts: number[] = res.timestamp || [];
    const closes: (number | null)[] = res.indicators?.quote?.[0]?.close || [];
    const hist: [string, number][] = [];
    ts.forEach((t, i) => { const c = closes[i]; if (c != null) hist.push([new Date(t * 1000).toISOString().slice(0, 10), rd(c / div)]); });
    const divs = Object.values(res.events?.dividends || {}).map((d: any) => [new Date(d.date * 1000).toISOString().slice(0, 10), rd(d.amount / div)]).sort();
    const prev = hist.length > 1 ? hist[hist.length - 2][1] : (m.chartPreviousClose != null ? rd(m.chartPreviousClose / div) : null);
    return {
      symbol: m.symbol || sym, name: m.longName || m.shortName || sym, currency: ccy,
      exchange: m.fullExchangeName || m.exchangeName || '', type: m.instrumentType || '',
      price: m.regularMarketPrice != null ? rd(m.regularMarketPrice / div) : null, prevClose: prev,
      time: m.regularMarketTime ? new Date(m.regularMarketTime * 1000).toISOString() : null,
      hist, divs,
    };
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'GET') return json({ error: 'GET only' }, 405);
  const u = new URL(req.url);
  const action = u.searchParams.get('action') || 'quote';
  try {
    if (action === 'search') {
      const q = (u.searchParams.get('q') || '').trim().slice(0, 40);
      if (!q) return json({ results: [] });
      const data = await cached('s:' + q.toLowerCase(), () => getJSON(`https://query2.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=10&newsCount=0`));
      const results = (data.quotes || []).filter((x: any) => x.symbol && ['EQUITY', 'ETF', 'MUTUALFUND', 'INDEX'].includes(x.quoteType))
        .map((x: any) => ({ symbol: x.symbol, name: x.longname || x.shortname || x.symbol, exchange: x.exchDisp || x.exchange || '', type: x.quoteType }));
      return json({ results });
    }
    const syms = (u.searchParams.get('symbols') || '').split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
    if (!syms.length) return json({ error: 'symbols required' }, 400);
    if (syms.length > 25 || syms.some(s => !SYM.test(s))) return json({ error: 'invalid symbols' }, 400);
    const out = await Promise.all(syms.map(async s => { try { return await quote(s); } catch (e) { return { symbol: s, error: String((e as Error).message || e) }; } }));
    return json({ quotes: out, fetchedAt: new Date().toISOString() });
  } catch (e) {
    return json({ error: String((e as Error).message || e) }, 502);
  }
});
