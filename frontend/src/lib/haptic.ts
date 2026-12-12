/** A short buzz where the device has one (Android); silent elsewhere. */
export function buzz(pattern: number | number[]): void {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // a blocked or missing vibrator is fine
  }
}
