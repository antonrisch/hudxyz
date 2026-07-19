import { decodeLaunchFragment, type DescriptorParseResult } from "@/shared/launch-descriptor";

/**
 * Read `#d=…` from the current location, clear the fragment immediately,
 * and return the parsed descriptor. Call before analytics init.
 */
export function consumeLaunchDescriptorFromLocation(
  loc: Pick<Location, "hash"> = window.location,
  hist: Pick<History, "replaceState"> = history,
): DescriptorParseResult {
  const result = decodeLaunchFragment(loc.hash);
  hist.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
  return result;
}
