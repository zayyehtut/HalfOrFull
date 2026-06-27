import { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

const PRESS_DURATION_MS = 80;
const PRESS_OFFSET = 2;

interface UseNeoPressOptions {
  disabled?: boolean;
}

export function useNeoPress({ disabled = false }: UseNeoPressOptions = {}) {
  const pressed = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: pressed.value * PRESS_OFFSET },
      { translateY: pressed.value * PRESS_OFFSET },
    ],
  }));

  const onPressIn = () => {
    if (disabled) return;
    pressed.value = withTiming(1, { duration: PRESS_DURATION_MS });
  };

  const onPressOut = () => {
    if (disabled) return;
    pressed.value = withTiming(0, { duration: PRESS_DURATION_MS });
  };

  return { animatedStyle, onPressIn, onPressOut };
}
