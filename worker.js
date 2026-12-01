// colette-app.com. This repo's own files (/, /style.css, /assets/…) are static assets and are served
// before this code runs. Every other path goes to the colette-legal Worker, which stays the only home
// of /privacy, /terms and /press (the App Store and the paywall link there). Its "/" is the support
// page, so /support is mapped onto it.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // a trailing slash would make the support page's relative links (./terms.html) resolve under /support/
    if (url.pathname === '/support/' || url.pathname === '/support.html') {
      return Response.redirect(new URL('/support', url).toString(), 301);
    }
    if (url.pathname === '/support') url.pathname = '/';
    return env.LEGAL.fetch(new Request(url.toString(), request));
  },
};
