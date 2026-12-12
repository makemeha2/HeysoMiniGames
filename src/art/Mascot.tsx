import type { JSX } from 'react';
import { MASCOT_NAME } from './mascotName';
import { PigFace, type PigExpression } from './PigFace';
import './Mascot.css';

export function Mascot({
  expression,
  message,
  size = 96,
}: {
  expression: PigExpression;
  message?: string;
  size?: number;
}): JSX.Element {
  return (
    <div className="mascot">
      <div className="mascot__pig">
        <PigFace variant="pink" expression={expression} size={size} title={MASCOT_NAME} />
      </div>
      {message && <p className="mascot__bubble">{message}</p>}
    </div>
  );
}
