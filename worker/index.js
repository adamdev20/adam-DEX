const MD_API_ORIGIN = 'https://api.mangadex.org';
const USER_AGENT = 'adamDEX/2.0 (https://reader.adamsnyder.my.id)';

function isAllowedImageHost(hostname) {
  return (
    hostname === 'uploads.mangadex.org' ||
    hostname.endsWith('.mangadex.org') ||
    hostname.endsWith('.mangadex.network')
  );
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 1. Edge Proxy untuk MangaDex JSON API (/api/md/* -> https://api.mangadex.org/*)
    if (url.pathname.startsWith('/api/md/')) {
      const targetPath = url.pathname.slice('/api/md'.length);
      const targetUrl = `${MD_API_ORIGIN}${targetPath}${url.search}`;

      try {
        const upstream = await fetch(targetUrl, {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            'User-Agent': USER_AGENT,
          },
        });

        const body = await upstream.text();
        return new Response(body, {
          status: upstream.status,
          headers: {
            'Content-Type':
              upstream.headers.get('Content-Type') ||
              'application/json; charset=utf-8',
            'Cache-Control': upstream.ok ? 'public, max-age=120' : 'no-store',
          },
        });
      } catch (err) {
        return new Response(
          JSON.stringify({
            result: 'error',
            message: err.message || 'Upstream fetch failed',
          }),
          {
            status: 502,
            headers: { 'Content-Type': 'application/json; charset=utf-8' },
          }
        );
      }
    }

    // 2. Edge Proxy untuk Cover & Halaman Chapter (/api/img?url=...)
    if (url.pathname === '/api/img') {
      const rawTarget = url.searchParams.get('url');
      if (!rawTarget) {
        return new Response('Missing url parameter', { status: 400 });
      }

      let parsedTarget;
      try {
        parsedTarget = new URL(rawTarget);
      } catch {
        return new Response('Invalid url parameter', { status: 400 });
      }

      if (
        (parsedTarget.protocol !== 'https:' && parsedTarget.protocol !== 'http:') ||
        !isAllowedImageHost(parsedTarget.hostname)
      ) {
        return new Response('Host not allowed', { status: 403 });
      }

      try {
        const imgRes = await fetch(parsedTarget.toString(), {
          method: 'GET',
          headers: {
            'User-Agent': USER_AGENT,
            Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
          },
        });

        return new Response(imgRes.body, {
          status: imgRes.status,
          headers: {
            'Content-Type': imgRes.headers.get('Content-Type') || 'image/jpeg',
            'Cache-Control': imgRes.ok ? 'public, max-age=86400' : 'no-store',
          },
        });
      } catch {
        return new Response('Failed to fetch image', { status: 502 });
      }
    }

    // 3. Static Frontend Assets & Clean History SPA Fallback
    const assetResponse = await env.ASSETS.fetch(request);
    if (assetResponse.status === 404 && !url.pathname.includes('.')) {
      const indexUrl = new URL('/index.html', url.origin);
      return env.ASSETS.fetch(new Request(indexUrl, request));
    }
    return assetResponse;
  },
};
