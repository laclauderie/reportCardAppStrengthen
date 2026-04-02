import { ContactChannel } from './teachers.types';
import { ClassEducationSubsystem } from './classes.types';

export type StudentStudyLevel = 'Nursery' | 'Primary' | 'Secondary' | 'Technical' | 'University' | 'Other';
export type StudentStatus = 'active' | 'inactive' | 'transferred' | 'withdrawn' | 'graduated' | 'archived';

export type StudentRow = {
  id: string;
  establishment_id: string;
  user_id: string | null;
  matricule: string | null;
  full_name: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  whatsapp_number: string | null;
  preferred_contact_channel: ContactChannel;
  sex: string | null;
  date_of_birth: string | null;
  place_of_birth: string | null;
  education_subsystem: ClassEducationSubsystem | null;
  study_level: StudentStudyLevel | null;
  admission_date: string | null;
  is_repeater: boolean;
  status: StudentStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type StudentCreateInput = {
  establishment_id?: string;
  full_name: string;
  matricule?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  email?: string | null;
  phone?: string | null;
  whatsapp_number?: string | null;
  preferred_contact_channel?: ContactChannel;
  sex?: string | null;
  date_of_birth?: string | null;
  place_of_birth?: string | null;
  education_subsystem?: ClassEducationSubsystem | null;
  study_level?: StudentStudyLevel | null;
  admission_date?: string | null;
  is_repeater?: boolean;
  notes?: string | null;
};

export type StudentUpdatePatch = Partial<
  Pick<
    StudentRow,
    | 'matricule'
    | 'full_name'
    | 'first_name'
    | 'last_name'
    | 'email'
    | 'phone'
    | 'whatsapp_number'
    | 'preferred_contact_channel'
    | 'sex'
    | 'date_of_birth'
    | 'place_of_birth'
    | 'education_subsystem'
    | 'study_level'
    | 'admission_date'
    | 'is_repeater'
    | 'status'
    | 'notes'
  >
>;
