#import "common.typ": day-color, draw-grid, emit-spread, nav-link, pdf-anchor

// Classic 2-page monthly calendar spread (first 4 weekdays on left, last 3 + notes on right).
#let render-monthly-calendar(spread, plan, th) = {
  let cal = spread.calendar
  let headers = cal.weekday_headers
  let left-cols = 4
  let right-cols = 3

  let render-half(col-start, col-count, is-left) = block(width: 100%, height: 100%, {
    if is-left {
      pdf-anchor(spread.anchor, spread.bookmark, level: 2, enabled: plan.goodnotes.bookmarks)
    }

    grid(
      columns: (1fr,),
      rows: (auto, 1fr),
      {
        grid(
          columns: (1fr, auto),
          align: bottom,
          if is-left {
            {
              text(size: 10.5pt, weight: "semibold", fill: th.ink)[#spread.month_name ]
              text(size: 8.5pt, fill: th.muted)[#spread.year]
            }
          } else {
            text(size: 7.5pt, fill: th.muted)[Monthly Calendar]
          },
          if not is-left and spread.first_week_anchor != none {
            nav-link(
              spread.first_week_anchor,
              text(size: 6pt, weight: "medium", fill: th.accent)[Weeks →],
              enabled: plan.goodnotes.hyperlinks,
            )
          } else {
            []
          },
        )
        v(2pt)
        line(length: 100%, stroke: 0.6pt + th.rule)
        v(2.5pt)
      },
      layout(avail => {
        let show-notes = (not is-left) and spread.show_notes_strip
        let notes-total-h = if show-notes { 36mm } else { 0mm }
        let cal-h = avail.height - notes-total-h
        let hdr-h = 5mm
        let row-count = cal.weeks.len()
        let row-h = (cal-h - hdr-h) / calc.max(1, row-count)
        let col-w = avail.width / col-count

        stack(
          dir: ttb,
          spacing: 0pt,
          grid(
            columns: (col-w,) * col-count,
            rows: (hdr-h,),
            align: center + horizon,
            ..range(col-start, col-start + col-count).map(c =>
              text(size: 6pt, weight: "semibold", fill: th.muted)[#headers.at(c)]
            ),
          ),
          grid(
            columns: (col-w,) * col-count,
            rows: (row-h,) * row-count,
            ..cal.weeks.map(week =>
              range(col-start, col-start + col-count).map(c => {
                let cell = week.at(c)
                let bg = if cell.day != none and cell.is_weekend { th.weekend } else { none }
                box(width: 100%, height: 100%, fill: bg, stroke: 0.35pt + th.grid, inset: 2pt, {
                  if cell.day != none {
                    let clr = if cell.is_sunday { th.accent } else if cell.is_saturday { th.sat } else { th.ink }
                    text(size: 6.5pt, weight: "semibold", fill: clr)[#cell.day]
                  }
                })
              })
            ).flatten(),
          ),
          ..if show-notes {
            (
              v(3mm),
              box(width: avail.width, height: 3.5mm, align(bottom + left, text(size: 5.8pt, weight: "semibold", fill: th.muted)[MONTHLY NOTES])),
              v(1mm),
              box(
                width: avail.width,
                height: notes-total-h - 7.5mm,
                stroke: 0.4pt + th.rule,
                draw-grid(
                  avail.width,
                  notes-total-h - 7.5mm,
                  pitch-mm: plan.grid.pitch_mm,
                  style: plan.grid.style,
                  th: th,
                ),
              ),
            )
          } else {
            ()
          },
        )
      }),
    )
  })

  emit-spread(plan.paper, th, render-half(0, left-cols, true), render-half(left-cols, right-cols, false))
}
