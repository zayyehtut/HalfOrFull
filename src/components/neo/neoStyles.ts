import { type ViewStyle } from 'react-native';
import { Colors } from '../../constants/colors';

export const neoBorder: ViewStyle = {
  borderWidth: 3,
  borderColor: Colors.border,
};

export function neoShadowStyle(offset = 6): ViewStyle {
  return {
    position: 'absolute',
    top: offset,
    left: offset,
    right: -offset,
    bottom: -offset,
    backgroundColor: Colors.shadow,
  };
}
