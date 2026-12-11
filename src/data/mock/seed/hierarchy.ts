import { SERVICE_TYPE_NAMES } from '@/domain/constants';
import type { Area, Service, ServiceType } from '@/domain/types';

export const SEED_AREAS: Area[] = [
  {
    id: 'ministry-dz',
    level: 'ministry',
    name: { fr: 'Ministère de l’Intérieur', ar: 'وزارة الداخلية' },
    parentId: null,
    center: { lat: 36.7538, lng: 3.0588 },
    active: true,
  },
  {
    id: 'wilaya-tzo',
    level: 'wilaya',
    name: { fr: 'Wilaya de Tizi Ouzou', ar: 'ولاية تيزي وزو' },
    parentId: 'ministry-dz',
    center: { lat: 36.7118, lng: 4.0459 },
    active: true,
  },
  {
    id: 'daira-azazga',
    level: 'daira',
    name: { fr: 'Daïra d’Azazga', ar: 'دائرة عزازقة' },
    parentId: 'wilaya-tzo',
    center: { lat: 36.7445, lng: 4.3714 },
    active: true,
  },
  {
    id: 'commune-azazga',
    level: 'commune',
    name: { fr: 'Commune d’Azazga', ar: 'بلدية عزازقة' },
    parentId: 'daira-azazga',
    center: { lat: 36.7445, lng: 4.3714 },
    active: true,
  },
  {
    id: 'commune-yakouren',
    level: 'commune',
    name: { fr: 'Commune de Yakouren', ar: 'بلدية إعكوران' },
    parentId: 'daira-azazga',
    center: { lat: 36.7351, lng: 4.4368 },
    active: true,
  },
  {
    id: 'commune-freha',
    level: 'commune',
    name: { fr: 'Commune de Fréha', ar: 'بلدية فريحة' },
    parentId: 'daira-azazga',
    center: { lat: 36.7524, lng: 4.3156 },
    active: true,
  },
  {
    id: 'daira-dbk',
    level: 'daira',
    name: { fr: 'Daïra de Draâ Ben Khedda', ar: 'دائرة ذراع بن خدة' },
    parentId: 'wilaya-tzo',
    center: { lat: 36.7347, lng: 3.9617 },
    active: true,
  },
  {
    id: 'commune-dbk',
    level: 'commune',
    name: { fr: 'Commune de Draâ Ben Khedda', ar: 'بلدية ذراع بن خدة' },
    parentId: 'daira-dbk',
    center: { lat: 36.7347, lng: 3.9617 },
    active: true,
  },
  {
    id: 'commune-tirmitine',
    level: 'commune',
    name: { fr: 'Commune de Tirmitine', ar: 'بلدية تيرميتين' },
    parentId: 'daira-dbk',
    center: { lat: 36.6524, lng: 3.9873 },
    active: true,
  },
];

const SERVICE_TYPES: ServiceType[] = [
  'roads',
  'water',
  'sanitation',
  'lighting',
  'waste',
  'technical',
];

export function buildSeedServices(areas: Area[] = SEED_AREAS): Service[] {
  const communes = areas.filter((a) => a.level === 'commune');
  const services: Service[] = [];

  for (const commune of communes) {
    const slug = commune.id.replace('commune-', '');
    for (const type of SERVICE_TYPES) {
      services.push({
        id: `srv-${slug}-${type}`,
        communeId: commune.id,
        type,
        name: SERVICE_TYPE_NAMES[type],
        active: true,
      });
    }
  }
  return services;
}
