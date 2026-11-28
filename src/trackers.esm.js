/* ESM entry. The UMD file assigns globalThis.Trackers when evaluated. */
import "./trackers.js";
const Trackers = globalThis.Trackers;
export { Trackers };
export default Trackers;
