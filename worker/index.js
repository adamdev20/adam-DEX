const ALLOWED_IMAGE_HOSTS = [
  'uploads.mangadex.org',
  'mangadex.org',
];

function isAllowedImageUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    if (ALLOWED_IMAGE_HOSTS.includes(parsed.hostname)) return true;
    if (parsed.hostname.endsWith('.mangadex.network')) return true;
    return false;
  } catch {
    return false;
  }
}

async function handleMangaDexApi(request) {
  const incomingUrl = new URL(request.url);
  const mdPath = incomingUrl.pathname.replace(/^\/api\/md/, '');
  const targetUrl = new URL(`https://api.mangadex.org${mdPath}`);

  // Preserve ALL array query parameters (translatedLanguage[], contentRating[], includes[], etc.)
  incomingUrl.searchParams.forEach((value, key) => {
    targetUrl.searchParams.append(key, value);
  });

  const mdResponse = await fetch(targetUrl.toString(), {
    method: 'GET',
    headers: {
      'User-Agent': 'adamDEX/7.0 (reader.adamsnyder.my.id)',
      'Accept': 'application/json',
    },
    cf: {
      cacheTtl: 120,
      cacheEverything: true,
    },
  });

  const headers = new Headers(mdResponse.headers);
  headers.set('Access-Control-Allow-Origin', '*');
  headers.set('Access-Control-Allow-Methods', 'GET, OPTIONS');
  headers.set('Content-Type', 'application/json; charset=utf-8');

  return new Response(mdResponse.body, {
    status: mdResponse.status,
    headers,
  });
}

async function handleImageProxy(request) {
  const incomingUrl = new URL(request.url);
  const target = incomingUrl.searchParams.get('url');

  if (!target || !isAllowedImageUrl(target)) {
    return new Response('Invalid or disallowed image URL', { status: 400 });
  }

  const imgResponse = await fetch(target, {
    headers: {
      'User-Agent': 'adamDEX/7.0 (reader.adamsnyder.my.id)',
      'Referer': 'https://mangadex.org/',
    },
    cf: {
      cacheTtl: 86400,
      cacheEverything: true,
    },
  });

  const headers = new Headers();
  headers.set('Content-Type', imgResponse.headers.get('Content-Type') || 'image/jpeg');
  headers.set('Cache-Control', 'public, max-age=86400, s-maxage=86400');
  headers.set('Access-Control-Allow-Origin', '*');

  return new Response(imgResponse.body, {
    status: imgResponse.status,
    headers,
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
        },
      });
    }

    if (url.pathname.startsWith('/api/md/')) {
      return handleMangaDexApi(request);
    }

    if (url.pathname === '/api/img') {
      return handleImageProxy(request);
    }

    // Serve static Vite SPA assets via Cloudflare Workers Assets binding
    if (env && env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not Found', { status: 404 });
  },
};
