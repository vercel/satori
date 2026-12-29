import Head from 'next/head'
import { AppProps } from 'next/app'

import { Geist, Geist_Mono } from 'next/font/google'

const geist = Geist({
  weight: 'variable',
  subsets: ['latin', 'latin-ext'],
  variable: '--font-geist-sans',
})
const geistMono = Geist_Mono({
  weight: 'variable',
  subsets: ['latin', 'latin-ext'],
  variable: '--font-geist-mono',
})

import '../styles.css'

export default function App({ Component, pageProps }: AppProps) {
  return (
    <>
      <Head>
        <title>Satori Playground</title>
        <meta
          name='viewport'
          content='width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content'
        />
        <meta
          name='theme-color'
          content='#ffffff'
          media='(prefers-color-scheme: light)'
        />
        <meta
          name='theme-color'
          content='#0a0a0a'
          media='(prefers-color-scheme: dark)'
        />
        <meta name='title' content='Satori Playground' />
        <meta
          name='description'
          content='Turn HTML and CSS into SVG, PNG and PDF images with Satori. Edit live examples of Open Graph cards, layouts, typography, effects and charts.'
        />
        <meta property='og:type' content='website' />
        <meta property='og:url' content='https://og-playground.vercel.app/' />
        <meta property='og:title' content='Satori Playground' />
        <meta
          property='og:description'
          content='Turn HTML and CSS into SVG, PNG and PDF images with Satori. Edit live examples of Open Graph cards, layouts, typography, effects and charts.'
        />
        <meta
          property='og:image'
          content='https://og-playground.vercel.app/og.png'
        />
        <meta property='twitter:card' content='summary_large_image' />
        <meta
          property='twitter:url'
          content='https://og-playground.vercel.app/'
        />
        <meta property='twitter:title' content='Satori Playground' />
        <meta
          property='twitter:description'
          content='Turn HTML and CSS into SVG, PNG and PDF images with Satori. Edit live examples of Open Graph cards, layouts, typography, effects and charts.'
        />
        <meta
          property='twitter:image'
          content='https://og-playground.vercel.app/og.png'
        />
        <link
          rel='preload'
          href='/geist-400-normal.ttf'
          as='fetch'
          crossOrigin='anonymous'
        />
        <link
          rel='preload'
          href='/geist-700-normal.ttf'
          as='fetch'
          crossOrigin='anonymous'
        />
        <link
          rel='preload'
          href='/material-icons-base-400-normal.woff'
          as='fetch'
          crossOrigin='anonymous'
        />
        <link
          rel='preload'
          href='/geist-mono-400-normal.ttf'
          as='fetch'
          crossOrigin='anonymous'
        />
        <link
          rel='alternate'
          type='text/markdown'
          href='/llms.txt'
          title='Satori examples for agents'
        />
        <link rel='shortcut icon' href='/favicon.ico' type='image/x-icon' />
        <link rel='icon' href='/favicon.ico' type='image/x-icon' />
      </Head>
      <div className={`root ${geist.variable} ${geistMono.variable}`}>
        <Component {...pageProps} />
      </div>
    </>
  )
}
