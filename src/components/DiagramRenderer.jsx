import React, { useMemo } from 'react';
import { renderDiagramSvg } from '../lib/diagramEngine';

/**
 * Renders crisp WAEC-style Math/Science vector diagrams on screen & PDF printouts.
 * For student sketch questions (`placement === 'marking_scheme'`), displays a neat blank
 * drawing box on the Student Paper and the exact solved diagram inside the Marking Scheme!
 */
export default function DiagramRenderer({ diagram, context = 'question' }) {
  const svgMarkup = useMemo(() => renderDiagramSvg(diagram), [diagram]);

  if (!diagram || !svgMarkup) return null;

  const placement = diagram.placement || 'question';

  // On the student exam paper: if the student is supposed to draw it, print a clean sketch box!
  if (context === 'question' && placement === 'marking_scheme') {
    return (
      <div className="lp-avoid-break my-3 flex h-32 w-full max-w-md flex-col items-center justify-center rounded-lg border border-dashed border-slate-400 bg-slate-50/40 px-4 text-center text-xs italic text-slate-500">
        <span>[ Candidate Diagram Space — Draw and label your diagram neatly here ]</span>
      </div>
    );
  }

  // Only show in Marking Scheme if placement is 'marking_scheme' or 'both'
  if (context === 'marking_scheme' && placement === 'question') {
    return null;
  }

  return (
    <div
      className="lp-avoid-break my-3 inline-block max-w-full overflow-x-auto rounded-lg"
      dangerouslySetInnerHTML={{ __html: svgMarkup }}
    />
  );
}
