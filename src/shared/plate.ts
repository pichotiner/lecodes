import { colors } from "./ui"
import type { Dims, Opening, Verdict } from "./types"

const svg = (w: number, h: number, body: string) =>
  SvgSource(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`)

export const study = (size: Dims, opening?: Opening | null, result?: Verdict | null) => {
  const turned = !!result?.rotated && opening?.kind === "niche"
  const w = turned ? size.depth : size.width, d = turned ? size.width : size.depth
  const wall = opening?.kind === "niche" ? opening.width : w
  const k = Math.min(238 / (Math.max(w, wall) + d * .52), 110 / (size.height * .8 + d * .34))
  const W = w*k, Z = d*k, H = size.height*k*.8
  const X = (340 - (Math.max(w, wall)*k + Z*.52))/2, Y = (156 + H + Z*.34)/2
  const p = (x: number, y: number, z: number) => `${X+x+z*.52},${Y-y-z*.34}`
  const face = (pts: string[], fill: string, stroke: string) => `<polygon points="${pts.join(" ")}" fill="${fill}" stroke="${stroke}" stroke-width=".85"/>`
  const line = (a: string, b: string, c: string, sw=1) => {
    return `<path d="M${a} L${b}" stroke="${c}" stroke-width="${sw}" fill="none"/>`
  }
  const grid = Array.from({ length: 25 }, (_, i) => `<path d="M${i*18-90} 155l239-155 M${i*24-150} 155l-239-155" stroke="${colors.grid}" stroke-width=".5"/>`).join("")
  const ribs = Array.from({length: 20},(_,i)=>line(p(W*(i+1)/21,0,0),p(W*(i+1)/21,H,0),"#999fa3",.55)).join("")
  const edge = colors.outline, blue=colors.accent, r=wall*k
  let guide = ""
  if (opening?.kind === "niche" && (!result?.clearance || result.clearance.axis === "width")) {
    guide = line(p(r,0,0),p(r,H+6,0),blue)+line(p(r,H+6,0),p(r,H+6,Z),blue)
      +line(p(W,0,0),p(W,-8,0),blue)+line(p(r,0,0),p(r,-8,0),blue)+line(p(W,-5,0),p(r,-5,0),blue,1.8)
  }
  return svg(340,156,`<defs><linearGradient id="metal" x2="1" y2=".15"><stop stop-color="#51575b"/><stop offset=".53" stop-color="#8b9195"/><stop offset="1" stop-color="#3a4044"/></linearGradient></defs>
    <rect width="340" height="156" fill="${colors.card}"/>${grid}
    ${face([p(0,0,0),p(W,0,0),p(W,0,Z),p(0,0,Z)],"#324659","#445c70")}
    ${face([p(0,H,0),p(W,H,0),p(W,H,Z),p(0,H,Z)],"#bec4c8",edge)}
    ${face([p(W,0,0),p(W,H,0),p(W,H,Z),p(W,0,Z)],"#484e52",edge)}
    ${face([p(0,0,0),p(W,0,0),p(W,H,0),p(0,H,0)],"url(#metal)",edge)}${ribs}${guide}
    <path d="M10 22V10h12m296 0h12v12M10 134v12h12m296 0h12v-12" stroke="${colors.guide}" fill="none"/>`)
}

export const divider = () => UIColumn().style({ height: 1, width: "100%", backgroundColor: colors.line })

export const plate = (size: Dims, opening?: Opening | null, result?: Verdict | null) =>
  UIImage(study(size,opening,result)).style({ width: "100%", aspectRatio: 340/156, objectFit: "contain", borderRadius: 10 })
