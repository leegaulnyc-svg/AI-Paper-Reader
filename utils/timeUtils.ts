/**
 * Formats a duration in seconds into a "mm:ss" string format.
 * @param seconds The total number of seconds.
 * @returns A string formatted as minutes and seconds (e.g., "04:32").
 */
export function formatTime(seconds: number): string {
  const totalSeconds = Math.floor(seconds);
  const minutes = Math.floor(totalSeconds / 60);
  const remainingSeconds = totalSeconds % 60;

  const paddedMinutes = String(minutes).padStart(2, '0');
  const paddedSeconds = String(remainingSeconds).padStart(2, '0');

  return `${paddedMinutes}:${paddedSeconds}`;
}
