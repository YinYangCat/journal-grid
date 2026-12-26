#import "common.typ": emit-single-page, pdf-anchor, render-mini-calendar

#let render-yearly(spread, plan, th) = {
  emit-single-page(plan.paper, th, side: "right", {
    pdf-anchor(spread.anchor, spread.bookmark, level: 1, enabled: plan.goodnotes.bookmarks)

    // Header
    grid(
      columns: (1fr, auto),
      align: bottom,
      text(size: 11pt, weight: "semibold", fill: th.ink)[#spread.title],
      text(size: 6.5pt, fill: th.muted)[Tap a month],
    )
    v(3pt)
    line(length: 100%, stroke: 0.6pt + th.rule)
    v(6pt)

    let cols = calc.max(1, spread.columns)
    let rows = calc.ceil(spread.months.len() / cols)
    let dense = cols >= 3 or rows > 4
    grid(
      columns: (1fr,) * cols,
      column-gutter: 5pt,
      row-gutter: if dense { 5pt } else { 8pt },
      ..spread.months.map(m =>
        render-mini-calendar(
          m,
          th,
          hyperlinks: plan.goodnotes.hyperlinks,
          compact: dense,
        )
      ),
    )
  })
}
