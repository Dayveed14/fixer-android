import { MdCall, MdVideocam, MdDesktopWindows, MdHome } from "react-icons/md";

/** One icon per kind of booking, the same on every screen. */
export const BOOKING_ICONS = {
  voice: <MdCall />,
  video: <MdVideocam />,
  remote: <MdDesktopWindows />,
  remote_desktop: <MdDesktopWindows />,
  visit: <MdHome />,
};
