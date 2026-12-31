type CalendarInterval = { id: string; start: number; end: number }
type CalendarColumn = { column: number; columns: number }

export function calendarEventColumns(intervals: CalendarInterval[]): Map<string, CalendarColumn> {
  const result = new Map<string, CalendarColumn>()
  let group: CalendarInterval[] = []
  let groupEnd = -Infinity

  function placeGroup() {
    const laneEnds: number[] = []
    const placements = group.map((interval) => {
      const freeLane = laneEnds.findIndex((end) => end <= interval.start)
      const column = freeLane < 0 ? laneEnds.length : freeLane
      laneEnds[column] = interval.end
      return { id: interval.id, column }
    })
    for (const placement of placements) {
      result.set(placement.id, { column: placement.column, columns: laneEnds.length })
    }
  }

  for (const interval of [...intervals].sort((a, b) => a.start - b.start || a.end - b.end)) {
    if (interval.start >= groupEnd) {
      placeGroup()
      group = []
    }
    group.push(interval)
    groupEnd = Math.max(groupEnd, interval.end)
  }
  placeGroup()
  return result
}
