// Unified Block-Grid layout engine for Typst (shared by CLI and browser typst.ts).

#let make-theme(t) = (
  font: t.font_family,
  ink: rgb(t.ink),
  muted: rgb(t.muted),
  accent: rgb(t.accent),
  sat: rgb(t.saturday_accent),
  grid: rgb(t.grid_line),
  rule: rgb(t.rule_line),
  surface: rgb(t.surface),
  weekend: rgb(t.weekend_tint),
)

#let day-color(day, th) = {
  if day.is_sunday { th.accent }
  else if day.is_saturday { th.sat }
  else { th.ink }
}

#let to-track(sz) = {
  if sz.unit == "mm" { sz.value * 1mm } else { sz.value * 1fr }
}

#let pdf-anchor(anchor-name, bookmark-title, level: 1, enabled: true) = {
  let target = if enabled and bookmark-title != "" {
    hide(heading(level: level, outlined: false, bookmarked: true)[#bookmark-title])
  } else {
    box(width: 0pt, height: 0pt)
  }
  place(top + left, [#target #label(anchor-name)])
}

#let nav-link(target-anchor, body, enabled: true) = {
  if enabled and target-anchor != none and target-anchor != "" {
    link(label(target-anchor), body)
  } else {
    body
  }
}

// Fast vector grid via Typst tiling() — 1 rectangle primitive per block.
#let draw-grid(spacing-mm: 3.55, style: "square", border: true, th: none) = {
  let step = spacing-mm * 1mm
  let fill-pat = if style == "square" {
    tiling(size: (step, step), {
      place(bottom + left, line(length: step, stroke: 0.3pt + th.grid))
      place(top + right, line(start: (0pt, 0pt), end: (0pt, step), stroke: 0.3pt + th.grid))
    })
  } else if style == "lined" {
    tiling(size: (step, step), {
      place(bottom + left, line(length: step, stroke: 0.35pt + th.grid))
    })
  } else if style == "dot" {
    tiling(size: (step, step), {
      place(center + horizon, circle(radius: 0.35pt, fill: th.rule))
    })
  } else {
    none
  }

  rect(
    width: 100%,
    height: 100%,
    fill: fill-pat,
    stroke: if border { 0.4pt + th.rule } else { none },
  )
}

#let render-mini-calendar-inner(cal, th, hyperlinks: true, compact: false) = {
  let fs = if compact { 4.8pt } else { 5.8pt }
  let title-fs = if compact { 5.6pt } else { 7.2pt }
  let row-gap = if compact { 1.2pt } else { 2pt }

  block(width: 100%, {
    align(left, nav-link(
      cal.target_anchor,
      text(size: title-fs, weight: "semibold", fill: th.ink)[#cal.short_label #cal.year],
      enabled: hyperlinks,
    ))
    v(1.5pt)
    grid(
      columns: (1fr,) * 7,
      row-gutter: row-gap,
      align: center + horizon,
      ..cal.weekday_headers.map(h => text(size: fs * 0.9, weight: "medium", fill: th.muted)[#h]),
      ..cal.weeks.flatten().map(cell => {
        if cell.day == none {
          []
        } else {
          let clr = if cell.is_sunday { th.accent } else if cell.is_saturday { th.sat } else { th.ink }
          let hl = cell.at("in_current_week", default: false)
          if hl {
            box(
              fill: th.weekend,
              radius: 1.2pt,
              inset: (x: 1pt, y: 0.6pt),
              text(size: fs, weight: "bold", fill: clr)[#cell.day],
            )
          } else {
            text(size: fs, fill: clr)[#cell.day]
          }
        }
      }),
    )
  })
}

#let render-leaf(node, plan, th) = {
  let links = plan.goodnotes.hyperlinks

  if node.kind == "cover" {
    box(width: 100%, height: 100%, clip: true, {
      v(1fr)
      align(left, {
        if node.year_label != "" {
          text(size: 32pt, weight: "bold", fill: th.accent, tracking: -0.02em)[#node.year_label]
          v(6pt)
        }
        line(length: 28mm, stroke: 1.2pt + th.ink)
        v(10pt)
        text(size: 16pt, weight: "semibold", fill: th.ink)[#node.title]
        if node.subtitle != "" {
          v(4pt)
          text(size: 8.5pt, fill: th.muted)[#node.subtitle]
        }
      })
      v(2fr)
      if node.at("show_meta", default: false) {
        align(left, {
          text(size: 6.5pt, fill: th.muted)[#node.date_range_label]
          v(2pt)
          text(size: 6pt, fill: th.muted)[
            #plan.paper.width_mm × #plan.paper.height_mm mm · #plan.grid.spacing_mm mm #plan.grid.style
          ]
        })
      }
    })
  } else if node.kind == "header" {
    box(width: 100%, height: 100%, clip: true, {
      align(bottom, {
        grid(
          columns: (1fr, auto),
          align: bottom,
          nav-link(
            node.title_anchor,
            text(size: 9.5pt, weight: "semibold", fill: th.ink)[#node.title],
            enabled: links,
          ),
          {
            let parts = ()
            if node.right != "" {
              parts.push(text(size: 6.5pt, fill: th.muted)[#node.right])
            }
            if node.overview_anchor != none {
              parts.push(nav-link(
                node.overview_anchor,
                text(size: 6pt, fill: th.muted)[Overview],
                enabled: links,
              ))
            }
            if node.next_anchor != none {
              parts.push(nav-link(
                node.next_anchor,
                text(size: 6pt, weight: "medium", fill: th.accent)[#node.next_label],
                enabled: links,
              ))
            }
            if node.badge != "" {
              parts.push(box(
                fill: th.weekend,
                radius: 1.5pt,
                inset: (x: 3pt, y: 1.2pt),
                text(size: 6pt, weight: "semibold", fill: th.muted)[#node.badge],
              ))
            }
            parts.join(text(size: 6pt, fill: th.rule)[ · ])
          },
        )
        v(2pt)
        line(length: 100%, stroke: 0.6pt + th.rule)
      })
    })
  } else if node.kind == "yearly_grid" {
    let cols = calc.max(1, node.columns)
    let rows = calc.ceil(node.months.len() / cols)
    let dense = cols >= 3 or rows > 4
    box(width: 100%, height: 100%, clip: true, {
      grid(
        columns: (1fr,) * cols,
        column-gutter: 5pt,
        row-gutter: if dense { 5pt } else { 8pt },
        ..node.months.map(m =>
          render-mini-calendar-inner(m, th, hyperlinks: links, compact: dense)
        ),
      )
    })
  } else if node.kind == "month_grid" {
    let cal = node.calendar
    let col-start = if node.half == "right" { 4 } else { 0 }
    let col-count = if node.half == "left" { 4 } else if node.half == "right" { 3 } else { 7 }
    let row-count = calc.max(1, cal.weeks.len())

    box(width: 100%, height: 100%, clip: true, {
      grid(
        columns: (1fr,) * col-count,
        rows: (4.5mm, ..(1fr,) * row-count),
        ..range(col-start, col-start + col-count).map(c =>
          align(center + horizon, text(size: 6pt, weight: "semibold", fill: th.muted)[#cal.weekday_headers.at(c)])
        ),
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
      )
    })
  } else if node.kind == "habit_month" {
    let cols = if node.columns.len() > 0 { node.columns } else { ((name: "", width: 1),) }
    let total-units = cols.fold(0, (acc, c) => acc + c.width)

    box(width: 100%, height: 100%, clip: true, layout(avail => {
      let header-h = 18mm
      let body-h = calc.max(10mm, avail.height - header-h)
      let row-h = body-h / calc.max(1, node.days.len())
      let date-col-w = 11mm
      let unit-w = (avail.width - date-col-w) / calc.max(1, total-units)

      // Precompute x-offset and width for each habit column
      let col-spans = ()
      let cursor-x = date-col-w
      for c in cols {
        let cw = c.width * unit-w
        col-spans.push((x: cursor-x, w: cw, name: c.name))
        cursor-x += cw
      }

      stack(
        dir: ttb,
        spacing: 0pt,
        box(width: avail.width, height: header-h, {
          place(bottom + left, dy: -1.5pt, text(size: 5.5pt, weight: "semibold", fill: th.muted)[DAY])
          for span in col-spans {
            place(top + left, dx: span.x, line(start: (0pt, 0pt), end: (0pt, header-h), stroke: 0.35pt + th.grid))
            place(
              bottom + left,
              dx: span.x + span.w / 2 - 2.5pt,
              dy: -1.5pt,
              rotate(-90deg, origin: bottom + left, reflow: false, {
                box(width: header-h - 2mm, text(size: 5.5pt, weight: "medium", fill: th.ink)[#span.name])
              }),
            )
          }
          place(bottom + left, line(length: avail.width, stroke: 0.6pt + th.rule))
        }),
        ..node.days.map(d => {
          let bg = if d.is_weekend { th.weekend } else { none }
          let dc = day-color(d, th)
          box(
            width: avail.width,
            height: row-h,
            fill: bg,
            stroke: (bottom: 0.3pt + th.grid),
            {
              place(left + horizon, dx: 0.5pt, {
                text(size: 5.8pt, weight: "semibold", fill: dc)[#str(d.day)]
                h(2pt)
                text(size: 5pt, fill: if d.is_weekend { dc } else { th.muted })[#d.day_short.slice(0, 2)]
              })
              for span in col-spans {
                place(top + left, dx: span.x, line(start: (0pt, 0pt), end: (0pt, row-h), stroke: 0.3pt + th.grid))
              }
            },
          )
        }),
      )
    }))
  } else if node.kind == "habit_week" {
    let row-count = node.habits.len() + 1
    box(width: 100%, height: 100%, clip: true, {
      grid(
        columns: (1fr, ..(4.6mm,) * 7),
        rows: (1fr,) * row-count,
        align: center + horizon,
        stroke: 0.3pt + th.grid,
        align(left, pad(left: 2pt, text(size: 5.5pt, weight: "semibold", fill: th.muted)[HABIT])),
        ..node.days.map(d => text(size: 5.2pt, weight: "semibold", fill: day-color(d, th))[#d.day_short.slice(0, 1)]),
        ..node.habits.map(hb => (
          align(left, pad(left: 2pt, text(size: 5.8pt, fill: th.ink)[#hb])),
          ..(none,) * 7,
        )).flatten(),
      )
    })
  } else if node.kind == "week_days" {
    box(width: 100%, height: 100%, clip: true, layout(avail => {
      let row-h = avail.height / 7
      stack(
        dir: ttb,
        spacing: 0pt,
        ..node.days.enumerate().map(((idx, d)) => {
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
      )
    }))
  } else if node.kind == "mini_calendar" {
    box(width: 100%, height: 100%, clip: true, {
      render-mini-calendar-inner(node.calendar, th, hyperlinks: links, compact: true)
    })
  } else if node.kind == "checklist" {
    let rows = calc.max(1, node.rows)
    box(width: 100%, height: 100%, clip: true, {
      grid(
        columns: (1fr,),
        rows: if node.title != "" { (auto, 1fr) } else { (1fr,) },
        row-gutter: 2pt,
        ..if node.title != "" {
          (text(size: 5.8pt, weight: "semibold", fill: th.muted)[#node.title],)
        } else { () },
        grid(
          columns: (1fr,),
          rows: (1fr,) * rows,
          ..range(0, rows).map(_ =>
            box(
              width: 100%,
              height: 100%,
              stroke: (bottom: 0.4pt + th.rule),
              place(left + horizon, rect(width: 2.5mm, height: 2.5mm, radius: 0.5pt, stroke: 0.5pt + th.rule)),
            )
          ),
        ),
      )
    })
  } else if node.kind == "grid" {
    box(width: 100%, height: 100%, clip: true, {
      grid(
        columns: (1fr,),
        rows: if node.title != "" { (auto, 1fr) } else { (1fr,) },
        row-gutter: 2pt,
        ..if node.title != "" {
          (text(size: 5.8pt, weight: "semibold", fill: th.muted)[#node.title],)
        } else { () },
        draw-grid(spacing-mm: node.spacing_mm, style: node.style, border: node.border, th: th),
      )
    })
  }
}

#let render-nodes(nodes, axis, gap-mm, plan, th) = {
  let tracks = nodes.map(n => to-track(n.size))
  let children = nodes.map(n => {
    if n.kind == "container" {
      render-nodes(n.items, n.axis, n.gap_mm, plan, th)
    } else {
      render-leaf(n, plan, th)
    }
  })

  if axis == "row" {
    grid(
      columns: tracks,
      rows: (1fr,),
      column-gutter: gap-mm * 1mm,
      ..children,
    )
  } else {
    grid(
      columns: (1fr,),
      rows: tracks,
      row-gutter: gap-mm * 1mm,
      ..children,
    )
  }
}

#let emit-single-page(paper, th, side: "right", body) = {
  let w = paper.width_mm * 1mm
  let h = paper.height_mm * 1mm
  let m = paper.margins_mm
  let left-m = if side == "right" { m.inner * 1mm } else { m.outer * 1mm }
  let right-m = if side == "right" { m.outer * 1mm } else { m.inner * 1mm }

  page(
    width: w,
    height: h,
    fill: th.surface,
    margin: (top: m.top * 1mm, bottom: m.bottom * 1mm, left: left-m, right: right-m),
    body,
  )
}

#let emit-spread(paper, th, left-body, right-body) = {
  let w = paper.width_mm * 1mm
  let h = paper.height_mm * 1mm
  let m = paper.margins_mm

  if paper.page_mode == "spread" {
    page(
      width: w * 2,
      height: h,
      fill: th.surface,
      margin: 0pt,
      {
        grid(
          columns: (w, w),
          rows: (h,),
          box(
            width: w,
            height: h,
            inset: (top: m.top * 1mm, bottom: m.bottom * 1mm, left: m.outer * 1mm, right: m.inner * 1mm),
            left-body,
          ),
          box(
            width: w,
            height: h,
            inset: (top: m.top * 1mm, bottom: m.bottom * 1mm, left: m.inner * 1mm, right: m.outer * 1mm),
            right-body,
          ),
        )
        place(
          top + left,
          dx: w,
          line(start: (0pt, 0pt), end: (0pt, h), stroke: (paint: th.grid, thickness: 0.4pt, dash: "dashed")),
        )
      },
    )
  } else {
    emit-single-page(paper, th, side: "left", left-body)
    emit-single-page(paper, th, side: "right", right-body)
  }
}
