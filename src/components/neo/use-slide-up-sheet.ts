import { useEffect } from 'react';
import { Dimensions } from 'react-native';
import {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';

const SCREEN_HEIGHT = Dimensions.get('window').height;

const SPRING_CONFIG = { damping: 15, stiffness: 150 };
const CLOSE_DURATION_MS = 150;

/**
 * Shared bottom-sheet motion hook.
 *
 * Encapsulates the slide-up-on-mount / slide-down-on-close animation used by
 * the app's bottom sheets (AddExpenseSheet, KeyShareSheet). Built on
 * react-native-reanimated per the project animation standard — never the
 * legacy `Animated` API.
 *
 * Two shared values are used so each is only ever mutated in one context
 * (mount effect vs. close callback), satisfying the `react-hooks/immutability`
 * lint rule:
 * - `mount` animates SCREEN_HEIGHT → 0 on mount (spring).
 * - `closing` animates 0 → 1 on close (timing); the animated style offsets the
 *   sheet by `closing * SCREEN_HEIGHT`.
 *
 * @param onClose - Called after the slide-down animation completes.
 * @returns `animatedStyle` to spread onto the sheet's `Animated.View`, and a
 *          `close` function that animates down then invokes `onClose`.
 */
export function useSlideUpSheet(onClose: () => void) {
  const mount = useSharedValue(SCREEN_HEIGHT);
  const closing = useSharedValue(0);

  useEffect(() => {
    mount.value = withSpring(0, SPRING_CONFIG);
  }, [mount]);

  const close = () => {
    closing.value = withTiming(1, { duration: CLOSE_DURATION_MS }, () => {
      runOnJS(onClose)();
    });
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: mount.value + closing.value * SCREEN_HEIGHT }],
  }));

  return { animatedStyle, close };
}
