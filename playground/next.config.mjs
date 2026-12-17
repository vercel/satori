import path from 'node:path'
import { fileURLToPath } from 'node:url'

const dirname = path.dirname(fileURLToPath(import.meta.url))

/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingRoot: path.join(dirname, '..'),
  serverExternalPackages: ['@resvg/resvg-js'],
  // The spec of the CSS extensions, copied into `public/spec/` by
  // `scripts/copy-spec.mjs`.
  async rewrites() {
    // Agents asking for Markdown get the Markdown versions of the pages.
    const markdown = [
      { type: 'header', key: 'accept', value: '(.*)text/markdown(.*)' },
    ]
    return {
      beforeFiles: [
        {
          source: '/',
          has: [
            ...markdown,
            { type: 'query', key: 'example', value: '(?<id>[a-z0-9-]+)' },
          ],
          destination: '/api/agents/example?id=:id',
        },
        { source: '/', has: markdown, destination: '/api/agents/llms' },
        { source: '/spec', has: markdown, destination: '/api/agents/spec' },
      ],
      afterFiles: [
        { source: '/spec', destination: '/spec/index.html' },
        { source: '/llms.txt', destination: '/api/agents/llms' },
        { source: '/llms-full.txt', destination: '/api/agents/llms?full' },
        { source: '/spec.md', destination: '/api/agents/spec' },
        {
          source: '/examples/:id([a-z0-9-]+).md',
          destination: '/api/agents/example?id=:id',
        },
      ],
    }
  },
  async headers() {
    const alternate = (href) => ({
      key: 'Link',
      value: `<${href}>; rel="alternate"; type="text/markdown"`,
    })
    return [
      {
        source: '/',
        headers: [alternate('/llms.txt'), { key: 'Vary', value: 'Accept' }],
      },
      {
        source: '/spec',
        headers: [alternate('/spec.md'), { key: 'Vary', value: 'Accept' }],
      },
    ]
  },
  outputFileTracingIncludes: {
    // Read by `utils/spec-markdown.ts`.
    '/api/agents/llms': ['./public/spec/index.html'],
    '/api/agents/spec': ['./public/spec/index.html'],
    // Prepared by `scripts/bundle-webgl-libs.mjs` and loaded at runtime.
    '/api/shader-card': ['./.webgl-libs/**/*', './public/geist-700-normal.ttf'],
  },
}

export default nextConfig
