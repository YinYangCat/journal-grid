#import "blocks.typ": emit-single-page, emit-spread, make-theme, pdf-anchor, render-nodes

#let plan-path = sys.inputs.at("plan", default: "/plan.json")
#let plan = json(plan-path)
#let th = make-theme(plan.theme)

#set document(
  title: "Journal " + str(plan.meta.year),
  author: "journal-template",
)

#set text(
  font: th.font,
  fill: th.ink,
  size: 8pt,
  number-type: "lining",
  number-width: "tabular",
)

#set par(leading: 0.55em, spacing: 0.5em)

#for unit in plan.units {
  if unit.kind == "single" {
    emit-single-page(plan.paper, th, side: unit.side, block(width: 100%, height: 100%, {
      pdf-anchor(unit.anchor, unit.bookmark, level: unit.bookmark_level, enabled: plan.goodnotes.bookmarks)
      render-nodes(unit.page, "col", 2.5, plan, th)
    }))
  } else {
    let left-body = block(width: 100%, height: 100%, {
      pdf-anchor(unit.anchor, unit.bookmark, level: unit.bookmark_level, enabled: plan.goodnotes.bookmarks)
      render-nodes(unit.left, "col", 2.5, plan, th)
    })
    let right-body = block(width: 100%, height: 100%, {
      render-nodes(unit.right, "col", 2.5, plan, th)
    })
    emit-spread(plan.paper, th, left-body, right-body)
  }
}
