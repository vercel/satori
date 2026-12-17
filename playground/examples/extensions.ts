import type { Category } from './types'

const category: Category = {
  id: 'extensions',
  title: 'Satori extensions',
  description:
    'Text on paths, warps, long shadows and print and screen filters.',
  link: { label: 'Read the spec', href: '/spec' },
  examples: [
    {
      id: 'text-path',
      title: 'Text on a circle',
      description:
        "A roaster's badge with --satori-text-path setting lines around a circle.",
      code: `// --satori-text-path sets a line of text on a curve. The top line runs
// clockwise around a circle; side: right and start: 50% set the bottom
// line upright along the bottom.

() => {
  const ring = {
    display: 'flex',
    position: 'absolute',
    inset: 0,
    fontSize: 18,
    fontWeight: 700,
    letterSpacing: 3,
    textAlign: 'center',
    whiteSpace: 'nowrap',
    color: '#f6ead3',
  }
  const circle = (r, style) => ({ position: 'absolute', left: 170 - r, top: 170 - r, width: 2 * r, height: 2 * r, borderRadius: r, ...style })
  return (
    <div style={{ display: 'flex', alignItems: 'center', width: '100%', height: '100%', padding: '0 56px', boxSizing: 'border-box', backgroundColor: '#f6ead3', color: '#2c1810' }}>
      <div style={{ display: 'flex', position: 'relative', width: 340, height: 340, flexShrink: 0, transform: 'rotate(-8deg)' }}>
        <div style={circle(165, { backgroundColor: '#b23a2a' })} />
        <div style={circle(156, { border: '2px solid #f6ead3' })} />
        <div style={circle(110, { border: '2px solid #f6ead3' })} />
        <div style={{ ...ring, '--satori-text-path': 'circle(118px at 170px 170px)' }}>
          NORTHSIDE COFFEE ROASTERS
        </div>
        <div
          style={{
            ...ring,
            '--satori-text-path': 'circle(134px at 170px 170px)',
            '--satori-text-path-side': 'right',
            '--satori-text-path-start': '50%',
          }}
        >
          SMALL BATCH · EST 2014
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', position: 'absolute', inset: 0, color: '#f6ead3' }}>
          <div style={{ fontFamily: 'Material Icons', fontSize: 64 }}>local_cafe</div>
          <div style={{ fontSize: 17, fontWeight: 700, marginTop: 2 }}>No. 7</div>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', marginLeft: 56 }}>
        <div style={{ fontSize: 18, fontWeight: 700, color: '#b23a2a' }}>House espresso</div>
        <div style={{ fontSize: 46, fontWeight: 700, letterSpacing: -1.5, lineHeight: 1.05, marginTop: 14 }}>
          Roasted on Tuesdays, gone by Friday.
        </div>
        <div style={{ fontSize: 17, lineHeight: 1.5, color: '#6b5444', marginTop: 18 }}>
          Dark chocolate, cherry and a long, sweet finish. 250 g, whole bean.
        </div>
      </div>
    </div>
  )
}
`,
    },
    {
      id: 'warp',
      title: 'Warped type',
      description:
        'An arched headline, a wavy line and a smiling arc with --satori-warp.',
      code: `// --satori-warp bends an element and everything in it: arch() keeps the
// bottom edge straight, wave() ripples a line, and a negative arc() bends
// down. The long shadow is cast before the warp, so it bends too.

<div
  style={{
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    height: '100%',
    backgroundColor: '#f7efdf',
    backgroundImage: 'radial-gradient(circle at 50% 120%, #ffc857 0 38%, transparent 38.2%)',
    color: '#1d3557',
  }}
>
  <div
    style={{
      fontSize: 132,
      fontWeight: 700,
      letterSpacing: -5,
      lineHeight: 1,
      color: '#e63946',
      '--satori-long-shadow': '8px 90deg #1d3557',
      '--satori-warp': 'arch(36deg)',
    }}
  >
    Lakeside
  </div>
  <div
    style={{
      marginTop: 18,
      padding: '8px 28px',
      backgroundColor: '#1d3557',
      color: '#f7efdf',
      fontSize: 36,
      fontWeight: 700,
      letterSpacing: -0.5,
      '--satori-warp': 'wave(7px 180px)',
    }}
  >
    Sound festival
  </div>
  <div
    style={{
      marginTop: 30,
      fontSize: 26,
      fontWeight: 700,
      '--satori-warp': 'arc(-24deg)',
    }}
  >
    July 18–20 · North Shore
  </div>
</div>
`,
    },
    {
      id: 'long-shadow',
      title: 'Long shadow',
      description:
        'Retro extruded diner type with --satori-long-shadow over a sunburst.',
      code: `// --satori-long-shadow sweeps the glyphs into a solid extrusion. Several
// shadows stack, first on top; a box casts one from its own outline.

<div
  style={{
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: '#f9c74f',
    backgroundImage: 'repeating-conic-gradient(from 0deg at 50% 115%, #f9c74f 0 5deg, #fbd877 5deg 10deg)',
  }}
>
  <div style={{ fontSize: 24, fontWeight: 700, color: '#1b2a4a', marginBottom: 6 }}>
    Route 9, exit 14
  </div>
  <div
    style={{
      fontSize: 140,
      fontWeight: 700,
      letterSpacing: -6,
      lineHeight: 1,
      color: '#fffaf0',
      '--satori-long-shadow': '6px 45deg #1b2a4a, 64px 45deg #d1495b',
    }}
  >
    Open late
  </div>
  <div
    style={{
      display: 'flex',
      marginTop: 46,
      padding: '12px 28px',
      borderRadius: 999,
      backgroundColor: '#1b2a4a',
      '--satori-long-shadow': '10px 45deg #d1495b',
    }}
  >
    {/* Keep the label flat: the box casts the shadow, not its text. */}
    <div style={{ fontSize: 22, fontWeight: 700, color: '#fffaf0', '--satori-long-shadow': 'none' }}>
      Burgers · Shakes · Pie until 3 am
    </div>
  </div>
</div>
`,
    },
    {
      id: 'halftone',
      title: 'Halftone print',
      description:
        'Two halftone screens overprinted, a line screen and misregistered type.',
      code: `// --satori-halftone screens an element's tones into dots or lines of one
// ink; two screens at different angles, multiplied, print like a press.
// --satori-misregister prints a shifted copy under the type.

() => {
  const sphere = {
    position: 'absolute',
    width: 270,
    height: 270,
    borderRadius: 135,
    backgroundImage: 'radial-gradient(circle at 34% 30%, #fff, #777 45%, #000 100%)',
    mixBlendMode: 'multiply',
  }
  return (
    <div style={{ display: 'flex', width: '100%', height: '100%', backgroundColor: '#f2ead8', color: '#22313f' }}>
      <div style={{ ...sphere, left: 40, top: 40, filter: '--satori-halftone(9px 15deg #e94f37)' }} />
      <div style={{ ...sphere, left: 150, top: 90, filter: '--satori-halftone(9px 75deg #1c6e8c)' }} />
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 40,
          backgroundImage: 'linear-gradient(90deg, #fff, #000)',
          filter: '--satori-halftone(6px #22313f line)',
        }}
      />
      <div style={{ display: 'flex', flexDirection: 'column', position: 'absolute', left: 460, top: 40, width: 300 }}>
        <div style={{ fontSize: 18, fontWeight: 700 }}>Independent press</div>
        <div
          style={{
            fontSize: 96,
            fontWeight: 700,
            letterSpacing: -5,
            lineHeight: 0.92,
            marginTop: 12,
            filter: '--satori-misregister(4px 45deg #e94f37)',
          }}
        >
          Print fair
        </div>
        <div style={{ fontSize: 17, lineHeight: 1.45, marginTop: 18 }}>
          Saturday 9 May, 10–6. Forty stalls of zines, posters and books at the Old Tram Depot.
        </div>
      </div>
    </div>
  )
}
`,
    },
    {
      id: 'retro-screen',
      title: 'Retro screens',
      description:
        'A pixelated scene snapped to the game-boy palette, and a glowing CRT terminal with scanlines.',
      code: `// Left: --satori-pixelate then --satori-palette(game-boy) turn gradients
// into a handheld screen. Right: --satori-glow and --satori-scanlines
// make light type on a dark ground into a phosphor CRT.

<div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 28, width: '100%', height: '100%', backgroundColor: '#2b2d31' }}>
  <div
    style={{
      display: 'flex',
      position: 'relative',
      width: 340,
      height: 300,
      borderRadius: 12,
      overflow: 'hidden',
      filter: '--satori-pixelate(3px) --satori-palette(game-boy)',
    }}
  >
    <div style={{ position: 'absolute', inset: 0, backgroundImage: 'linear-gradient(#ffffff, #b8c8a0 70%)' }} />
    <div style={{ position: 'absolute', left: 266, top: 22, width: 44, height: 44, borderRadius: 22, backgroundColor: '#ffffff', boxShadow: '0 0 0 8px #d8e0c8' }} />
    <div style={{ position: 'absolute', left: -60, top: 200, width: 300, height: 220, borderRadius: '50%', backgroundColor: '#5a7a4a' }} />
    <div style={{ position: 'absolute', left: 150, top: 222, width: 300, height: 200, borderRadius: '50%', backgroundColor: '#2c3e24' }} />
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'absolute', left: 0, right: 0, top: 86, color: '#1b2a14' }}>
      <div style={{ fontSize: 56, fontWeight: 700, letterSpacing: 1, lineHeight: 1 }}>MEADOW</div>
      <div style={{ fontSize: 56, fontWeight: 700, letterSpacing: 1, lineHeight: 1 }}>QUEST</div>
    </div>
    <div style={{ position: 'absolute', left: 0, right: 0, top: 238, display: 'flex', justifyContent: 'center' }}>
      <div style={{ padding: '4px 14px', backgroundColor: '#ffffff', fontSize: 24, fontWeight: 700, letterSpacing: 1, color: '#1b2a14' }}>
        PRESS START
      </div>
    </div>
  </div>
  <div
    style={{
      display: 'flex',
      flexDirection: 'column',
      width: 340,
      height: 300,
      padding: 26,
      boxSizing: 'border-box',
      borderRadius: 24,
      backgroundColor: '#04130a',
      color: '#8dffb0',
      fontFamily: 'Geist Mono',
      fontSize: 16,
      lineHeight: 1.6,
      filter: '--satori-glow(6px 0.9 #39ff88) --satori-scanlines(3px 0.5) --satori-vignette(0.6)',
    }}
  >
    <div>Helix OS 2.1</div>
    <div>memory check ...... ok</div>
    <div>radio link ........ ok</div>
    <div style={{ fontSize: 64, fontFamily: 'Geist', fontWeight: 700, lineHeight: 1.2, marginTop: 10 }}>03:47</div>
    <div>{'> waiting for input_'}</div>
  </div>
</div>
`,
    },
    {
      id: 'ascii',
      title: 'ASCII art',
      description: 'A shaded planet drawn in characters with --satori-ascii.',
      code: `// --satori-ascii draws each cell as a character by how dark it is, in its
// own 5×7 pixel font. It needs tone: the planet is a gradient, darkest
// where it should be densest. Transparent areas stay empty.

<div style={{ display: 'flex', alignItems: 'center', width: '100%', height: '100%', backgroundColor: '#0b0e14', color: '#ffb000' }}>
  <div
    style={{
      display: 'flex',
      position: 'relative',
      width: 420,
      height: 400,
      filter: '--satori-ascii(7px " .:-=+*#%@" #ffb000)',
    }}
  >
    <div
      style={{
        position: 'absolute',
        left: 70,
        top: 60,
        width: 280,
        height: 280,
        borderRadius: 140,
        backgroundImage: 'radial-gradient(circle at 34% 32%, #000 0%, #2a2a2a 30%, #888 65%, #c8c8c8 100%)',
      }}
    />
    <div
      style={{
        position: 'absolute',
        left: 24,
        top: 170,
        width: 372,
        height: 60,
        borderRadius: '50%',
        border: '14px solid #b0b0b0',
        transform: 'rotate(-14deg)',
      }}
    />
  </div>
  <div style={{ display: 'flex', flexDirection: 'column', fontFamily: 'Geist Mono', width: 330, marginLeft: 10 }}>
    <div style={{ fontSize: 16, color: '#a87400' }}>Transmission 0047</div>
    <div style={{ fontSize: 44, lineHeight: 1.1, marginTop: 14 }}>Signal from the ringed world</div>
    <div style={{ fontSize: 15, lineHeight: 1.6, color: '#c9a35a', marginTop: 18 }}>
      72 seconds, received at 03:12. Decoded, printed and pinned to the wall.
    </div>
  </div>
</div>
`,
    },
    {
      id: 'grain-glitch',
      title: 'Grain & glitch',
      description:
        'A club poster with --satori-glitch and chromatic aberration on the type, and film grain over it all.',
      code: `// --satori-glitch slices the headline into shifted bands and
// --satori-chromatic-aberration splits its colors; --satori-noise on the
// whole poster adds grain. Change the seeds for a different cut.

<div
  style={{
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    width: '100%',
    height: '100%',
    padding: '40px 48px',
    boxSizing: 'border-box',
    backgroundImage: 'radial-gradient(circle at 80% 110%, #ff6b35, #b8336a 40%, #2b0a3d 75%)',
    color: '#fff',
    filter: '--satori-noise(0.28 1px 5)',
  }}
>
  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 18, fontWeight: 700 }}>
    <div>Warehouse 9</div>
    <div>Saturday 2 November</div>
  </div>
  <div
    style={{
      display: 'flex',
      flexDirection: 'column',
      fontSize: 132,
      fontWeight: 700,
      letterSpacing: -6,
      lineHeight: 0.9,
      filter: '--satori-glitch(12px 9px 3) --satori-chromatic-aberration(5px)',
    }}
  >
    <div>Night</div>
    <div>shift</div>
  </div>
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', fontSize: 17 }}>
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <div style={{ fontWeight: 700 }}>Ines Varga · Tomo Ruiz · Halflight</div>
      <div style={{ opacity: 0.75 }}>23:00 until the trains run</div>
    </div>
    <div style={{ fontWeight: 700 }}>18+</div>
  </div>
</div>
`,
    },
  ],
}

export default category
