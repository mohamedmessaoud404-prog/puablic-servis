import type {
  Category,
  EscalationLevel,
  PlatformRules,
  ServiceType,
  TicketStatus,
  Urgency,
  I18nText,
} from './types';

export const CATEGORIES: Category[] = [
  {
    id: 'roads',
    name: { fr: 'Voirie', ar: 'الطرقات' },
    icon: 'Construction',
    defaultService: 'roads',
    deadlineHours: 15 * 24,
    duplicateRadiusMeters: 100,
  },
  {
    id: 'water',
    name: { fr: 'Eau potable', ar: 'المياه الصالحة للشرب' },
    icon: 'Droplets',
    defaultService: 'water',
    deadlineHours: 3 * 24,
    duplicateRadiusMeters: 300,
  },
  {
    id: 'sewage',
    name: { fr: 'Assainissement', ar: 'الصرف الصحي' },
    icon: 'Waves',
    defaultService: 'sanitation',
    deadlineHours: 3 * 24,
    duplicateRadiusMeters: 150,
  },
  {
    id: 'lighting',
    name: { fr: 'Éclairage public', ar: 'الإنارة العمومية' },
    icon: 'Lightbulb',
    defaultService: 'lighting',
    deadlineHours: 7 * 24,
    duplicateRadiusMeters: 100,
  },
  {
    id: 'waste',
    name: { fr: 'Déchets', ar: 'النفايات' },
    icon: 'Trash2',
    defaultService: 'waste',
    deadlineHours: 5 * 24,
    duplicateRadiusMeters: 150,
  },
  {
    id: 'public_spaces',
    name: { fr: 'Espaces publics', ar: 'الفضاءات العمومية' },
    icon: 'Trees',
    defaultService: 'technical',
    deadlineHours: 15 * 24,
    duplicateRadiusMeters: 150,
  },
  {
    id: 'other',
    name: { fr: 'Autre', ar: 'أخرى' },
    icon: 'CircleHelp',
    defaultService: 'technical',
    deadlineHours: 10 * 24,
    duplicateRadiusMeters: 100,
  },
];

export const SERVICE_TYPE_NAMES: Record<ServiceType, I18nText> = {
  roads: { fr: 'Voirie & travaux publics', ar: 'الطرقات والأشغال العمومية' },
  water: { fr: 'Eau potable', ar: 'المياه الصالحة للشرب' },
  sanitation: { fr: 'Assainissement', ar: 'الصرف الصحي' },
  lighting: { fr: 'Éclairage public / électricité', ar: 'الإنارة العمومية / الكهرباء' },
  waste: { fr: 'Gestion des déchets', ar: 'تسيير النفايات' },
  technical: { fr: 'Services techniques communaux', ar: 'المصالح التقنية البلدية' },
};

export const URGENCY_ORDER: Urgency[] = ['critical', 'high', 'medium', 'low'];

export const STATUS_OPEN: TicketStatus[] = ['new', 'assigned', 'in_progress', 'reopened'];

export const ALL_STATUSES: TicketStatus[] = [
  'new',
  'assigned',
  'in_progress',
  'resolved',
  'closed',
  'rejected',
  'reopened',
];

export const ESCALATION_LADDER: EscalationLevel[] = [
  'service',
  'commune',
  'daira',
  'wilaya',
  'ministry',
];

export const DEFAULT_RULES: PlatformRules = {
  criticalDeadlineHours: 24,
  autoCloseDays: 7,
  escalationEnabled: {
    service: true,
    commune: true,
    daira: true,
    wilaya: true,
    ministry: true,
  },
};
