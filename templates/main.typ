#import "modules/common.typ": make-theme
#import "modules/cover.typ": render-cover
#import "modules/yearly.typ": render-yearly
#import "modules/monthly_tracker.typ": render-monthly-tracker
#import "modules/monthly_calendar.typ": render-monthly-calendar
#import "modules/weekly_hobonichi.typ": render-weekly-hobonichi
#import "modules/notes.typ": render-notes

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

#for spread in plan.spreads {
  if spread.kind == "cover" {
    render-cover(spread, plan, th)
  } else if spread.kind == "yearly_overview" {
    render-yearly(spread, plan, th)
  } else if spread.kind == "monthly_tracker" {
    render-monthly-tracker(spread, plan, th)
  } else if spread.kind == "monthly_calendar" {
    render-monthly-calendar(spread, plan, th)
  } else if spread.kind == "weekly_hobonichi" {
    render-weekly-hobonichi(spread, plan, th)
  } else if spread.kind == "notes" {
    render-notes(spread, plan, th)
  }
}
