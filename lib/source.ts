import { llms, loader } from 'fumadocs-core/source';
import { lucideIconsPlugin } from 'fumadocs-core/source/lucide-icons';
import { docsContentRoute, docsImageRoute, docsRoute } from './shared';
import { defineDocs } from 'fumadocs-mdx/macro';
import { metaSchema, pageSchema } from 'fumadocs-core/source/schema';

const docs = defineDocs({
  dir: 'content/docs',
  docs: {
    schema: pageSchema,
    postprocess: {
      includeProcessedMarkdown: true,
    },
  },
  meta: {
    schema: metaSchema,
  },
});

// See https://fumadocs.dev/docs/headless/source-api for more info
export const source = loader({
  baseUrl: docsRoute,
  source: docs.toFumadocsSource(),
  plugins: [lucideIconsPlugin()],
});

// The llms files are read outside the site (pasted into an assistant, or fetched by a tool), so their links are full
// URLs. The Pages build sets NEXT_PUBLIC_SITE_URL to the site's address, base path included
// (.github/workflows/pages.yml); elsewhere it falls back to the local server, with any base path.
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || `http://localhost:3003${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}`).replace(
  /\/$/,
  '',
);

export const docsLlms = llms(source, {
  renderUrl: (item) => `${siteUrl}${item.url}`,
  renderPage: async (page) => `# ${page.data.title} (${siteUrl}${page.url})

${absoluteLinks(await page.data.getText('processed'))}`,
});

/** The page's own links, `[text](/docs/…)` and `href="/docs/…"`, made full URLs like the rest of the llms files. */
function absoluteLinks(text: string): string {
  return text.replace(/(\]\(|href=")\/(?!\/)/g, `$1${siteUrl}/`);
}
