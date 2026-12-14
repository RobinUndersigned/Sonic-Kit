/**
 * Returns the gap of the effect chain at a pointer position during a drag. Gap 0 lies before the first effect, gap `n`
 * after the `n`th effect.
 *
 * @param cardCenters Horizontal centers of the effect cards in chain order.
 * @param pointerX Horizontal pointer position in the coordinates of the centers.
 */
export function getEffectDropGap(cardCenters: readonly number[], pointerX: number): number {
  return cardCenters.filter(center => center < pointerX).length;
}

/**
 * Returns the chain position of an effect after dropping it into a gap of the chain.
 *
 * @param draggedIndex Chain position of the effect before the drop.
 * @param gap Gap from {@link getEffectDropGap}.
 * @returns Position after the move. It equals `draggedIndex` if the drop keeps the order.
 */
export function getDroppedEffectIndex(draggedIndex: number, gap: number): number {
  // The gaps after the dragged effect shift by one, because the effect leaves its old position.
  return gap > draggedIndex ? gap - 1 : gap;
}
