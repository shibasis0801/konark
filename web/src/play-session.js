// Keep the normal browser controls available when the platform lacks raw input.
export async function captureMouse(canvas, raw, playing, failed = () => {}) {
  if (!canvas.requestPointerLock || !playing()) return
  try {
    if (raw) {
      try {
        await canvas.requestPointerLock({ unadjustedMovement: true })
        return
      } catch (error) {
        if (!playing()) return
        if (error?.name !== 'NotSupportedError' && !(error instanceof TypeError)) return failed()
      }
    }
    await canvas.requestPointerLock()
  } catch {
    // A denied request leaves drag-to-look and the controller available.
    failed()
  }
}

// A request can complete after a pause. Only the current play session may keep
// its sentinel. Never reacquire on a system release or a low battery warning.
export function screenAwake(service) {
  let token,
    generation = 0,
    wanted = false
  return async (active) => {
    if (!service || active === wanted) return
    wanted = active
    const ticket = ++generation
    try {
      if (!active) {
        const old = token
        token = null
        await old?.release()
        return
      }
      const next = await service.request('screen')
      if (ticket !== generation) await next.release()
      else {
        token = next
        next.addEventListener?.('release', () => {
          if (token === next) token = null
        }, { once: true })
      }
    } catch {
      // A battery, platform or permission policy may disable the feature.
    }
  }
}
