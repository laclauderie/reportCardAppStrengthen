export type AcademicYearRow = {
  id: string;
  establishment_id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
  is_closed: boolean;
  created_at: string;
  updated_at: string;
};

export type AcademicYearCreateInput = {
  establishment_id?: string;
  name: string;
  start_date: string;
  end_date: string;
  is_current?: boolean;
};

export type AcademicYearUpdatePatch = Partial<
  Pick<AcademicYearRow, 'name' | 'start_date' | 'end_date' | 'is_current' | 'is_closed'>
>;
