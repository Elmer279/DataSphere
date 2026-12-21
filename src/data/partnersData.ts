import { Partner } from '../types';

export interface PartnerActivity {
  id: string;
  partnerName: string;
  partnerLogo?: string;
  activityTitle: string;
  category: 'Community Outreach' | 'Skills Training' | 'MOA Signing' | 'Resource Donation' | 'Volunteer Session';
  date: string;
  location: string;
  participants: number;
  description: string;
  status: 'Completed' | 'Scheduled' | 'In Progress';
}

export const SEED_PARTNERS: Partner[] = [];

export const SEED_PARTNER_ACTIVITIES: PartnerActivity[] = [];
