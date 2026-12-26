/** Below this the zoom buttons take up enough of the map to cover pins. */
const MIN_SIZE_FOR_CONTROLS = 280;

/**
 * @param size - Width and height of the map in pixels
 * @returns Whether the map is big enough to carry zoom buttons
 */
export function hasRoomForControls({ x, y }: { x: number; y: number }): boolean {
  return x >= MIN_SIZE_FOR_CONTROLS && y >= MIN_SIZE_FOR_CONTROLS;
}
