import { memo } from 'react';
import wide from './port-wide.svg?raw';
import tall from './port-tall.svg?raw';

// Only local, build-time illustrations. Keep the SVG nodes mounted while
// controls change so that pause/resume preserves the current frame.
const artwork = { __html: wide + tall };

export const PortTransit = memo(function PortTransit() {
  return <div className="port-transit" aria-hidden="true" dangerouslySetInnerHTML={artwork} />;
});
