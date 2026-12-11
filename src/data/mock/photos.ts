import type { CategoryId } from '@/domain/types';

export const PHOTO_ASSETS = {
  pothole: '/src/assets/images/pothole_road_azazga_1797016305748.jpg',
  cable: '/src/assets/images/exposed_cable_school_1797016306341.jpg',
  water: '/src/assets/images/water_leak_street_1797016305911.jpg',
  waste: '/src/assets/images/waste_dump_street_1797016306389.jpg',
  lamp: '/src/assets/images/street_lamp_broken_1797016306894.jpg',
  proof: '/src/assets/images/proof_road_repaired_1797016307468.jpg',
} as const;

export function photoForCategory(category: CategoryId, variant = 0): string {
  switch (category) {
    case 'roads':
      return PHOTO_ASSETS.pothole;
    case 'water':
    case 'sewage':
      return PHOTO_ASSETS.water;
    case 'lighting':
      return variant % 2 === 0 ? PHOTO_ASSETS.lamp : PHOTO_ASSETS.cable;
    case 'waste':
      return PHOTO_ASSETS.waste;
    case 'public_spaces':
      return variant % 2 === 0 ? PHOTO_ASSETS.waste : PHOTO_ASSETS.lamp;
    default:
      return PHOTO_ASSETS.pothole;
  }
}
