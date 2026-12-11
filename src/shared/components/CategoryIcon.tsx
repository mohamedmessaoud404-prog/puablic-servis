import {
  CircleHelp,
  Construction,
  Droplets,
  Lightbulb,
  Trash2,
  Trees,
  Waves,
} from 'lucide-react';
import type { CategoryId } from '@/domain/types';

export function CategoryIcon({
  category,
  className = 'h-4 w-4',
}: {
  category: CategoryId;
  className?: string;
}) {
  switch (category) {
    case 'roads':
      return <Construction className={className} aria-hidden="true" />;
    case 'water':
      return <Droplets className={className} aria-hidden="true" />;
    case 'sewage':
      return <Waves className={className} aria-hidden="true" />;
    case 'lighting':
      return <Lightbulb className={className} aria-hidden="true" />;
    case 'waste':
      return <Trash2 className={className} aria-hidden="true" />;
    case 'public_spaces':
      return <Trees className={className} aria-hidden="true" />;
    default:
      return <CircleHelp className={className} aria-hidden="true" />;
  }
}
