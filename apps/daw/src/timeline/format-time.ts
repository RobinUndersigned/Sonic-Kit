/**
 * Formats a time as minutes and seconds, for example `1:05.250` for 65.25 seconds with three fraction digits.
 * Negative times are formatted as zero.
 *
 * @throws RangeError If the fraction digits are not an integer between 0 and 3.
 */
export function formatTime(seconds: number, fractionDigits: number): string {
  if (!Number.isInteger(fractionDigits) || fractionDigits < 0 || fractionDigits > 3) {
    throw new RangeError(`Fraction digits must be an integer between 0 and 3, but were ${fractionDigits}.`);
  }

  const unitsPerSecond = 10 ** fractionDigits;
  // Rounding the whole time first turns 59.9996 seconds into 1:00.000 instead of 0:60.000.
  const totalUnits = Math.round(Math.max(0, seconds) * unitsPerSecond);
  const totalSeconds = Math.floor(totalUnits / unitsPerSecond);
  const minutes = Math.floor(totalSeconds / 60);
  const secondsText = String(totalSeconds % 60).padStart(2, "0");

  if (fractionDigits === 0) {
    return `${minutes}:${secondsText}`;
  }

  const fractionText = String(totalUnits % unitsPerSecond).padStart(fractionDigits, "0");

  return `${minutes}:${secondsText}.${fractionText}`;
}
