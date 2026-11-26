export function runtimeConfig(env) {
  const port = Number(env.PORT || 8792);
  const isVercel = env.VERCEL === '1';
  return {
    port,
    isVercel,
    // Na VM, HOST=127.0.0.1: só o nginx (proxy HTTPS) fala com o Node.
    host: env.HOST || '0.0.0.0',
    // TRUST_PROXY=loopback: usa o X-Real-IP enviado pelo nginx local para limitar tentativas de login por pessoa.
    trustProxy: env.TRUST_PROXY === 'loopback',
    production: isVercel || env.NODE_ENV === 'production',
    publicUrl: env.PUBLIC_URL || (env.VERCEL_URL ? `https://${env.VERCEL_URL}` : `http://localhost:${port}`),
    uploadLimit: isVercel ? 4 * 1024 * 1024 : 20 * 1024 * 1024,
    shouldListen: !isVercel && env.NODE_ENV !== 'test',
  };
}

export function requestPath(url, isVercel) {
  const requestUrl = new URL(url, 'http://localhost');
  return isVercel && requestUrl.searchParams.has('path')
    ? `/api/${requestUrl.searchParams.get('path')}`
    : requestUrl.pathname;
}
