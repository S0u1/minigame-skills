import { defineConfig, type Plugin } from 'vite';
import config from './game.config.json';

const sdk = '//s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js';
const escapeTitle = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;')
  .replace(/</g, '&lt;').replace(/>/g, '&gt;');

function page(host: string): Plugin {
  return {
    name: 'game-page',
    transformIndexHtml: {
      order: 'post',
      handler(source, { chunk }) {
        let html = source.replace(/__TITLE__/g, () => escapeTitle(config.title));
        if (host === 'xhs') {
          const moduleScript = /<script type="module" crossorigin src="\.\/app\.js"><\/script>/;
          if (chunk?.fileName !== 'app.js' || !moduleScript.test(html)) {
            throw new Error('未找到小红书入口脚本');
          }
          html = html.replace(moduleScript, '').replace('</body>', '<script src="./app.js"></script></body>');
        }
        return host === 'toy' ? { html, tags: [
          { tag: 'script', attrs: { src: sdk }, injectTo: 'head-prepend' },
        ] } : html;
      },
    },
  };
}

export default defineConfig(({ mode, command }) => {
  const host = command === 'serve' || mode === 'production' || mode === 'test' ? 'web' : mode;
  if (!['web', 'wechat', 'xhs', 'toy', 'taptap'].includes(host)) throw new Error('未知构建目标 ' + host);
  const native = host === 'wechat';
  const classic = native || host === 'xhs';
  return {
    base: './',
    define: {
      __HOST__: JSON.stringify(host),
      __TITLE__: JSON.stringify(config.title),
      __SLUG__: JSON.stringify(config.slug),
      __TOY_AUTHOR_MID__: JSON.stringify(config.toyAuthorMid ?? ''),
    },
    server: { host: '0.0.0.0', port: config.devPort, strictPort: true },
    preview: { host: '0.0.0.0', port: config.devPort + 1, strictPort: true },
    plugins: native ? [] : [page(host)],
    build: {
      outDir: 'dist-' + host,
      target: host === 'xhs' ? ['es2017', 'chrome61'] : native ? 'es2017' : 'es2020',
      modulePreload: false,
      rollupOptions: {
        input: native ? 'src/wechat-main.ts' : 'index.html',
        output: classic ? {
          format: 'iife', inlineDynamicImports: true, entryFileNames: native ? 'game.js' : 'app.js',
        } : undefined,
      },
    },
  };
});
