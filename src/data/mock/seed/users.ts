import type { Service, User } from '@/domain/types';

export const DEMO_USER_IDS = {
  KARIM: 'user-karim',
  NADIA: 'user-nadia',
  YACINE: 'user-yacine',
  SAMIR: 'user-samir',
  LEILA: 'user-leila',
  MOURAD: 'user-mourad',
  AMEL: 'user-amel',
  ADMIN: 'user-admin',
} as const;

const FIRST_NAMES = [
  'Sofiane',
  'Meriem',
  'Riad',
  'Kenza',
  'Walid',
  'Sihem',
  'Mehdi',
  'Lynda',
  'Adel',
  'Nawal',
  'Tarek',
  'Salima',
  'Hakim',
  'Amira',
  'Bilel',
  'Houda',
];

const LAST_INITIALS = ['M.', 'B.', 'K.', 'Z.', 'H.', 'A.', 'S.', 'D.', 'R.', 'T.'];

export function buildSeedUsers(services: Service[]): User[] {
  const demoUsers: User[] = [
    {
      id: DEMO_USER_IDS.KARIM,
      fullName: 'Karim B.',
      email: 'karim.b@azazga.bladi.dz',
      role: 'service_agent',
      areaId: 'commune-azazga',
      serviceId: 'srv-azazga-roads',
      active: true,
    },
    {
      id: DEMO_USER_IDS.NADIA,
      fullName: 'Nadia H.',
      email: 'nadia.h@azazga.bladi.dz',
      role: 'service_manager',
      areaId: 'commune-azazga',
      serviceId: 'srv-azazga-roads',
      active: true,
    },
    {
      id: DEMO_USER_IDS.YACINE,
      fullName: 'Yacine M.',
      email: 'yacine.m@azazga.bladi.dz',
      role: 'service_manager',
      areaId: 'commune-azazga',
      serviceId: 'srv-azazga-lighting',
      active: true,
    },
    {
      id: DEMO_USER_IDS.SAMIR,
      fullName: 'Samir A.',
      email: 'samir.a@azazga.bladi.dz',
      role: 'commune_official',
      areaId: 'commune-azazga',
      active: true,
    },
    {
      id: DEMO_USER_IDS.LEILA,
      fullName: 'Leila K.',
      email: 'leila.k@daira-azazga.bladi.dz',
      role: 'daira_official',
      areaId: 'daira-azazga',
      active: true,
    },
    {
      id: DEMO_USER_IDS.MOURAD,
      fullName: 'Mourad T.',
      email: 'mourad.t@tiziouzou.bladi.dz',
      role: 'wilaya_official',
      areaId: 'wilaya-tzo',
      active: true,
    },
    {
      id: DEMO_USER_IDS.AMEL,
      fullName: 'Amel S.',
      email: 'amel.s@interieur.bladi.dz',
      role: 'ministry',
      areaId: 'ministry-dz',
      active: true,
    },
    {
      id: DEMO_USER_IDS.ADMIN,
      fullName: 'Admin Bladi',
      email: 'admin@bladi.dz',
      role: 'platform_admin',
      areaId: 'ministry-dz',
      active: true,
    },
  ];

  const generated: User[] = [];
  let idx = 0;

  for (const service of services) {
    const hasDemoManager = demoUsers.some(
      (u) => u.serviceId === service.id && u.role === 'service_manager'
    );
    if (!hasDemoManager) {
      const first = FIRST_NAMES[idx % FIRST_NAMES.length];
      const last = LAST_INITIALS[(idx * 3) % LAST_INITIALS.length];
      generated.push({
        id: `user-mgr-${service.id}`,
        fullName: `${first} ${last}`,
        email: `${first.toLowerCase()}.${service.type}@bladi.dz`,
        role: 'service_manager',
        areaId: service.communeId,
        serviceId: service.id,
        active: true,
      });
      idx++;
    }

    const hasDemoAgent = demoUsers.some(
      (u) => u.serviceId === service.id && u.role === 'service_agent'
    );
    if (!hasDemoAgent) {
      const first = FIRST_NAMES[(idx + 5) % FIRST_NAMES.length];
      const last = LAST_INITIALS[(idx * 7) % LAST_INITIALS.length];
      generated.push({
        id: `user-agt-${service.id}-1`,
        fullName: `${first} ${last}`,
        email: `${first.toLowerCase()}.${idx}@bladi.dz`,
        role: 'service_agent',
        areaId: service.communeId,
        serviceId: service.id,
        active: true,
      });
      idx++;
    }
  }

  return [...demoUsers, ...generated];
}
