#import "common.typ": day-color, draw-grid, emit-spread, nav-link, pdf-anchor, render-mini-calendar

// Signature Hobonichi Weeks 2-page spread:
// Left page = 7 horizontal day rows + optional mini-calendar
// Right page = full grid / lined / split mini-tracker + notes
#let render-weekly-hobonichi(spread, plan, th) = {
  let wk = spread.week

  let left-page = block(width: 100%, height: 100%, {
    pdf-anchor(spread.anchor, spread.bookmark, level: 2, enabled: plan.goodnotes.bookmarks)

    grid(
      columns: (1fr,),
      rows: (auto, 1fr),
      {
        grid(
          columns: (1fr, auto),
          align: bottom,
          {
            nav-link(
              spread.month_anchor,
              text(size: 9pt, weight: "semibold", fill: th.ink)[#spread.month_short #spread.year],
              enabled: plan.goodnotes.hyperlinks,
            )
            text(size: 7.5pt, fill: th.muted)[ · #wk.header_range]
          },
          if spread.show_week_number {
            box(
              fill: th.weekend,
              radius: 1.5pt,
              inset: (x: 3pt, y: 1.2pt),
              text(size: 6pt, weight: "semibold", fill: th.muted)[W#str(wk.iso_week)],
            )
          } else {
            []
          },
        )
        v(2pt)
        line(length: 100%, stroke: 0.6pt + th.rule)
        v(2pt)
      },
      layout(avail => {
        let footer-h = if spread.mini_calendar != none { 25mm } else { 0mm }
        let rows-h = avail.height - footer-h
        let row-h = rows-h / 7

        stack(
          dir: ttb,
          spacing: 0pt,
          ..wk.days.enumerate().map(((idx, d)) => {
            let bg = if d.is_weekend { th.weekend } else { none }
            let dc = day-color(d, th)
            let dim = if d.in_range { 100% } else { 45% }

            box(
              width: avail.width,
              height: row-h,
              fill: bg,
              stroke: (bottom: if idx < 6 { 0.45pt + th.rule } else { 0.6pt + th.rule }),
              {
                place(
                  top + left,
                  dx: 1.5pt,
                  dy: 2.5pt,
                  stack(
                    dir: ttb,
                    spacing: 1pt,
                    text(size: 10pt, weight: "bold", fill: dc.transparentize(100% - dim))[#d.day],
                    text(size: 5.5pt, weight: "medium", fill: if d.is_weekend { dc } else { th.muted })[#upper(d.day_short)],
                  ),
                )
                place(
                  top + left,
                  dx: 11.5mm,
                  line(start: (0pt, 1.5mm), end: (0pt, row-h - 1.5mm), stroke: 0.35pt + th.grid),
                )
                place(
                  top + left,
                  dx: 13mm,
                  dy: row-h / 2,
                  line(
                    start: (0pt, 0pt),
                    end: (avail.width - 13.5mm, 0pt),
                    stroke: (paint: th.grid, thickness: 0.25pt, dash: "dotted"),
                  ),
                )
              },
            )
          }),
          ..if spread.mini_calendar != none {
            (
              box(width: avail.width, height: footer-h, inset: (top: 2.5mm), {
                grid(
                  columns: (32mm, 1fr),
                  column-gutter: 4mm,
                  align: top,
                  render-mini-calendar(
                    spread.mini_calendar,
                    th,
                    hyperlinks: plan.goodnotes.hyperlinks,
                    compact: true,
                  ),
                  stack(
                    dir: ttb,
                    spacing: 0pt,
                    text(size: 5.5pt, weight: "semibold", fill: th.muted)[WEEKLY FOCUS],
                    v(4.5mm),
                    line(length: 100%, stroke: 0.35pt + th.grid),
                    v(5mm),
                    line(length: 100%, stroke: 0.35pt + th.grid),
                    v(5mm),
                    line(length: 100%, stroke: 0.35pt + th.grid),
                  ),
                )
              }),
            )
          } else {
            ()
          },
        )
      }),
    )
  })

  let right-page = block(width: 100%, height: 100%, {
    let rp = spread.right_page
    grid(
      columns: (1fr,),
      rows: (auto, 1fr),
      {
        grid(
          columns: (1fr, auto),
          align: bottom,
          text(size: 8.5pt, weight: "semibold", fill: th.ink)[#rp.header_label],
          if plan.nav.yearly_anchor != none {
            nav-link(
              plan.nav.yearly_anchor,
              text(size: 6pt, fill: th.muted)[Overview],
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
        if rp.layout == "split_tracker_notes" and rp.mini_habits.len() > 0 {
          let row-h = 5.2mm
          let tracker-h = (rp.mini_habits.len() + 1) * row-h
          let rem-h = avail.height - tracker-h - 3mm
          stack(
            dir: ttb,
            spacing: 0pt,
            box(width: avail.width, height: tracker-h, {
              grid(
                columns: (1fr, ..(4.6mm,) * 7),
                rows: (row-h,) * (rp.mini_habits.len() + 1),
                align: center + horizon,
                stroke: 0.3pt + th.grid,
                align(left, pad(left: 2pt, text(size: 5.5pt, weight: "semibold", fill: th.muted)[HABIT])),
                ..wk.days.map(d => text(size: 5.2pt, weight: "semibold", fill: day-color(d, th))[#d.day_short.slice(0, 1)]),
                ..rp.mini_habits.map(h => (
                  align(left, pad(left: 2pt, text(size: 5.8pt, fill: th.ink)[#h])),
                  ..(none,) * 7,
                )).flatten(),
              )
            }),
            v(3mm),
            box(
              width: avail.width,
              height: rem-h,
              stroke: 0.4pt + th.rule,
              draw-grid(avail.width, rem-h, pitch-mm: plan.grid.pitch_mm, style: plan.grid.style, th: th),
            ),
          )
        } else {
          let style = if rp.layout == "lined" { "lined" } else { plan.grid.style }
          box(
            width: avail.width,
            height: avail.height,
            stroke: 0.4pt + th.rule,
            draw-grid(avail.width, avail.height, pitch-mm: plan.grid.pitch_mm, style: style, th: th),
          )
        }
      }),
    )
  })

  emit-spread(plan.paper, th, left-page, right-page)
}
