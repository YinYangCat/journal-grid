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

// Renders a circular day badge; splits cleanly into 2, 3, or 4 pie slices when calendars overlap.
#let render-day-circle(day-num, fs, badges, txt-clr) = {
  let d = fs * 1.75
  let n = badges.len()

  box(width: d, height: d, radius: 50%, clip: true, {
    if n == 1 {
      place(top + left, rect(width: d, height: d, fill: rgb(badges.at(0).bg_color), stroke: none))
    } else if n == 2 {
      place(top + left, rect(width: d / 2, height: d, fill: rgb(badges.at(0).bg_color), stroke: none))
      place(top + left, dx: d / 2, rect(width: d / 2, height: d, fill: rgb(badges.at(1).bg_color), stroke: none))
    } else if n == 3 {
      // 3 equal 120-degree pie slices from center, clipped cleanly by radius: 50%
      let r = d / 2
      let far = d * 2
      for idx in range(0, 3) {
        let a0 = (-90 + idx * 120) * 1deg
        let a1 = (-90 + (idx + 1) * 120) * 1deg
        let p1 = (r + far * calc.cos(a0), r + far * calc.sin(a0))
        let p2 = (r + far * calc.cos(a1), r + far * calc.sin(a1))
        place(top + left, polygon(fill: rgb(badges.at(idx).bg_color), stroke: none, (r, r), p1, p2))
      }
    } else {
      // 4 quadrants
      place(top + left, rect(width: d / 2, height: d / 2, fill: rgb(badges.at(0).bg_color), stroke: none))
      place(top + left, dx: d / 2, rect(width: d / 2, height: d / 2, fill: rgb(badges.at(1).bg_color), stroke: none))
      place(top + left, dy: d / 2, rect(width: d / 2, height: d / 2, fill: rgb(badges.at(2).bg_color), stroke: none))
      place(top + left, dx: d / 2, dy: d / 2, rect(width: d / 2, height: d / 2, fill: rgb(badges.at(3).bg_color), stroke: none))
    }
    place(center + horizon, text(size: fs * 0.9, weight: "bold", fill: txt-clr)[#day-num])
  })
}

#let render-mini-calendar-inner(cal, th, hyperlinks: true, compact: false) = {
  let fs = if compact { 4.9pt } else { 5.8pt }
  let title-fs = if compact { 5.8pt } else { 7.0pt }
  let row-gap = if compact { 1.8pt } else { 2.6pt }

  block(width: 100%, {
    align(left, nav-link(
      cal.target_anchor,
      text(size: title-fs, weight: "semibold", fill: th.ink)[#cal.short_label #cal.year],
      enabled: hyperlinks,
    ))
    v(1.5pt)
    line(length: 100%, stroke: 0.35pt + th.grid)
    v(2.5pt)
    grid(
      columns: (1fr,) * 7,
      row-gutter: row-gap,
      align: center + horizon,
      ..cal.weekday_headers.map(h => text(size: fs * 0.88, weight: "medium", fill: th.muted)[#h]),
      ..cal.weeks.flatten().map(cell => {
        if cell.day == none {
          []
        } else {
          let badges = cell.at("badges", default: ())
          let hl = cell.at("in_current_week", default: false)
          let clr = if cell.is_sunday { th.accent } else if cell.is_saturday { th.sat } else { th.ink }
          if badges.len() > 0 {
            render-day-circle(cell.day, fs, badges, clr)
          } else if hl {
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
  } else if node.kind == "yearly_overview" {
    let cols = calc.max(1, node.columns)
    let row-count = calc.max(1, calc.ceil(node.months.len() / cols))
    let compact = cols >= 3
    let legend = node.at("legend", default: ())
    box(width: 100%, height: 100%, clip: true, {
      grid(
        columns: (1fr,),
        rows: if legend.len() > 0 { (1fr, auto) } else { (1fr,) },
        row-gutter: 4pt,
        grid(
          columns: (1fr,) * cols,
          rows: (1fr,) * row-count,
          column-gutter: if compact { 5pt } else { 8pt },
          row-gutter: if compact { 4pt } else { 6pt },
          ..node.months.map(m =>
            render-mini-calendar-inner(m, th, hyperlinks: links, compact: compact)
          ),
        ),
        ..if legend.len() > 0 {
          (
            box(
              width: 100%,
              stroke: (top: 0.4pt + th.grid),
              inset: (top: 3pt),
              {
                legend.map(item => box(inset: (right: 7pt), {
                  box(baseline: 15%, circle(radius: 2.2pt, fill: rgb(item.bg_color)))
                  h(2.5pt)
                  text(size: 5.5pt, fill: th.muted)[#item.name]
                })).join([])
              },
            ),
          )
        } else { () },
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
            box(width: 100%, height: 100%, fill: bg, stroke: 0.35pt + th.grid, inset: 2pt, clip: true, {
              if cell.day != none {
                let clr = if cell.is_sunday { th.accent } else if cell.is_saturday { th.sat } else { th.ink }
                let badges = cell.at("badges", default: ())
                if badges.len() > 0 {
                  render-day-circle(cell.day, 6.5pt, badges, clr)
                } else {
                  text(size: 6.5pt, weight: "semibold", fill: clr)[#cell.day]
                }
                let evs = cell.at("events", default: ())
                if evs.len() > 0 {
                  v(1.5pt)
                  for ev in evs.slice(0, calc.min(2, evs.len())) {
                    let pill-bg = if ev.at("bg_color", default: none) != none {
                      rgb(ev.bg_color)
                    } else if ev.color != none {
                      rgb(ev.color)
                    } else {
                      th.weekend
                    }
                    block(
                      above: 0pt,
                      below: 1pt,
                      box(
                        fill: pill-bg,
                        radius: 1.5pt,
                        inset: (x: 2pt, y: 0.7pt),
                        text(size: 4.5pt, weight: "medium", fill: th.ink)[#ev.label],
                      ),
                    )
                  }
                }
              }
            })
          })
        ).flatten(),
      )
    })
  } else if node.kind == "table" {
    let tone-color(tone) = {
      if tone == "sunday" { th.accent }
      else if tone == "saturday" { th.sat }
      else { th.ink }
    }
    let border-stroke(style, default-stroke) = {
      if style == "thick" { 0.9pt + th.ink }
      else if style == "thin" { default-stroke }
      else if style == "none" { none }
      else { default-stroke }
    }

    let h-align-of(name) = {
      if name == "left" { left }
      else if name == "right" { right }
      else { center }
    }
    let font-weight-of(style, default-w) = {
      if style == "bold" or style == "bold_italic" { "bold" }
      else if style == "normal" or style == "italic" { default-w }
      else { default-w }
    }
    let font-style-of(style) = {
      if style == "italic" or style == "bold_italic" { "italic" }
      else { "normal" }
    }

    box(width: 100%, height: 100%, clip: true, layout(avail => {
      let label-w = node.row_label_width_mm * 1mm
      let total-units = node.columns.fold(0.0, (acc, c) => acc + c.width)
      let unit-w = calc.max(1mm, (avail.width - label-w) / calc.max(0.1, total-units))

      // Precompute x-offset, width, label orientation, bg, text style, and explicit borders for every column
      let spans = ()
      let cursor-x = label-w
      let has-vertical = false
      for c in node.columns {
        let cw = c.width * unit-w
        let is-horiz = c.label != "vertical"
        if not is-horiz and c.name != "" { has-vertical = true }
        spans.push((
          x: cursor-x,
          w: cw,
          name: c.name,
          horiz: is-horiz,
          tone: c.tone,
          bg: if c.at("bg_color", default: none) != none { rgb(c.bg_color) } else { none },
          b-left: c.at("border_left", default: "thin"),
          b-right: c.at("border_right", default: "none"),
          t-align: c.at("text_align", default: "center"),
          t-color: if c.at("text_color", default: none) != none { rgb(c.text_color) } else { none },
          t-style: c.at("text_style", default: "normal"),
        ))
        cursor-x += cw
      }

      let has-any-col-name = spans.any(sp => sp.name != "") or (label-w > 0mm and node.row_label != "")
      let tier-count = node.header_levels.len()
      let tier-h = 4.6mm
      let groups-total-h = tier-count * tier-h
      let col-hdr-h = if node.header_height_mm != none {
        node.header_height_mm * 1mm
      } else if not has-any-col-name and tier-count == 0 {
        0mm
      } else if has-vertical {
        17mm
      } else {
        5.5mm
      }
      let body-h = calc.max(8mm, avail.height - groups-total-h - col-hdr-h)
      let total-row-units = node.rows.fold(0.0, (acc, r) => acc + r.at("height", default: 1))
      let unit-row-h = body-h / calc.max(0.1, total-row-units)

      stack(
        dir: ttb,
        spacing: 0pt,
        ..node.header_levels.enumerate().map(((lvl, tier)) =>
          box(width: avail.width, height: tier-h, {
            for g in tier {
              let first-span = spans.at(g.start_index)
              let last-span = spans.at(g.start_index + g.span - 1)
              let gx = first-span.x
              let gw = (last-span.x + last-span.w) - gx
              let stroke-w = if lvl == 0 { 0.7pt } else { 0.45pt }
              let stroke-c = if lvl == 0 { th.ink } else { th.rule }
              let g-bg = if g.at("bg_color", default: none) != none { rgb(g.bg_color) } else { none }
              let g-left = border-stroke(g.at("border_left", default: none), none)
              let g-right = border-stroke(g.at("border_right", default: none), none)
              let g-align = h-align-of(g.at("text_align", default: "center"))
              let g-fill = if g.at("text_color", default: none) != none {
                rgb(g.text_color)
              } else if lvl == 0 {
                th.ink
              } else {
                th.muted
              }
              let g-st = g.at("text_style", default: "bold")
              place(
                top + left,
                dx: gx,
                box(
                  width: gw,
                  height: tier-h,
                  fill: g-bg,
                  inset: (x: 2pt),
                  stroke: (bottom: stroke-w + stroke-c, left: g-left, right: g-right),
                  align(
                    g-align + horizon,
                    text(
                      size: 5.3pt,
                      weight: font-weight-of(g-st, "semibold"),
                      style: font-style-of(g-st),
                      fill: g-fill,
                    )[#upper(g.name)],
                  ),
                ),
              )
            }
          })
        ),
        ..if col-hdr-h > 0mm {
          (
            box(width: avail.width, height: col-hdr-h, {
              if label-w > 0mm and node.row_label != "" {
                place(bottom + left, dy: -1.5pt, text(size: 5.4pt, weight: "semibold", fill: th.muted)[#node.row_label])
              }
              // Pass 1: column backgrounds
              for sp in spans {
                if sp.bg != none {
                  place(top + left, dx: sp.x, rect(width: sp.w, height: col-hdr-h, fill: sp.bg, stroke: none))
                }
              }
              // Pass 2: thin grid dividers
              for sp in spans {
                if sp.b-left == "thin" {
                  place(top + left, dx: sp.x, line(start: (0pt, 0pt), end: (0pt, col-hdr-h), stroke: 0.35pt + th.grid))
                }
                if sp.b-right == "thin" {
                  place(top + left, dx: sp.x + sp.w, line(start: (0pt, 0pt), end: (0pt, col-hdr-h), stroke: 0.35pt + th.grid))
                }
              }
              // Pass 3: centered/aligned column labels (horizontal or rotated -90deg with reflow)
              for sp in spans {
                if sp.name != "" {
                  let col-align = h-align-of(sp.t-align)
                  let col-fill = if sp.t-color != none { sp.t-color } else { tone-color(sp.tone) }
                  let lbl-content = text(
                    size: 5.4pt,
                    weight: font-weight-of(sp.t-style, "medium"),
                    style: font-style-of(sp.t-style),
                    fill: col-fill,
                  )[#sp.name]
                  if sp.horiz {
                    place(
                      top + left,
                      dx: sp.x,
                      box(
                        width: sp.w,
                        height: col-hdr-h,
                        inset: (x: 1.5pt, bottom: 1.5pt),
                        align(col-align + bottom, lbl-content),
                      ),
                    )
                  } else {
                    place(
                      top + left,
                      dx: sp.x,
                      box(
                        width: sp.w,
                        height: col-hdr-h,
                        inset: (x: 0.5pt, bottom: 2pt),
                        align(col-align + bottom, rotate(-90deg, reflow: true, lbl-content)),
                      ),
                    )
                  }
                }
              }
              // Pass 4: horizontal bottom rule + thick borders on top (never overwritten by thin grid lines)
              place(bottom + left, line(length: avail.width, stroke: 0.6pt + th.rule))
              for sp in spans {
                if sp.b-left == "thick" {
                  place(top + left, dx: sp.x, line(start: (0pt, 0pt), end: (0pt, col-hdr-h), stroke: 0.9pt + th.ink))
                }
                if sp.b-right == "thick" {
                  place(top + left, dx: sp.x + sp.w, line(start: (0pt, 0pt), end: (0pt, col-hdr-h), stroke: 0.9pt + th.ink))
                }
              }
            }),
          )
        } else { () },
        ..node.rows.map(r => {
          let row-h = r.at("height", default: 1) * unit-row-h
          let row-bg = if r.at("bg_color", default: none) != none {
            rgb(r.bg_color)
          } else if r.shaded {
            th.weekend
          } else {
            none
          }
          let rc = if r.at("text_color", default: none) != none { rgb(r.text_color) } else { tone-color(r.tone) }
          let r-align = h-align-of(r.at("text_align", default: "left"))
          let r-st = r.at("text_style", default: "normal")
          let top-stroke = border-stroke(r.at("border_top", default: none), none)
          let bot-stroke = border-stroke(r.at("border_bottom", default: none), 0.3pt + th.grid)

          box(
            width: avail.width,
            height: row-h,
            fill: row-bg,
            stroke: (top: top-stroke, bottom: bot-stroke),
            {
              // Pass 1: column backgrounds (explicit column bg_color overrides automatic weekend shading)
              for sp in spans {
                let col-fill = if r.at("bg_color", default: none) != none {
                  none
                } else if sp.bg != none {
                  sp.bg
                } else {
                  none
                }
                if col-fill != none {
                  place(top + left, dx: sp.x, rect(width: sp.w, height: row-h, fill: col-fill, stroke: none))
                }
              }
              if label-w > 0mm {
                place(
                  top + left,
                  box(
                    width: label-w,
                    height: row-h,
                    inset: (x: 1pt),
                    align(r-align + horizon, {
                      if r.label != "" {
                        text(
                          size: 5.7pt,
                          weight: font-weight-of(r-st, "semibold"),
                          style: font-style-of(r-st),
                          fill: rc,
                        )[#r.label]
                      }
                      if r.sublabel != "" {
                        h(2pt)
                        text(
                          size: 4.9pt,
                          style: font-style-of(r-st),
                          fill: if r.shaded or r.at("text_color", default: none) != none { rc } else { th.muted },
                        )[#r.sublabel]
                      }
                    }),
                  ),
                )
              }
              // Pass 2: thin vertical dividers
              for sp in spans {
                if sp.b-left == "thin" {
                  place(top + left, dx: sp.x, line(start: (0pt, 0pt), end: (0pt, row-h), stroke: 0.3pt + th.grid))
                }
                if sp.b-right == "thin" {
                  place(top + left, dx: sp.x + sp.w, line(start: (0pt, 0pt), end: (0pt, row-h), stroke: 0.3pt + th.grid))
                }
              }
              // Pass 3: thick vertical borders on top
              for sp in spans {
                if sp.b-left == "thick" {
                  place(top + left, dx: sp.x, line(start: (0pt, 0pt), end: (0pt, row-h), stroke: 0.9pt + th.ink))
                }
                if sp.b-right == "thick" {
                  place(top + left, dx: sp.x + sp.w, line(start: (0pt, 0pt), end: (0pt, row-h), stroke: 0.9pt + th.ink))
                }
              }
            },
          )
        }),
      )
    }))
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
          let badges = d.at("badges", default: ())
          let evs = d.at("events", default: ())
          box(
            width: avail.width,
            height: row-h,
            fill: bg,
            stroke: (bottom: if idx < 6 { 0.45pt + th.rule } else { 0.6pt + th.rule }),
            {
              place(
                top + left,
                dx: 1.5pt,
                dy: 2pt,
                stack(
                  dir: ttb,
                  spacing: 1pt,
                  if badges.len() > 0 {
                    render-day-circle(d.day, 9pt, badges, dc.transparentize(100% - dim))
                  } else {
                    text(size: 10pt, weight: "bold", fill: dc.transparentize(100% - dim))[#d.day]
                  },
                  text(size: 5.5pt, weight: "medium", fill: if d.is_weekend { dc } else { th.muted })[#upper(d.day_short)],
                ),
              )
              if evs.len() > 0 {
                place(
                  top + right,
                  dx: -1.5pt,
                  dy: 2pt,
                  evs.map(e => {
                    let pill-bg = if e.at("bg_color", default: none) != none {
                      rgb(e.bg_color)
                    } else if e.color != none {
                      rgb(e.color)
                    } else {
                      th.weekend
                    }
                    box(
                      fill: pill-bg,
                      radius: 1.8pt,
                      inset: (x: 3pt, y: 1pt),
                      text(size: 5pt, weight: "medium", fill: th.ink)[#e.label],
                    )
                  }).join(h(2pt)),
                )
              }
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
