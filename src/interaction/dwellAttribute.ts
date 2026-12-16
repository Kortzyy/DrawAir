// Buttons and links that can be pressed by holding the two-finger pointer on
// them carry this attribute (see useAirDrawing.ts). Kept in its own module so
// screens without the camera can mark their buttons without loading it.

export const DWELL_ATTRIBUTE = 'data-dwell'

/** Class added to the button under the pointer, for its hover look. */
export const POINTED_CLASS = 'is-pointed'
