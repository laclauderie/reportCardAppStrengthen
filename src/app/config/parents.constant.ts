import { ContactChannel } from './teachers.types';
import { ParentStatus } from './parents.types';

export const PARENT_CONTACT_CHANNELS: ContactChannel[] = [
  'email',
  'whatsapp',
  'phone',
  'manual_code',
];

export const PARENT_STATUSES: ParentStatus[] = ['active', 'inactive', 'archived'];

export const PARENT_DEFAULTS = {
  preferred_contact_channel: 'whatsapp' as const,
  status: 'active' as const,
};
