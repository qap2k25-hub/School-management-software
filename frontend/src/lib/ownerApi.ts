// Owner panel (মালিকের প্যানেল) API client — its own login system,
// separate from the admin session. Always Bengali UI. On the develop
// preview the /api proxy points at the production backend, which
// does not have /api/owner/* until main deploy — pages must show a
// graceful Bengali error state, never crash.
import { api } from '@/lib/api';

export interface OwnerUser {
  id: number;
  username: string;
}

export type DivisionKey = 'coaching' | 'madrasa' | 'quran' | 'computer';
// Institution structure type (2026-12-20): Salafi/Qawmi madrasas vs
// Alia madrasa / coaching / cadet — one codebase, two structures.
export type InstitutionType = 'salafi_qawmi' | 'alia_coaching_cadet';
export type FeatureKey = 'attendance' | 'result' | 'chat' | 'sheet' | 'onlineAdmission' | 'sms';

export interface OwnerInstitution {
  id: number;
  name: string;
  domain: string;
  coreDivision: string; // 'madrasa' | 'school' | 'kindergarten'
  divisions: Record<DivisionKey, boolean>;
  features: Record<FeatureKey, boolean>;
  package: string; // 'basic' | 'premium' | 'custom'
  homepageTemplate?: string; // 'classic' | 'green-gold'
  type?: InstitutionType;
  databaseProvisioned?: boolean; // own database connected
  monthlyRent: number;
  isOwn: boolean;
  status: string; // 'active' | 'suspended'
  createdAt: string;
  payment: { month: string; amount: number; paid: boolean; paidAt: string | null; note: string } | null;
}

export interface OwnerSummary {
  month: string;
  totalInstitutions: number;
  activeInstitutions: number;
  suspendedInstitutions: number;
  incomeThisMonth: number;
  duesThisMonth: number;
  duesCount: number;
  last6Months: { month: string; income: number }[];
  paymentStatus: OwnerInstitution[];
}

export interface InstitutionAdmin {
  id: number;
  name: string;
  username: string;
  role: string;
  active: boolean;
}

export interface OwnerPayments {
  month: string;
  institutions: OwnerInstitution[];
  collected: number;
  dues: number;
}

export const ownerApi = {
  status: () => api.get<{ setupNeeded: boolean; owner: OwnerUser | null }>('/api/owner/auth/status'),
  setup: (username: string, password: string) =>
    api.post<{ owner: OwnerUser }>('/api/owner/auth/setup', { username, password }),
  login: (username: string, password: string) =>
    api.post<{ owner: OwnerUser }>('/api/owner/auth/login', { username, password }),
  logout: () => api.post<{ loggedOut: boolean }>('/api/owner/auth/logout', {}),
  me: () => api.get<{ owner: OwnerUser }>('/api/owner/auth/me'),
  changePassword: (currentPassword: string, newPassword: string) =>
    api.post<{ changed: boolean }>('/api/owner/auth/change-password', { currentPassword, newPassword }),

  summary: () => api.get<OwnerSummary>('/api/owner/summary'),
  institutions: () => api.get<OwnerInstitution[]>('/api/owner/institutions'),
  createInstitution: (body: { name: string; domain: string; coreDivision: string; type: InstitutionType; monthlyRent: number; package: string }) =>
    api.post<OwnerInstitution>('/api/owner/institutions', body),
  institution: (id: number) => api.get<OwnerInstitution>(`/api/owner/institutions/${id}`),
  updateInstitution: (id: number, body: Record<string, unknown>) =>
    api.patch<OwnerInstitution>(`/api/owner/institutions/${id}`, body),
  provisionDatabase: (id: number, body: { databaseUrl: string; adminName: string; adminUsername: string; adminPassword: string }) =>
    api.post<OwnerInstitution & { createdSchema: boolean; demoSeed: Record<string, number> | null; demoSeedError: string }>(`/api/owner/institutions/${id}/provision-database`, body),
  admins: (id: number) =>
    api.get<{ admins: InstitutionAdmin[] }>(`/api/owner/institutions/${id}/admins`),
  resetAdminPassword: (id: number, username: string, newPassword: string) =>
    api.post<{ reset: boolean; username: string }>(`/api/owner/institutions/${id}/admins/reset-password`, { username, newPassword }),
  seedDemo: (id: number) =>
    api.post<{ demoSeed: Record<string, number> }>(`/api/owner/institutions/${id}/seed-demo`, {}),
  markPayment: (id: number, month: string, paid: boolean) =>
    api.post<OwnerInstitution>(`/api/owner/institutions/${id}/payment`, { month, paid }),
  payments: (month: string) =>
    api.get<OwnerPayments>(`/api/owner/payments?month=${encodeURIComponent(month)}`),
};

export const CORE_DIVISION_BN: Record<string, string> = {
  madrasa: 'মাদ্রাসা বিভাগ',
  school: 'স্কুল বিভাগ',
  kindergarten: 'কিন্ডারগার্টেন বিভাগ',
};

export const INSTITUTION_TYPE_BN: Record<InstitutionType, string> = {
  salafi_qawmi: 'সালাফি/কওমি',
  alia_coaching_cadet: 'আলিয়া/কোচিং/ক্যাডেট',
};

export const INSTITUTION_TYPE_EN: Record<InstitutionType, string> = {
  salafi_qawmi: 'Salafi/Qawmi',
  alia_coaching_cadet: 'Alia/Coaching/Cadet',
};

export const PACKAGE_BN: Record<string, string> = {
  basic: 'বেসিক',
  premium: 'প্রিমিয়াম',
  custom: 'কাস্টম',
};

export const DIVISION_BN: Record<DivisionKey, string> = {
  coaching: 'আদর্শ কোচিং বিভাগ',
  madrasa: 'মাদ্রাসা বিভাগ',
  quran: 'নূরানী কোরআন শিক্ষা',
  computer: 'কম্পিউটার ট্রেনিং',
};

export const DIVISION_SHORT_BN: Record<DivisionKey, string> = {
  coaching: 'কোচিং',
  madrasa: 'মাদ্রাসা',
  quran: 'নূরানী',
  computer: 'কম্পিউটার',
};

export const FEATURE_BN: Record<FeatureKey, string> = {
  attendance: 'হাজিরা',
  result: 'রেজাল্ট',
  chat: 'ক্লাস চ্যাট',
  sheet: 'শীট',
  onlineAdmission: 'অনলাইন ভর্তি',
  sms: 'SMS',
};
