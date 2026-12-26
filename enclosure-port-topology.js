/** The numbered port-to-cavity relationships mirror shipped solver
 * hr_gui_bridge.py _PORT_CAVITIES (1-based for the editor). */
export const portCavities=Object.freeze({
  bp4:[[1]],bp6p:[[1],[2]],bp6s:[[1],[1,2]],
  bp8s:[[1,3],[1,2],[3]],bp8p:[[1,3],[2,3],[3]],
  bpa:[[1],[2],[1,2]],bpb:[[1,3],[],[3]],bpc:[[1,3],[2],[3]],
  dbr:[[1,2],[2]],abc:[[1],[2],[1,2]]
});
