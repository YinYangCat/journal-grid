#import "common.typ": day-color, draw-grid, emit-spread, nav-link, pdf-anchor

#let render-monthly-tracker(spread, plan, th) = {
  let habits = spread.habits
  let total-cols = habits.len() + spread.blank_rows
  let col-count = calc.max(1, total-cols)

  let left-page = block(width: 100%, height: 100%, {
    pdf-anchor(spread.anchor, spread.bookmark, level: 1, enabled: plan.goodnotes.bookmarks)

    grid(
      columns: (1fr,),
      rows: (auto, 1fr),
      {
        grid(
          columns: (1fr, auto),
          align: bottom,
          {
            text(size: 10.5pt, weight: "semibold", fill: th.ink)[#spread.month_name ]
            text(size: 8.5pt, fill: th.muted)[#spread.year]
          },
          {
            if plan.nav.yearly_anchor != none {
              nav-link(
                plan.nav.yearly_anchor,
                text(size: 6pt, fill: th.muted)[Overview],
                enabled: plan.goodnotes.hyperlinks,
              )
            }
            if spread.first_week_anchor != none {
              text(size: 6pt, fill: th.rule)[ · ]
              nav-link(
                spread.first_week_anchor,
                text(size: 6pt, weight: "medium", fill: th.accent)[Weeks →],
                enabled: plan.goodnotes.hyperlinks,
              )
            }
          },
        )
        v(2pt)
        line(length: 100%, stroke: 0.6pt + th.rule)
        v(2.5pt)
      },
      layout(avail => {
        let header-labels = (
          ..habits,
          ..range(0, spread.blank_rows).map(_ => ""),
        )
        let header-h = 18mm
        let body-h = avail.height - header-h
        let day-count = spread.days.len()
        let row-h = body-h / day-count
        let date-col-w = 11mm
        let habit-col-w = (avail.width - date-col-w) / col-count

        stack(
          dir: ttb,
          spacing: 0pt,
          box(width: avail.width, height: header-h, {
            place(bottom + left, dy: -1.5pt, text(size: 5.5pt, weight: "semibold", fill: th.muted)[DAY])
            for (idx, label-text) in header-labels.enumerate() {
              let x = date-col-w + idx * habit-col-w
              place(
                top + left,
                dx: x,
                line(start: (0pt, 0pt), end: (0pt, header-h), stroke: 0.35pt + th.grid),
              )
              place(
                bottom + left,
                dx: x + habit-col-w / 2 - 2.5pt,
                dy: -1.5pt,
                rotate(-90deg, origin: bottom + left, reflow: false, {
                  box(width: header-h - 2mm, text(size: 5.5pt, weight: "medium", fill: th.ink)[#label-text])
                }),
              )
            }
            place(bottom + left, line(length: avail.width, stroke: 0.6pt + th.rule))
          }),
          ..spread.days.map(d => {
            let bg = if d.is_weekend { th.weekend } else { none }
            let dc = day-color(d, th)
            box(
              width: avail.width,
              height: row-h,
              fill: bg,
              stroke: (bottom: 0.3pt + th.grid),
              {
                place(
                  left + horizon,
                  dx: 0.5pt,
                  {
                    text(size: 5.8pt, weight: "semibold", fill: dc)[#str(d.day)]
                    h(2pt)
                    text(size: 5pt, fill: if d.is_weekend { dc } else { th.muted })[#d.day_short.slice(0, 2)]
                  },
                )
                for c in range(0, col-count) {
                  let x = date-col-w + c * habit-col-w
                  place(top + left, dx: x, line(start: (0pt, 0pt), end: (0pt, row-h), stroke: 0.3pt + th.grid))
                }
              },
            )
          }),
        )
      }),
    )
  })

  let right-page = block(width: 100%, height: 100%, {
    grid(
      columns: (1fr,),
      rows: (auto, 1fr),
      {
        grid(
          columns: (1fr, auto),
          align: bottom,
          text(size: 9pt, weight: "semibold", fill: th.ink)[#spread.month_name Focus],
          text(size: 6.5pt, fill: th.muted)[#spread.title],
        )
        v(2pt)
        line(length: 100%, stroke: 0.6pt + th.rule)
        v(4pt)
        if spread.show_goals_box {
          text(size: 6pt, weight: "semibold", fill: th.muted)[TOP PRIORITIES]
          v(2pt)
          stack(
            dir: ttb,
            spacing: 0pt,
            ..range(0, 4).map(_ =>
              box(
                width: 100%,
                height: 8.5mm,
                stroke: (bottom: 0.4pt + th.rule),
                {
                  place(left + horizon, rect(width: 2.6mm, height: 2.6mm, radius: 0.5pt, stroke: 0.5pt + th.rule))
                },
              )
            ),
          )
          v(5pt)
        }
        if spread.show_notes_box {
          text(size: 6pt, weight: "semibold", fill: th.muted)[NOTES & REFLECTION]
          v(2pt)
        }
      },
      if spread.show_notes_box {
        layout(avail => {
          box(
            width: avail.width,
            height: avail.height,
            stroke: 0.45pt + th.rule,
            draw-grid(
              avail.width,
              avail.height,
              pitch-mm: plan.grid.pitch_mm,
              style: plan.grid.style,
              th: th,
            ),
          )
        })
      } else {
        []
      },
    )
  })

  emit-spread(plan.paper, th, left-page, right-page)
}
