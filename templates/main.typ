// Universal Tabular Journal Engine — Typst entrypoint.
// Shared identically by CLI `typst compile` and browser `typst.ts` WASM.

#import "table.typ": *

#let plan-path = sys.inputs.at("plan", default: "/plan.json")
#let plan = json(plan-path)
#let th = make-theme(plan.theme)
#let paper = plan.paper
#let links = plan.goodnotes.hyperlinks
#let bm = plan.goodnotes.bookmarks
#let pw = paper.width_mm * 1mm
#let ph = paper.height_mm * 1mm

#set text(font: th.font, fill: th.ink, size: 7pt)
#set par(leading: 0.45em, justify: false)

#let imp = plan.at("imposition", default: none)

#if imp != none {
  for sheet in imp.sheets {
    emit-imposed-sheet(imp, sheet, th)
  }
} else {
  for unit in plan.units {
    if unit.kind == "single" {
      emit-single-page(paper, th, {
        pdf-anchor(unit.anchor, unit.bookmark, level: unit.bookmark_level, enabled: bm)
        render-node("cell", unit.page, pw, ph, th, links)
      })
    } else {
      let left-body = {
        pdf-anchor(unit.anchor, unit.bookmark, level: unit.bookmark_level, enabled: bm)
        render-node("cell", unit.left, pw, ph, th, links)
      }
      let right-body = {
        render-node("cell", unit.right, pw, ph, th, links)
      }
      emit-spread(paper, th, left-body, right-body)
    }
  }
}
