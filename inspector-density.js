/** Content-dependent near-fit density is useful in the traditional inspector,
 * but Experimental enclosure options are revealed interactively. Keep their
 * baseline row spacing fixed; use the existing reserved scrollbar instead.
 */
export function shouldCompactInspector({desktop,experimental,enclosure,clientHeight,scrollHeight}){
  if(!desktop||!(clientHeight>0)||experimental&&enclosure)return false;
  const extra=scrollHeight-clientHeight;
  return extra>0&&extra<=Math.min(96,clientHeight*.13);
}
