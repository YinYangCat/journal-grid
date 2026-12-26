#import "common.typ": emit-single-page, pdf-anchor

#let render-cover(spread, plan, th) = {
  emit-single-page(plan.paper, th, side: "right", {
    pdf-anchor(spread.anchor, spread.bookmark, level: 1, enabled: plan.goodnotes.bookmarks)
    v(1fr)
    align(left, {
      if spread.year_label != "" {
        text(size: 32pt, weight: "bold", fill: th.accent, tracking: -0.02em)[#spread.year_label]
        v(6pt)
      }
      line(length: 28mm, stroke: 1.2pt + th.ink)
      v(10pt)
      text(size: 16pt, weight: "semibold", fill: th.ink)[#spread.title]
      if spread.subtitle != "" {
        v(4pt)
        text(size: 8.5pt, fill: th.muted)[#spread.subtitle]
      }
    })
    v(2fr)
    align(left, {
      text(size: 6.5pt, fill: th.muted)[#spread.date_range_label]
      v(2pt)
      text(size: 6pt, fill: th.muted)[
        #plan.paper.width_mm × #plan.paper.height_mm mm · #plan.grid.pitch_mm mm #plan.grid.style
      ]
    })
  })
}
