export type AcademicPeriodType = 'sequence' | 'trimester' | 'term' | 'semester' | 'year_total';

export type AcademicPeriodRow = {
  id: string;
  establishment_id: string;
  academic_year_id: string;
  name: string;
  period_type: AcademicPeriodType;
  sort_order: number;
  start_date: string | null;
  end_date: string | null;
  is_current: boolean;
  is_locked: boolean;
  is_finalized: boolean;
  is_published: boolean;
  created_at: string;
  updated_at: string;
};

export type AcademicPeriodCreateInput = {
  establishment_id?: string;
  academic_year_id: string;
  name: string;
  period_type: AcademicPeriodType;
  sort_order: number;
  start_date?: string | null;
  end_date?: string | null;
  is_current?: boolean;
  is_locked?: boolean;
  is_finalized?: boolean;
  is_published?: boolean;
};

export type AcademicPeriodUpdatePatch = Partial<
  Pick<
    AcademicPeriodRow,
    | 'academic_year_id'
    | 'name'
    | 'period_type'
    | 'sort_order'
    | 'start_date'
    | 'end_date'
    | 'is_current'
    | 'is_locked'
    | 'is_finalized'
    | 'is_published'
  >
>;
