import { MaterialIcons } from '@expo/vector-icons';
import { CategoryIcons } from '@/constants/icons';

export type MaterialIconName = React.ComponentProps<typeof MaterialIcons>['name'];

const VALID_ICON_NAMES = new Set<string>(Object.keys(MaterialIcons.glyphMap));

export function resolveIcon(icon: string | undefined | null): MaterialIconName {
  if (!icon) return 'more-horiz';

  const mapped = CategoryIcons[icon];
  const candidate = mapped ?? icon.replace(/_/g, '-');

  if (VALID_ICON_NAMES.has(candidate)) {
    return candidate as MaterialIconName;
  }

  if (VALID_ICON_NAMES.has(icon)) {
    return icon as MaterialIconName;
  }

  return 'more-horiz';
}
