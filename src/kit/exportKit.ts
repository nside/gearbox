import { serialize as serializeStl } from '@jscad/stl-serializer'
import { serialize as serialize3mf } from '@jscad/3mf-serializer'
import type Geom3 from '@jscad/modeling/src/geometries/geom3/type'
import JSZip from 'jszip'
import { saveAs } from 'file-saver'
import { crankSolid, driverPinSolid } from '../gear/crank'
import { gearSolid, pinsSolid, plateSolid } from '../gear/gearSolid'
import type { KitSettings, PlacedGear } from '../gear/types'

function toArrayBuffer(data: unknown): ArrayBuffer {
  if (data instanceof ArrayBuffer) return data
  if (ArrayBuffer.isView(data)) {
    const view = data as ArrayBufferView
    return view.buffer.slice(
      view.byteOffset,
      view.byteOffset + view.byteLength,
    ) as ArrayBuffer
  }
  if (Array.isArray(data)) {
    const parts = data.map((p) => {
      if (typeof p === 'string') return new TextEncoder().encode(p)
      if (p instanceof ArrayBuffer) return new Uint8Array(p)
      if (ArrayBuffer.isView(p))
        return new Uint8Array(p.buffer, p.byteOffset, p.byteLength)
      return new TextEncoder().encode(String(p))
    })
    const total = parts.reduce((n, p) => n + p.length, 0)
    const out = new Uint8Array(total)
    let offset = 0
    for (const p of parts) {
      out.set(p, offset)
      offset += p.length
    }
    return out.buffer
  }
  if (typeof data === 'string') {
    return new TextEncoder().encode(data).buffer
  }
  throw new Error('Format de sérialisation inconnu')
}

function stlBuffer(geom: Geom3): ArrayBuffer {
  return toArrayBuffer(serializeStl({ binary: true }, geom))
}

function threemfBuffer(geom: Geom3): ArrayBuffer {
  return toArrayBuffer(
    serialize3mf({ unit: 'millimeter', compress: true }, geom),
  )
}

export async function exportKitZip(
  gears: PlacedGear[],
  kit: KitSettings,
): Promise<void> {
  const zip = new JSZip()
  const dossier = zip.folder('kit-engrenages')!

  gears.forEach((g, i) => {
    const isDriver = i === 0
    const solid = gearSolid(g, { crankPegs: isDriver })
    const n = i + 1
    const suffix = isDriver ? '-moteur' : ''
    dossier.file(
      `engrenage-${n}-${g.teeth}dents${suffix}.stl`,
      stlBuffer(solid),
    )
    dossier.file(
      `engrenage-${n}-${g.teeth}dents${suffix}.3mf`,
      threemfBuffer(solid),
    )
  })

  // Crank for the main (driver) gear
  const crank = crankSolid(kit)
  dossier.file('manivelle.stl', stlBuffer(crank))
  dossier.file('manivelle.3mf', threemfBuffer(crank))

  // Longer pin for the driver so the crank fits above the gear
  dossier.file('broche-moteur.stl', stlBuffer(driverPinSolid(kit)))
  dossier.file('broche-moteur.3mf', threemfBuffer(driverPinSolid(kit)))

  // One universal plate — optional (rarely printed)
  if (kit.includePlate) {
    const plate = plateSolid(kit)
    dossier.file('plaque-universelle.stl', stlBuffer(plate))
    dossier.file('plaque-universelle.3mf', threemfBuffer(plate))
  }

  // Removable pins: one per gear + a couple spares
  const pinCount = Math.max(gears.length + 2, 4)
  const pins = pinsSolid(pinCount, kit)
  dossier.file(`broches-x${pinCount}.stl`, stlBuffer(pins))
  dossier.file(`broches-x${pinCount}.3mf`, threemfBuffer(pins))

  // Single pin for reprints
  dossier.file('broche.stl', stlBuffer(pinsSolid(1, kit)))

  const blob = await zip.generateAsync({ type: 'blob' })
  saveAs(blob, 'kit-engrenages.zip')
}
