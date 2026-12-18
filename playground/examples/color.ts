import type { Category } from './types'

const category: Category = {
  id: 'color',
  title: 'Color & backgrounds',
  description: 'Color syntaxes, gradients, patterns, masks and blending.',
  examples: [
    {
      id: 'gradients',
      title: 'Gradients',
      description: 'Linear gradients as a background and as text fill.',
      code: `<div
  style={{
    display: 'flex',
    height: '100%',
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'column',
    backgroundImage: 'linear-gradient(to bottom, #dbf4ff, #fff1f1)',
    fontSize: 60,
    letterSpacing: -2,
    fontWeight: 700,
    textAlign: 'center',
  }}
  >
  <div
    style={{
      backgroundImage: 'linear-gradient(90deg, rgb(0, 124, 240), rgb(0, 223, 216))',
      backgroundClip: 'text',
      '-webkit-background-clip': 'text',
      color: 'transparent',
    }}
  >
    Develop
  </div>
  <div
    style={{
      backgroundImage: 'linear-gradient(90deg, rgb(121, 40, 202), rgb(255, 0, 128))',
      backgroundClip: 'text',
      '-webkit-background-clip': 'text',
      color: 'transparent',
    }}
  >
    Preview
  </div>
  <div
    style={{
      backgroundImage: 'linear-gradient(90deg, rgb(255, 77, 77), rgb(249, 203, 40))',
      backgroundClip: 'text',
      '-webkit-background-clip': 'text',
      color: 'transparent',
    }}
  >
    Ship
  </div>
</div>
`,
    },
    {
      id: 'colors',
      title: 'Colors',
      description: 'Hex, rgb(), hsl(), named colors and currentcolor.',
      code: `<div
  style={{
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    fontSize: 24,
    fontWeight: 600,
    textAlign: 'left',
    padding: 70,
    boxSizing: 'border-box',
    color: 'red',
    backgroundImage: 'linear-gradient(to right, #334d50, #cbcaa5)',
    height: '100%',
    width: '100%'
  }}
>

  <div style={{ display: 'flex', flexDirection: 'column' }}>
    <div style={{ display: 'flex', flexDirection: 'column', marginBottom: '15px', color: '#fff' }}>
      #fff
      <div style={{ fontWeight: 100 }}>hexadecimal</div>
    </div>
    <div style={{ display: 'flex', flexDirection: 'column', marginBottom: '15px', color: '#ffffff70' }}>
      #ffffff70
      <div style={{ fontWeight: 100 }}>hexadecimal + transparency</div>
    </div>
    <div style={{ display: 'flex', flexDirection: 'column', marginBottom: '15px', color: 'rgb(45, 45, 45)' }}>
      rgb(45, 45, 45)
      <div style={{ fontWeight: 100 }}>rgb</div>
    </div>
    <div style={{ display: 'flex', flexDirection: 'column', marginBottom: '15px', color: 'rgb(45, 45, 45, 0.3)' }}>
      rgb(45, 45, 45, 0.3)
      <div style={{ fontWeight: 100 }}>rgba</div>
    </div>
  </div>

  <div style={{ display: 'flex', flexDirection: 'column' }}>
    <div style={{ display: 'flex', flexDirection: 'column', marginBottom: '15px', color: 'hsl(186, 22%, 26%)' }}>
      hsl(186, 22%, 26%)
      <div style={{ fontWeight: 100 }}>hsl</div>
    </div>
    <div style={{ display: 'flex', flexDirection: 'column', marginBottom: '15px', color: 'hsla(186, 22%, 26%, 40%)' }}>
      hsla(186, 22%, 26%, 40%)
      <div style={{ fontWeight: 100 }}>hsla</div>
    </div>
    <div style={{ display: 'flex', flexDirection: 'column', marginBottom: '15px', color: 'white' }}>
      "white"
      <div style={{ fontWeight: 100 }}>predefined color names</div>
    </div>
    <div style={{ display: 'flex', flexDirection: 'column', marginBottom: '15px', color: 'currentcolor' }}>
      should be red
      <div style={{ fontWeight: 100 }}>"currentcolor"</div>
    </div>
  </div>
</div>`,
    },
    {
      id: 'patterns',
      title: 'Patterns',
      description:
        'Stripes, grid paper, dots and a checkerboard from repeating gradients.',
      code: `// Patterns made of gradients: each tile is one to four background layers,
// tiled with backgroundSize. No images needed.

() => {
  const tiles = [
    {
      name: 'Stripes',
      css: 'repeating-linear',
      style: {
        backgroundImage:
          'repeating-linear-gradient(-45deg, #f97316 0 10px, #ffedd5 10px 20px)',
      },
    },
    {
      name: 'Grid paper',
      css: 'linear × 4',
      style: {
        backgroundColor: '#f8fafc',
        backgroundImage:
          'linear-gradient(#93c5fd 1px, transparent 1px), linear-gradient(90deg, #93c5fd 1px, transparent 1px), linear-gradient(#dbeafe 1px, transparent 1px), linear-gradient(90deg, #dbeafe 1px, transparent 1px)',
        backgroundSize: '40px 40px, 40px 40px, 8px 8px, 8px 8px',
      },
    },
    {
      name: 'Dots',
      css: 'radial',
      style: {
        backgroundColor: '#1e1b4b',
        backgroundImage: 'radial-gradient(circle, #a5b4fc 22%, transparent 26%)',
        backgroundSize: '14px 14px',
      },
    },
    {
      name: 'Checkerboard',
      css: 'repeating-conic',
      style: {
        backgroundImage: 'repeating-conic-gradient(#18181b 0 25%, #fafafa 0 50%)',
        backgroundSize: '28px 28px',
      },
    },
  ]
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        padding: '44px 48px',
        boxSizing: 'border-box',
        backgroundColor: '#ffffff',
        color: '#18181b',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 28 }}>
        <div style={{ fontSize: 36, fontWeight: 700, letterSpacing: -1.2 }}>Surface patterns</div>
        <div style={{ fontSize: 16, color: '#71717a' }}>No images, only gradients</div>
      </div>
      <div style={{ display: 'flex', gap: 20, flex: 1 }}>
        {tiles.map((tile) => (
          <div key={tile.name} style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
            <div
              style={{
                display: 'flex',
                flex: 1,
                borderRadius: 16,
                border: '1px solid #e4e4e7',
                ...tile.style,
              }}
            />
            <div style={{ fontSize: 18, fontWeight: 700, marginTop: 14 }}>{tile.name}</div>
            <div style={{ fontSize: 13, fontFamily: 'Geist Mono', color: '#71717a', marginTop: 4 }}>
              {tile.css}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
`,
    },
    {
      id: 'masks',
      title: 'Masks',
      description:
        'A scene masked by a word with element(#id), and a reflection faded with a gradient mask.',
      code: `// maskImage: element(#word) cuts a gradient landscape to the shape of a
// word, and a linear-gradient mask fades its mirrored reflection.

() => {
  const Scene = () => (
    <div style={{ display: 'flex', position: 'absolute', inset: 0, backgroundImage: 'linear-gradient(#ff7e5f, #feb47b 45%, #ffe29f 62%)' }}>
      <div style={{ position: 'absolute', left: 470, top: 40, width: 120, height: 120, borderRadius: 60, backgroundColor: '#fff6d5' }} />
      <div style={{ position: 'absolute', inset: 0, backgroundColor: '#7b3f61', clipPath: 'polygon(0 100%, 0 62%, 18% 38%, 30% 52%, 46% 22%, 62% 50%, 74% 36%, 100% 64%, 100% 100%)' }} />
      <div style={{ position: 'absolute', inset: 0, backgroundColor: '#2d1b3d', clipPath: 'polygon(0 100%, 0 78%, 22% 60%, 38% 74%, 56% 52%, 80% 76%, 100% 66%, 100% 100%)' }} />
    </div>
  )
  const word = {
    display: 'flex',
    position: 'absolute',
    left: 0,
    width: 800,
    height: 170,
    maskImage: 'element(#word)',
    maskSize: '800px 170px',
    maskRepeat: 'no-repeat',
  }
  return (
    <div style={{ display: 'flex', width: '100%', height: '100%', backgroundColor: '#120c1c', color: '#f5e9dc' }}>
      {/* The mask: drawn below the image, so it isn't visible itself. */}
      <div
        id="word"
        style={{
          position: 'absolute',
          top: 400,
          left: 0,
          width: 800,
          height: 170,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 200,
          fontWeight: 700,
          letterSpacing: -10,
          color: 'black',
        }}
      >
        Summit
      </div>
      <div style={{ position: 'absolute', top: 34, left: 0, right: 0, display: 'flex', justifyContent: 'center', fontSize: 18, fontWeight: 700 }}>
        The high route
      </div>
      <div style={{ ...word, top: 66 }}>
        <Scene />
      </div>
      {/* The reflection: flipped, and faded with a second, gradient mask. */}
      <div
        style={{
          ...word,
          top: 202,
          transform: 'scaleY(-1)',
          maskImage: 'element(#word), linear-gradient(to bottom, rgba(0, 0, 0, 0.55), transparent 55%)',
          maskSize: '800px 170px, 100% 100%',
          maskComposite: 'intersect',
        }}
      >
        <Scene />
      </div>
      <div style={{ position: 'absolute', bottom: 30, left: 0, right: 0, display: 'flex', justifyContent: 'center', fontSize: 16, color: '#b9a7b8' }}>
        Twelve passes above 3,000 m · Autumn 2026
      </div>
    </div>
  )
}
`,
    },
    {
      id: 'blend-modes',
      title: 'Blend modes',
      description:
        'A duotone with backgroundBlendMode and overprinted type with mixBlendMode.',
      code: `// backgroundBlendMode turns a grayscale gradient scene into a duotone;
// mixBlendMode: multiply overprints the type like riso inks.

<div style={{ display: 'flex', width: '100%', height: '100%', backgroundColor: '#f4efe6' }}>
  <div
    style={{
      display: 'flex',
      width: 360,
      height: '100%',
      // Top to bottom: dark ink (screen), light ink (multiply), then the scene.
      backgroundImage: [
        'linear-gradient(#1f2a6b, #1f2a6b)',
        'linear-gradient(#ff8a5b, #ff8a5b)',
        'radial-gradient(circle at 68% 30%, #fff 0 13%, rgba(255, 255, 255, 0) 13.5%)',
        'linear-gradient(200deg, transparent 58%, #6b6b6b 58%)',
        'linear-gradient(150deg, transparent 66%, #2a2a2a 66%)',
        'linear-gradient(#9a9a9a, #f2f2f2 70%)',
      ].join(', '),
      backgroundBlendMode: 'screen, multiply, normal, normal, normal, normal',
    }}
  />
  <div style={{ display: 'flex', flexDirection: 'column', flex: 1, padding: '40px 44px', color: '#1f2a6b' }}>
    <div style={{ fontSize: 18, fontWeight: 700 }}>Studio open house</div>
    <div style={{ display: 'flex', position: 'relative', height: 200, marginTop: 16 }}>
      <div style={{ position: 'absolute', top: 0, left: 0, fontSize: 120, fontWeight: 700, letterSpacing: -6, lineHeight: 1, color: '#ff48b0', mixBlendMode: 'multiply' }}>
        Riso
      </div>
      <div style={{ position: 'absolute', top: 60, left: 26, fontSize: 120, fontWeight: 700, letterSpacing: -6, lineHeight: 1, color: '#00a0c6', mixBlendMode: 'multiply' }}>
        night
      </div>
      <div style={{ position: 'absolute', top: 22, left: 236, width: 116, height: 116, borderRadius: 58, backgroundColor: '#ffe800', mixBlendMode: 'multiply' }} />
    </div>
    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 'auto', fontSize: 17 }}>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ fontWeight: 700 }}>Fri 14 March, 7 pm</div>
        <div>Print your own poster in three inks</div>
      </div>
      <div style={{ fontWeight: 700 }}>Free</div>
    </div>
  </div>
</div>
`,
    },
    {
      id: 'modern-colors',
      title: 'Modern colors',
      description:
        'A palette generated with oklch(), and color-mix() in two color spaces.',
      code: `// oklch() keeps lightness even across hues, so one loop makes a whole
// palette. color-mix() blends colors, here in oklch and in srgb.

() => {
  const hues = [
    { name: 'Rose', h: 15 },
    { name: 'Amber', h: 75 },
    { name: 'Teal', h: 185 },
    { name: 'Indigo', h: 275 },
  ]
  const steps = [0.95, 0.88, 0.8, 0.72, 0.64, 0.56, 0.48, 0.4, 0.32]
  const mixes = [0, 12.5, 25, 37.5, 50, 62.5, 75, 87.5, 100]
  const label = { width: 96, fontSize: 14, color: '#52525b' }
  const cell = { display: 'flex', flex: 1, height: 38, borderRadius: 8 }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', padding: '36px 44px', boxSizing: 'border-box', backgroundColor: '#fafaf9', color: '#18181b' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 20 }}>
        <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: -1 }}>One loop, four ramps</div>
        <div style={{ fontSize: 14, fontFamily: 'Geist Mono', color: '#71717a' }}>oklch(L C h)</div>
      </div>
      {hues.map((hue) => (
        <div key={hue.name} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
          <div style={label}>{hue.name}</div>
          {steps.map((l) => (
            <div key={l} style={{ ...cell, backgroundColor: 'oklch(' + l + ' ' + (0.05 + 0.12 * Math.sin(Math.PI * l)) + ' ' + hue.h + ')' }} />
          ))}
        </div>
      ))}
      <div style={{ display: 'flex', height: 1, backgroundColor: '#e4e4e7', margin: '10px 0 16px' }} />
      {['oklch', 'srgb'].map((space) => (
        <div key={space} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
          <div style={{ ...label, fontFamily: 'Geist Mono', fontSize: 13 }}>{'in ' + space}</div>
          {mixes.map((p) => (
            <div key={p} style={{ ...cell, height: 30, backgroundColor: 'color-mix(in ' + space + ', #2563eb, #f59e0b ' + p + '%)' }} />
          ))}
        </div>
      ))}
    </div>
  )
}
`,
    },
  ],
}

export default category
