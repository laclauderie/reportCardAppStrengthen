import { ContactChannel } from './teachers.types';

export type ParentStatus = 'active' | 'inactive' | 'archived';

export type ParentRow = {
  id: string;
  establishment_id: string;
  user_id: string | null;
  full_name: string;
  email: string | null;
  phone: string | null;
  whatsapp_number: string | null;
  alternate_phone: string | null;
  address: string | null;
  occupation: string | null;
  preferred_contact_channel: ContactChannel;
  status: ParentStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type ParentCreateInput = {
  establishment_id?: string;
  full_name: string;
  email?: string | null;
  phone?: string | null;
  whatsapp_number?: string | null;
  alternate_phone?: string | null;
  address?: string | null;
  occupation?: string | null;
  preferred_contact_channel?: ContactChannel;
  notes?: string | null;
};

export type ParentUpdatePatch = Partial<
  Pick<
    ParentRow,
    | 'full_name'
    | 'email'
    | 'phone'
    | 'whatsapp_number'
    | 'alternate_phone'
    | 'address'
    | 'occupation'
    | 'preferred_contact_channel'
    | 'status'
    | 'notes'
  >
>;
