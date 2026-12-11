import type { FidelityCase, FontFile } from './snapshot.ts'

/**
 * Static fonts for the variable Geist fonts of vercel.com and nextjs.org,
 * which Satori can't parse yet. Chrome uses the same files.
 */
const geist = (family: string): FontFile[] => [
  { family, file: 'test/benchmark/Geist-Regular.otf', weight: 400 },
  { family, file: 'test/benchmark/Geist-Medium.otf', weight: 500 },
  { family, file: 'test/benchmark/Geist-SemiBold.otf', weight: 600 },
  { family, file: 'test/benchmark/Geist-Bold.otf', weight: 700 },
  { family, file: 'test/benchmark/Geist-Black.otf', weight: 900 },
]
const geistMono = (family: string): FontFile[] => [
  { family, file: 'test/assets/GeistMono-Regular.ttf', weight: 400 },
]

const nextjs = [...geist('GeistSans'), ...geistMono('Geist Mono')]
const turbo = [...geist('GeistSans'), ...geistMono('GeistMono')]
const aiSdk = [...geist('Geist'), ...geistMono('Geist Mono')]
const v0 = [...geist('Inter'), ...geist('GeistSans'), ...geistMono('GeistMono')]
/**
 * Pages with other fonts use the files of Geist under their names, so that
 * Chrome and Satori still use the same fonts.
 */
const tailwind = [...geist('inter'), ...geistMono('plexMono')]
const linear = [...geist('Inter Variable'), ...geistMono('Berkeley Mono')]

/**
 * The sections to compare. Snapshots are only captured again on purpose, see
 * `capture.ts`, but selectors avoid the hashed class names of the pages,
 * which change with each deployment.
 */
export const cases: FidelityCase[] = [
  {
    name: 'nextjs-hero',
    url: 'https://nextjs.org/',
    selector: 'main > div > section:nth-of-type(1)',
    width: 1280,
    fonts: nextjs,
  },
  {
    name: 'nextjs-features',
    url: 'https://nextjs.org/',
    selector: 'main > div > section:nth-of-type(2) > div:nth-of-type(2) > ul',
    width: 1280,
    fonts: nextjs,
  },
  {
    name: 'nextjs-showcase',
    url: 'https://nextjs.org/',
    selector: 'main > div > section:nth-of-type(4) > div:nth-of-type(1)',
    width: 1280,
    fonts: nextjs,
  },
  {
    name: 'nextjs-footer',
    url: 'https://nextjs.org/',
    selector: 'footer',
    width: 1280,
    fonts: nextjs,
  },
  {
    name: 'nextjs-learn-hero',
    url: 'https://nextjs.org/learn',
    selector: 'main > div > div:nth-of-type(1)',
    width: 1280,
    fonts: nextjs,
  },
  {
    name: 'nextjs-learn-courses',
    url: 'https://nextjs.org/learn',
    selector: 'main > div > section:nth-of-type(1)',
    width: 1280,
    fonts: nextjs,
  },
  {
    name: 'nextjs-learn-deeper',
    url: 'https://nextjs.org/learn',
    selector: 'main > div > div:nth-of-type(3)',
    width: 1280,
    fonts: nextjs,
  },
  {
    name: 'nextjs-showcase-hero',
    url: 'https://nextjs.org/showcase',
    selector: 'main > div > section:nth-of-type(1)',
    width: 1280,
    fonts: nextjs,
  },
  {
    name: 'nextjs-showcase-stats',
    url: 'https://nextjs.org/showcase',
    selector: 'main > div > section:nth-of-type(2)',
    width: 1280,
    fonts: nextjs,
  },
  {
    name: 'nextjs-docs-tabs',
    url: 'https://nextjs.org/docs/app/getting-started/installation',
    selector: 'main > article > div:nth-of-type(6) > div:nth-of-type(1)',
    width: 1280,
    fonts: nextjs,
  },
  {
    name: 'nextjs-docs-terminal',
    url: 'https://nextjs.org/docs/app/getting-started/installation',
    selector: 'main > article > div:nth-of-type(6) > div:nth-of-type(4)',
    width: 1280,
    fonts: nextjs,
  },
  {
    name: 'vercel-section',
    url: 'https://vercel.com/',
    selector: 'main > div:nth-of-type(3) > div:nth-of-type(1)',
    width: 1280,
    fonts: nextjs,
  },
  {
    name: 'vercel-section-2',
    url: 'https://vercel.com/',
    selector: 'main > div:nth-of-type(3) > div:nth-of-type(2)',
    width: 1280,
    fonts: nextjs,
  },
  {
    name: 'vercel-footer',
    url: 'https://vercel.com/',
    selector: 'footer',
    width: 1280,
    fonts: nextjs,
  },
  {
    name: 'vercel-pricing-hero',
    url: 'https://vercel.com/pricing',
    selector: 'main > div > section:nth-of-type(1)',
    width: 1280,
    fonts: nextjs,
  },
  {
    name: 'vercel-pricing-plans',
    url: 'https://vercel.com/pricing',
    selector: 'main > div > section:nth-of-type(2)',
    width: 1280,
    fonts: nextjs,
  },
  {
    name: 'vercel-pricing-cta',
    url: 'https://vercel.com/pricing',
    selector: 'main > div > div:nth-of-type(1)',
    width: 1280,
    fonts: nextjs,
  },
  {
    name: 'nextjs-blog-post',
    url: 'https://nextjs.org/blog',
    selector: 'main ul > li:nth-of-type(3) > section',
    width: 1280,
    fonts: nextjs,
  },
  {
    name: 'turbo-section-1',
    url: 'https://turborepo.com/',
    selector: 'main > div > div > section:nth-of-type(1)',
    width: 1280,
    fonts: turbo,
  },
  {
    name: 'turbo-section-2',
    url: 'https://turborepo.com/',
    selector: 'main > div > div > section:nth-of-type(2)',
    width: 1280,
    fonts: turbo,
  },
  {
    name: 'turbo-section-3',
    url: 'https://turborepo.com/',
    selector: 'main > div > div > section:nth-of-type(3)',
    width: 1280,
    fonts: turbo,
  },
  {
    name: 'turbo-section-5',
    url: 'https://turborepo.com/',
    selector: 'main > div > div > section:nth-of-type(5)',
    width: 1280,
    fonts: turbo,
  },
  {
    name: 'ai-sdk-section-2',
    url: 'https://ai-sdk.dev/',
    selector: 'main > div > section:nth-of-type(2)',
    width: 1280,
    fonts: aiSdk,
  },
  {
    name: 'ai-sdk-section-4',
    url: 'https://ai-sdk.dev/',
    selector: 'main > div > section:nth-of-type(4)',
    width: 1280,
    fonts: aiSdk,
  },
  {
    name: 'ai-sdk-section-5',
    url: 'https://ai-sdk.dev/',
    selector: 'main > div > section:nth-of-type(5)',
    width: 1280,
    fonts: aiSdk,
  },
  {
    name: 'ai-sdk-section-6',
    url: 'https://ai-sdk.dev/',
    selector: 'main > div > section:nth-of-type(6)',
    width: 1280,
    fonts: aiSdk,
  },
  {
    name: 'v0-hero',
    url: 'https://v0.app/',
    selector: 'main > div:nth-of-type(1)',
    width: 1280,
    fonts: v0,
  },
  {
    name: 'v0-section-5',
    url: 'https://v0.app/',
    selector: 'main > div:nth-of-type(2) > div > section:nth-of-type(5)',
    width: 1280,
    fonts: v0,
  },
  {
    name: 'shadcn-hero',
    url: 'https://ui.shadcn.com/',
    selector: 'main > div > section',
    width: 1280,
    fonts: aiSdk,
  },
  {
    name: 'tailwind-footer',
    url: 'https://tailwindcss.com/',
    selector: 'footer',
    width: 1280,
    fonts: tailwind,
  },
  {
    name: 'linear-hero',
    url: 'https://linear.app/',
    selector: 'main > div:nth-of-type(2) > div:nth-of-type(1)',
    width: 1280,
    fonts: linear,
  },
  {
    name: 'linear-section-5',
    url: 'https://linear.app/',
    selector: 'main > div:nth-of-type(2) > section:nth-of-type(5)',
    width: 1280,
    fonts: linear,
  },
  {
    name: 'linear-footer',
    url: 'https://linear.app/',
    selector: 'footer',
    width: 1280,
    fonts: linear,
  },
  {
    name: 'vercel-docs-section',
    url: 'https://vercel.com/docs',
    selector: 'main section',
    width: 1280,
    fonts: nextjs,
  },
  {
    name: 'vercel-blog-header',
    url: 'https://vercel.com/blog',
    selector: 'main > div > div:nth-of-type(1)',
    width: 1280,
    fonts: nextjs,
  },
]
