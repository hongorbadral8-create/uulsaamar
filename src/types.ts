export type CompanyName = 'Уулс Заамар' | 'Шар Нарст';

export type RsvpStatus = 'pending' | 'attending' | 'declined';

export interface ProgramItem {
  time: string;
  title: string;
  description: string;
}

export interface Guest {
  id: number;
  name: string;
  company: CompanyName;
  slug: string;
  rsvp_status: RsvpStatus;
  guest_count: number;
  guest_note: string;
  device_token: string | null;
  opened_at: string | null;
  created_at: string;
}

export interface EventSettings {
  id: number;
  title: string;
  typewriter_motto: string;
  event_date: string;
  venue_name: string;
  google_maps_url: string;
  dress_code: string;
  program_json: ProgramItem[];
  ceo_message: string;
  ceo_name: string;
}

export interface GuestStats {
  total_invited: number;
  attending_count: number;
  declined_count: number;
  pending_count: number;
  total_headcount: number;
}
