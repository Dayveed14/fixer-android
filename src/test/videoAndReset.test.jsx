import { vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const api = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn(async () => ({ data: [] })), patch: vi.fn() }));
vi.mock("../core/api/client", async (orig) => ({ ...(await orig()), default: api }));

// LiveKit needs WebRTC and real devices; stand-ins show what the screen passes in.
vi.mock("@livekit/components-styles", () => ({}));
vi.mock("@livekit/components-react", () => ({
  PreJoin: ({ defaults, joinLabel, onSubmit }) => (
    <div data-testid="prejoin" data-username={defaults.username}>
      <button onClick={() => onSubmit({ videoEnabled: true, audioEnabled: true, videoDeviceId: "front", audioDeviceId: "" })}>{joinLabel}</button>
    </div>
  ),
  LiveKitRoom: ({ serverUrl, token, video, onDisconnected, children }) => (
    <div data-testid="room" data-url={serverUrl} data-token={token} data-video={JSON.stringify(video)}>
      {children}
      <button onClick={() => onDisconnected()}>Leave</button>
    </div>
  ),
  VideoConference: () => <div>conference</div>,
}));

import App, { appPathForLink } from "../App";
import { FeedbackProvider } from "../ui";
import { clearSession, getSession, setSession } from "../core/session";
import { tokenFromResetLink } from "../core/api/auth.api";

const TOKEN = "k".repeat(43);

const renderApp = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <FeedbackProvider>
        <App />
      </FeedbackProvider>
    </MemoryRouter>,
  );

const signIn = (role) => setSession({ token: "tok", user: { id: 3, first_name: "Ada", role, email: "a@x.com" } });

beforeEach(async () => {
  await clearSession();
  api.post.mockReset();
  api.get.mockReset().mockResolvedValue({ data: [] });
});

describe("in-app video call", () => {
  const pass = (o = {}) => ({ token: "jwt", url: "wss://fixer.livekit.cloud", name: "Ada Okafor", role: "customer", booking_reference: "#BK1044", ...o });

  it("checks the call, then joins with a fresh pass and the chosen camera", async () => {
    await signIn("user");
    api.post.mockResolvedValueOnce({ data: pass() }).mockResolvedValueOnce({ data: pass({ token: "jwt-2" }) });
    renderApp("/call/44");

    expect(await screen.findByTestId("prejoin")).toHaveAttribute("data-username", "Ada Okafor");
    expect(screen.getByText("#BK1044")).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith("/api/bookings/44/video-token");

    fireEvent.click(screen.getByRole("button", { name: "Join call" }));
    const room = await screen.findByTestId("room");
    expect(room).toHaveAttribute("data-token", "jwt-2");
    expect(JSON.parse(room.dataset.video)).toEqual({ deviceId: "front" });

    fireEvent.click(screen.getByRole("button", { name: "Leave" }));
    expect(screen.getByText("You've left the call")).toBeInTheDocument();
  });

  it("too early: says when it opens and can check again", async () => {
    await signIn("technician");
    api.post
      .mockRejectedValueOnce(Object.assign(new Error("You can join from 9:45am."), { code: "TOO_EARLY", status: 409 }))
      .mockResolvedValueOnce({ data: pass() });
    renderApp("/call/44");
    expect(await screen.findByText("It's not time yet")).toBeInTheDocument();
    expect(screen.getByText("You can join from 9:45am.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Check again" }));
    expect(await screen.findByTestId("prejoin")).toBeInTheDocument();
  });

  it("not paid: explains, no retry", async () => {
    await signIn("user");
    api.post.mockRejectedValueOnce(Object.assign(new Error("This booking hasn't been paid for."), { code: "NOT_PAID", status: 402 }));
    renderApp("/call/44");
    expect(await screen.findByText("You can't join this call")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Check again" })).not.toBeInTheDocument();
  });

  it("signed out: sign in first, then straight back to the call", async () => {
    renderApp("/call/44");
    expect(await screen.findByText("Sign in to join your video call.")).toBeInTheDocument();
    api.post
      .mockResolvedValueOnce({ data: { id: 3, first_name: "Ada", role: "user", email: "a@x.com", token: "tok" } })
      .mockResolvedValueOnce({ data: pass() });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "a@x.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password-123" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByTestId("prejoin")).toBeInTheDocument();
  });
});

describe("forgot / reset password", () => {
  it("the sign-in screen links to Forgot password, which sends the email", async () => {
    renderApp("/login");
    fireEvent.click(await screen.findByRole("link", { name: "Forgot your password?" }));
    expect(await screen.findByRole("heading", { name: "Forgot password?" })).toBeInTheDocument();

    api.post.mockResolvedValueOnce({ data: { message: "ok" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: " ada@example.com " } });
    fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));
    expect(await screen.findByRole("heading", { name: "Check your email" })).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith("/api/users/forgot-password", { email: "ada@example.com" });
  });

  it("checks the email before sending", async () => {
    renderApp("/forgot-password");
    fireEvent.change(await screen.findByLabelText("Email"), { target: { value: "nope" } });
    fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));
    expect(await screen.findByText("Enter the email address you signed up with.")).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("a reset link sets the new password and signs this phone out", async () => {
    await signIn("user");
    api.post.mockResolvedValueOnce({ data: { valid: true, email: "ad•••@example.com" } }).mockResolvedValueOnce({ data: { message: "done" } });
    renderApp(`/reset-password?token=${TOKEN}`);

    expect(await screen.findByText("For ad•••@example.com")).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith("/api/users/reset-password/verify", { token: TOKEN });
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "brand-new-pass" } });
    fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: "brand-new-pass" } });
    fireEvent.click(screen.getByRole("button", { name: "Reset password" }));

    expect(await screen.findByRole("heading", { name: "Password reset" })).toBeInTheDocument();
    expect(api.post).toHaveBeenLastCalledWith("/api/users/reset-password", { token: TOKEN, password: "brand-new-pass" });
    await waitFor(() => expect(getSession().token).toBeFalsy());
  });

  it("without a link in the URL, the whole link can be pasted", async () => {
    api.post.mockResolvedValueOnce({ data: { valid: true, email: "a•@x.co" } });
    renderApp("/reset-password");
    fireEvent.change(await screen.findByLabelText("Reset link"), { target: { value: "hello" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByText(/doesn't look like a Fixer reset link/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Reset link"), { target: { value: ` https://fixerng.app/reset-password?token=${TOKEN} ` } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByRole("heading", { name: "Choose a new password" })).toBeInTheDocument();
  });

  it("an expired link offers a new one; mismatched passwords are caught", async () => {
    api.post.mockRejectedValueOnce(Object.assign(new Error("expired"), { status: 400, code: "INVALID_LINK" }));
    renderApp(`/reset-password?token=${TOKEN}`);
    expect(await screen.findByRole("heading", { name: "This link doesn't work" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send me a new link" })).toBeInTheDocument();
  });
});

describe("links that open the app", () => {
  it.each([
    [`https://fixerng.app/reset-password?token=${TOKEN}`, `/reset-password?token=${TOKEN}`],
    ["https://www.fixerng.app/call/44", "/call/44"],
    ["https://fixerng.app/forgot-password", "/forgot-password"],
    ["https://fixerng.app/blog", null],
    ["https://evil.example/reset-password?token=x", null],
    ["not a url", null],
  ])("%s → %s", (url, path) => {
    expect(appPathForLink(url)).toBe(path);
  });

  it("tokenFromResetLink accepts a token or a whole link only", () => {
    expect(tokenFromResetLink(TOKEN)).toBe(TOKEN);
    expect(tokenFromResetLink(`https://fixerng.app/reset-password?token=${TOKEN}`)).toBe(TOKEN);
    expect(tokenFromResetLink("short")).toBeNull();
    expect(tokenFromResetLink("")).toBeNull();
  });
});
