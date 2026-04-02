export const ACADEMIC_YEAR_DEFAULTS = {
  is_current: false,
  is_closed: false,
  startMonth: 9,
  startDay: 1,
  endMonth: 6,
  endDay: 30,
} as const;

export const ACADEMIC_YEAR_SORT = {
  createdAtDesc: { column: 'created_at', ascending: false },
  startDateDesc: { column: 'start_date', ascending: false },
} as const;
