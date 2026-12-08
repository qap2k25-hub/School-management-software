'use client';

import { useEffect } from 'react';

// Zoom lock (second layer for iOS): iOS Safari ignores the viewport
// maximum-scale / user-scalable settings, so pinch gestures are blocked
// here with JS. Only multi-touch gestures are blocked — normal
// single-finger scrolling, tapping and swiping are untouched.
export default function DisableZoom() {
  useEffect(() => {
    const onGestureStart = (e: Event) => e.preventDefault();
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 1) e.preventDefault();
    };
    document.addEventListener('gesturestart', onGestureStart);
    document.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => {
      document.removeEventListener('gesturestart', onGestureStart);
      document.removeEventListener('touchmove', onTouchMove);
    };
  }, []);

  // touch-action: manipulation stops double-tap zoom while keeping
  // panning and pinch handling to the listeners above.
  return <style>{`html, body { touch-action: manipulation; }`}</style>;
}
