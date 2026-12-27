import { vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AppBar } from "../ui";
import { FestiveBanner, FestiveSnow } from "../ui/festive/Festive";
import { _resetFestiveStore } from "../core/seasonal/season";
import { youtubeEmbedUrl, youtubeId } from "../core/utils/youtube";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("../core/api/client", async (orig) => ({ ...(await orig()), default: api }));
import Reader from "../screens/public/Reader";
import { Route, Routes } from "react-router-dom";

const IN_SEASON = new Date("2026-12-27T19:00:00Z");
const OUT_OF_SEASON = new Date("2027-01-07T08:00:00Z");

beforeEach(() => {
  vi.stubEnv("VITE_SEASONAL", ""); // the suite turns effects off; here we use the real dates
  localStorage.clear();
  sessionStorage.clear();
  _resetFestiveStore();
  HTMLCanvasElement.prototype.getContext = () => null; // jsdom has no canvas
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const at = (date) => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(date);
};

const renderAt = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppBar title="Screen" />
      <FestiveBanner />
      <FestiveSnow />
    </MemoryRouter>,
  );

describe("festive season", () => {
  it.each(["/", "/learn", "/c", "/c/repairs"])("guests and customers get it (%s)", (path) => {
    at(IN_SEASON);
    const { container } = renderAt(path);
    expect(screen.getByText(/Merry Christmas & Happy New Year/)).toBeInTheDocument();
    expect(container.querySelector(".appbar .festive-lights")).toBeInTheDocument();
    expect(container.querySelectorAll(".festive-bulb")).toHaveLength(14);
    expect(container.querySelector("canvas.festive-snow")).toBeInTheDocument();
  });

  it.each(["/t", "/t/jobs", "/a", "/a/bookings", "/call/44"])("technicians, admins and calls stay plain (%s)", (path) => {
    at(IN_SEASON);
    const { container } = renderAt(path);
    expect(container.querySelector(".festive-banner, .festive-lights, .festive-snow, .festive-restore")).toBeNull();
  });

  it("nothing out of season", () => {
    at(OUT_OF_SEASON);
    const { container } = renderAt("/");
    expect(container.querySelector(".festive-banner, .festive-lights, .festive-snow, .festive-restore")).toBeNull();
  });

  it("turn off (remembered for this season) and back on", () => {
    at(IN_SEASON);
    const { container, unmount } = renderAt("/");
    fireEvent.click(screen.getByRole("button", { name: "Turn off effects" }));
    expect(container.querySelector(".festive-banner, .festive-lights, .festive-snow")).toBeNull();
    expect(localStorage.getItem("fixer_festive_off_2026")).toBe("1");

    unmount();
    _resetFestiveStore();
    renderAt("/c");
    fireEvent.click(screen.getByRole("button", { name: /Turn festive effects back on/ }));
    expect(screen.getByText(/Merry Christmas/)).toBeInTheDocument();
  });

  it("all four bulb colours, neighbours differ", () => {
    at(IN_SEASON);
    const { container } = renderAt("/");
    const colours = [...container.querySelectorAll(".festive-bulb")].map((b) => b.className.match(/--(\d)/)[1]);
    expect(new Set(colours).size).toBe(4);
    expect(colours.some((c, i) => i > 0 && c === colours[i - 1])).toBe(false);
  });
});

describe("YouTube videos", () => {
  it("youtubeId and the embed URL", () => {
    expect(youtubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://youtu.be/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://res.cloudinary.com/x/video/upload/a.mp4")).toBeNull();
    expect(youtubeEmbedUrl("dQw4w9WgXcQ", "https://localhost")).toBe(
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&modestbranding=1&playsinline=1&origin=https%3A%2F%2Flocalhost",
    );
  });

  const openVideo = async (video) => {
    api.get.mockResolvedValueOnce({ data: { title: "Clean a Fan", content: "Steps", category: "Maintenance", created_at: "2026-12-01", ...video } });
    render(
      <MemoryRouter initialEntries={["/learn/video/clean-a-fan"]}>
        <Routes>
          <Route path="/learn/:kind/:slug" element={<Reader />} />
        </Routes>
      </MemoryRouter>,
    );
    return screen.findAllByRole("heading", { name: "Clean a Fan", level: 1 });
  };

  it("YouTube links play in YouTube's player (strict-origin referrer) with an app fallback", async () => {
    await openVideo({ video_url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" });
    const frame = screen.getByTitle("Clean a Fan");
    expect(frame.tagName).toBe("IFRAME");
    expect(frame.getAttribute("src")).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?/);
    expect(frame.getAttribute("referrerpolicy")).toBe("strict-origin");
    expect(screen.getByRole("button", { name: "Open in YouTube app" })).toBeInTheDocument();
  });

  it("uploaded videos still use the normal player", async () => {
    await openVideo({ video_url: "https://res.cloudinary.com/x/video/upload/a.mp4" });
    expect(document.querySelector("video")).toHaveAttribute("src", "https://res.cloudinary.com/x/video/upload/a.mp4");
    expect(screen.queryByRole("button", { name: "Open in YouTube app" })).not.toBeInTheDocument();
  });
});
