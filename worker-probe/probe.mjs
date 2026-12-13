const targets = [
  ['home', 'https://www.roblox.com/'],
  ['game', 'https://www.roblox.com/games/4783966408/Plates-of-Fate-Remastered'],
];
async function probe([name, url]) {
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const r = await fetch(url, {
      redirect: 'manual', signal: controller.signal,
      headers: { accept: 'text/html' },
      cf: { cacheTtl: 0 },
    });
    const reader = r.body?.getReader();
    const first = reader ? await reader.read() : { value: null };
    if (reader) await reader.cancel().catch(() => {});
    const loc = r.headers.get('location');
    return { name, status: r.status, ms: Date.now()-start,
      type: r.headers.get('content-type'), firstBytes: first.value?.length ?? 0,
      redirectHost: loc ? new URL(loc,url).hostname : null };
  } catch (err) {
    return { name, status: null, ms: Date.now()-start, error: controller.signal.aborted ? 'timeout' : err.name };
  } finally { clearTimeout(timer); }
}
export default {
  async fetch(request, env) {
    if (request.method !== 'POST' || new URL(request.url).pathname !== '/probe' ||
        !env.PROBE_KEY || request.headers.get('authorization') !== 'Bearer '+env.PROBE_KEY)
      return new Response(null, {status:404});
    return Response.json({ colo: request.cf?.colo ?? null, results: await Promise.all(targets.map(probe)) },
      { headers: { 'Cache-Control': 'no-store' } });
  },
};
