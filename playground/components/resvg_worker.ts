import * as resvg from '@resvg/resvg-wasm'

const wasmPath = new URL('@resvg/resvg-wasm/index_bg.wasm', import.meta.url)
const ready = fetch(wasmPath).then((res) => resvg.initWasm(res))

self.onmessage = async (e) => {
  const { svg, width, _id } = e.data

  try {
    // The first message can arrive before the wasm has loaded.
    await ready
    const renderer = new resvg.Resvg(svg, {
      fitTo: {
        mode: 'width',
        value: width,
      },
    })
    const image = renderer.render()
    const pngBuffer = image.asPng()
    const url = URL.createObjectURL(
      new Blob([pngBuffer], { type: 'image/png' })
    )
    self.postMessage({ _id, url })
  } catch (error) {
    self.postMessage({ _id, error: String(error) })
  }
}
