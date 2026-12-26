#import "common.typ": draw-grid, emit-single-page, nav-link, pdf-anchor

#let render-notes(spread, plan, th) = {
  let side = if calc.rem(spread.page_index, 2) == 1 { "right" } else { "left" }
  emit-single-page(plan.paper, th, side: side, block(width: 100%, height: 100%, {
    pdf-anchor(spread.anchor, spread.bookmark, level: 1, enabled: plan.goodnotes.bookmarks)

    grid(
      columns: (1fr,),
      rows: (auto, 1fr),
      {
        grid(
          columns: (1fr, auto),
          align: bottom,
          text(size: 8.5pt, weight: "semibold", fill: th.ink)[#spread.title],
          {
            if plan.nav.yearly_anchor != none {
              nav-link(
                plan.nav.yearly_anchor,
                text(size: 6pt, fill: th.muted)[Overview],
                enabled: plan.goodnotes.hyperlinks,
              )
              text(size: 6pt, fill: th.rule)[ · ]
            }
            text(size: 6.5pt, fill: th.muted)[#spread.page_index / #spread.total_pages]
          },
        )
        v(2pt)
        line(length: 100%, stroke: 0.6pt + th.rule)
        v(2.5pt)
      },
      layout(avail => {
        box(
          width: avail.width,
          height: avail.height,
          stroke: 0.4pt + th.rule,
          draw-grid(
            avail.width,
            avail.height,
            pitch-mm: plan.grid.pitch_mm,
            style: spread.grid_style,
            th: th,
          ),
        )
      }),
    )
  }))
}
