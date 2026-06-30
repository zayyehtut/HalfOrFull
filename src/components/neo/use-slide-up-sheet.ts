import { useEffect } from 'react';
import { Dimensions } from 'react-native';
import {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  runOnJS,
  Easing,
} from 'react-native-reanimated';

const SCREEN_HEIGHT = Dimensions.get('window').height;

const EASE = Easing.bezier(0.25, 0.1, 0.25, 1);
const OPEN_DURATION_MS = 300;
const BACKDROP_DURATION_MS = 250;
const CLOSE_DURATION_MS = 250;

/**
 * Shared bottom-sheet motion hook.
 *
 * Encapsulates the slide-up-on-mount / slide-down-on-close animation used by
 * the app's bottom sheets (AddExpenseSheet, KeyShareSheet). Built on
 * react-native-reanimated per the project animation standard — never the
 * legacy `Animated` API.
 *
 * Four shared values drive the animation, each only ever mutated in one
 * context (mount effect vs. close callback), satisfying the
 * `react-hooks/immutability` lint rule:
 * - `mount` animates SCREEN_HEIGHT → 0 on mount (timing with ease).
 * - `closing` animates 0 → 1 on close (timing); the animated style offsets
 *   the sheet by `closing * SCREEN_HEIGHT`.
 * - `backdropOpacity` animates 0 → 1 on mount (timing).
 * - `backdropClosing` animates 0 → 1 on close (timing); the backdrop style
 *   computes `backdropOpacity * (1 - backdropClosing)` so it fades in on
 *   mount and out on close.
 *
 * @param onClose - Called after the slide-down animation completes.
 * @returns `animatedStyle` for the sheet, `backdropStyle` for the backdrop
 *          overlay, and a `close` function that animates down then invokes
 *          `onClose`.
 */
export function useSlideUpSheet(onClose: () => void) {
  const mount = useSharedValue(SCREEN_HEIGHT);
  const closing = useSharedValue(0);
  const backdropOpacity = useSharedValue(0);
  const backdropClosing = useSharedValue(0);

  useEffect(() => {
    backdropOpacity.value = withTiming(1, { duration: BACKDROP_DURATION_MS, easing: EASE });
    mount.value = withTiming(0, { duration: OPEN_DURATION_MS, easing: EASE });
  }, [mount, backdropOpacity]);

  const close = () => {
    backdropClosing.value = withTiming(1, { duration: BACKDROP_DURATION_MS, easing: EASE });
    closing.value = withTiming(1, { duration: CLOSE_DURATION_MS, easing: EASE }, () => {
      runOnJS(onClose)();
    });
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: mount.value + closing.value * SCREEN_HEIGHT }],
  }));

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value * (1 - backdropClosing.value),
  }));

  return { animatedStyle, backdropStyle, close };
}
