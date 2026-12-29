// Root motion belongs to the camera path. Use its signed travel for the pose,
// including on reverse scroll. Cap only implausibly fast scrubs, never a normal walk.
const STRIDE = 1.496;
const CONTACTS = [.28, .78]; // Leading heel settles before the toe rolls down.
export function advanceStride(phase, distance, dt, duration) {
  if (dt <= 0 || Math.abs(distance) > STRIDE / 2) return { phase, contact: false };
  const cycles = distance / STRIDE;
  const limit = 1.4 * dt / duration;
  const end = phase + Math.max(-limit, Math.min(limit, cycles));
  const contact = cycles > 0 && cycles <= limit && CONTACTS.some(at =>
    (at > phase ? at : at + 1) <= end);
  return { phase: (end + 1) % 1, contact };
}
