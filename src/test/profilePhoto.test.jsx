import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderAt } from "./helpers";
import Account from "../screens/shared/Account";
import api from "../core/api/client";
import { clearSession, getSession, setSession } from "../core/session";
import { shrinkPhoto } from "../core/utils/avatarImage";

vi.mock("../core/utils/avatarImage", () => ({ shrinkPhoto: vi.fn(async () => new Blob(["x"], { type: "image/jpeg" })) }));

const ADA = { id: 7, first_name: "Ada", last_name: "Obi", email: "a@b.c", role: "user" };
const PHOTO = "https://res.cloudinary.com/x/1.jpg";
const pick = () => fireEvent.change(screen.getByLabelText("Photo file"), { target: { files: [new File(["x"], "me.jpg", { type: "image/jpeg" })] } });

describe("profile photo", () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    shrinkPhoto.mockResolvedValue(new Blob(["x"], { type: "image/jpeg" }));
    vi.spyOn(api, "get").mockRejectedValue(new Error("offline"));
    await setSession({ token: "t", user: ADA });
  });
  afterEach(() => clearSession());

  it("adds a photo, shows it, and stays signed in", async () => {
    const put = vi.spyOn(api, "put").mockResolvedValue({ data: { avatar_url: PHOTO } });
    const { container } = renderAt(<Account />, { path: "/c/account" });
    expect(screen.getByText("AO")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add photo" }));
    pick();
    await waitFor(() => expect(container.querySelector(".profile-head img")).toHaveAttribute("src", PHOTO));
    expect(put.mock.calls[0][0]).toBe("/api/users/me/avatar");
    expect(put.mock.calls[0][1].get("avatar")).toBeInstanceOf(Blob);
    expect(getSession()).toMatchObject({ token: "t", user: { id: 7, avatar_url: PHOTO } });
  });

  it("removes a photo", async () => {
    await setSession({ user: { ...ADA, avatar_url: PHOTO } });
    vi.spyOn(api, "delete").mockResolvedValue({ data: { avatar_url: null } });
    renderAt(<Account />, { path: "/c/account" });
    fireEvent.click(screen.getByRole("button", { name: "Change photo" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove photo" }));
    expect(await screen.findByRole("button", { name: "Add photo" })).toBeInTheDocument();
    expect(getSession().user.avatar_url).toBeNull();
  });

  it("keeps the sheet open and says why if it fails", async () => {
    vi.spyOn(api, "put").mockRejectedValue(new Error("We couldn't upload your photo."));
    renderAt(<Account />, { path: "/c/account" });
    fireEvent.click(screen.getByRole("button", { name: "Add photo" }));
    pick();
    expect(await screen.findByText("We couldn't upload your photo.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Choose a photo" })).toBeEnabled();
  });
});
