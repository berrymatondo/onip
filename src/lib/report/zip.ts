/**
 * Archive ZIP minimale pour les formats Office (.xlsx, .docx).
 * Les fichiers texte sont compressés (deflate, via CompressionStream du navigateur) ;
 * les images, déjà compressées, et les navigateurs sans CompressionStream utilisent le stockage simple.
 */

const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

function crc32(data: Uint8Array) {
  let c = 0xffffffff
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

async function deflateRaw(data: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === "undefined") return null
  try {
    const stream = new Blob([data as BlobPart]).stream().pipeThrough(new CompressionStream("deflate-raw"))
    return new Uint8Array(await new Response(stream).arrayBuffer())
  } catch {
    return null
  }
}

export type ZipEntry = { path: string; data: string | Uint8Array }

export async function zip(entries: ZipEntry[]): Promise<Uint8Array> {
  const enc = new TextEncoder()
  const files = await Promise.all(
    entries.map(async (e) => {
      const name = enc.encode(e.path)
      const raw = typeof e.data === "string" ? enc.encode(e.data) : e.data
      const packed = /\.(png|jpe?g)$/i.test(e.path) ? null : await deflateRaw(raw)
      const useDeflate = !!packed && packed.length < raw.length
      return { name, raw, body: useDeflate ? packed! : raw, method: useDeflate ? 8 : 0, crc: crc32(raw) }
    })
  )
  const dosTime = 0
  const dosDate = ((2026 - 1980) << 9) | (1 << 5) | 1
  const chunks: Uint8Array[] = []
  const central: Uint8Array[] = []
  let offset = 0
  for (const f of files) {
    const local = new DataView(new ArrayBuffer(30))
    local.setUint32(0, 0x04034b50, true)
    local.setUint16(4, 20, true)
    local.setUint16(6, 0x0800, true) // noms en UTF-8
    local.setUint16(8, f.method, true)
    local.setUint16(10, dosTime, true)
    local.setUint16(12, dosDate, true)
    local.setUint32(14, f.crc, true)
    local.setUint32(18, f.body.length, true)
    local.setUint32(22, f.raw.length, true)
    local.setUint16(26, f.name.length, true)
    local.setUint16(28, 0, true)
    chunks.push(new Uint8Array(local.buffer), f.name, f.body)

    const cd = new DataView(new ArrayBuffer(46))
    cd.setUint32(0, 0x02014b50, true)
    cd.setUint16(4, 20, true)
    cd.setUint16(6, 20, true)
    cd.setUint16(8, 0x0800, true)
    cd.setUint16(10, f.method, true)
    cd.setUint16(12, dosTime, true)
    cd.setUint16(14, dosDate, true)
    cd.setUint32(16, f.crc, true)
    cd.setUint32(20, f.body.length, true)
    cd.setUint32(24, f.raw.length, true)
    cd.setUint16(28, f.name.length, true)
    cd.setUint32(42, offset, true)
    central.push(new Uint8Array(cd.buffer), f.name)
    offset += 30 + f.name.length + f.body.length
  }
  const cdSize = central.reduce((a, c) => a + c.length, 0)
  const end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, 0x06054b50, true)
  end.setUint16(8, files.length, true)
  end.setUint16(10, files.length, true)
  end.setUint32(12, cdSize, true)
  end.setUint32(16, offset, true)
  const all = [...chunks, ...central, new Uint8Array(end.buffer)]
  const out = new Uint8Array(all.reduce((a, c) => a + c.length, 0))
  let p = 0
  for (const c of all) {
    out.set(c, p)
    p += c.length
  }
  return out
}
