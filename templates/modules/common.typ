// Shared helpers for colors, bookmarks, hyperlinks, vector grids, and page shells.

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

#let draw-grid(width, height, pitch-mm: 3.55, style: "square", th: none) = {
  let pitch = pitch-mm * 1mm
  box(width: width, height: height, clip: true, {
    if style == "blank" {
      none
    } else {
      layout(size => {
        let w = size.width
        let h = size.height
        let cols = int(calc.floor(w / pitch))
        let rows = int(calc.floor(h / pitch))

        if style == "square" {
          for c in range(0, cols + 1) {
            let x = c * pitch
            place(top + left, line(start: (x, 0pt), end: (x, h), stroke: 0.3pt + th.grid))
          }
          for r in range(0, rows + 1) {
            let y = r * pitch
            place(top + left, line(start: (0pt, y), end: (w, y), stroke: 0.3pt + th.grid))
          }
        } else if style == "lined" {
          for r in range(1, rows + 1) {
            let y = r * pitch
            place(top + left, line(start: (0pt, y), end: (w, y), stroke: 0.35pt + th.grid))
          }
        } else if style == "dot" {
          for r in range(1, rows + 1) {
            let y = r * pitch
            for c in range(1, cols + 1) {
              let x = c * pitch
              place(top + left, dx: x - 0.35pt, dy: y - 0.35pt, circle(radius: 0.35pt, fill: th.rule))
            }
          }
        }
      })
    }
  })
}

#let render-mini-calendar(cal, th, hyperlinks: true, compact: false) = {
  let fs = if compact { 4.8pt } else { 5.8pt }
  let title-fs = if compact { 5.6pt } else { 7.2pt }
  let row-gap = if compact { 1.2pt } else { 2pt }

  block(width: 100%, {
    align(left, {
      nav-link(
        cal.target_anchor,
        text(size: title-fs, weight: "semibold", fill: th.ink)[#cal.short_label #cal.year],
        enabled: hyperlinks,
      )
    })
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

// Emits a single physical page (cover, yearly, notes).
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

// Emits a 2-page spread either as two sequential single pages or one wide 2-page canvas.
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
            inset: (
              top: m.top * 1mm,
              bottom: m.bottom * 1mm,
              left: m.outer * 1mm,
              right: m.inner * 1mm,
            ),
            left-body,
          ),
          box(
            width: w,
            height: h,
            inset: (
              top: m.top * 1mm,
              bottom: m.bottom * 1mm,
              left: m.inner * 1mm,
              right: m.outer * 1mm,
            ),
            right-body,
          ),
        )
        // Subtle center fold guide
        place(top + left, dx: w, line(start: (0pt, 0pt), end: (0pt, h), stroke: (paint: th.grid, thickness: 0.4pt, dash: "dashed")))
      },
    )
  } else {
    emit-single-page(paper, th, side: "left", left-body)
    emit-single-page(paper, th, side: "right", right-body)
  }
}
