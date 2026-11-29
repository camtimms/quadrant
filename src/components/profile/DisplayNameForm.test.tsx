// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The real actions run on the server; the form only needs stand-ins.
const removePicture = vi.hoisted(() => vi.fn());
const saveDisplayName = vi.hoisted(() => vi.fn());
vi.mock("@/app/(app)/actions/profile", () => ({ saveDisplayName }));
// The short messages (R111): recorded instead of drawn.
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
vi.mock("@/app/(app)/actions/picture", () => ({
  savePicture: vi.fn(),
  removePicture,
}));

import { DisplayNameForm } from "@/components/profile/DisplayNameForm";

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  removePicture.mockReset();
  removePicture.mockResolvedValue({ status: "ok" });
  saveDisplayName.mockReset();
  saveDisplayName.mockResolvedValue({});
});

const GOOGLE = "https://lh3.googleusercontent.com/a/abc123=s96-c";
const OWN = "/api/avatar/6a1f0c2e-9b7d-4e3a-8f21-0d5c4b3a2e1f?v=3";

function renderForm(
  props: Partial<Parameters<typeof DisplayNameForm>[0]> = {},
) {
  return render(
    <DisplayNameForm
      initialName="Cam"
      submitLabel="Save"
      pictureChoice="google"
      googlePicture={GOOGLE}
      ownPicture={null}
      {...props}
    />,
  );
}

const choice = (name: RegExp) =>
  screen.getByRole("radio", { name }) as HTMLInputElement;
const preview = () => screen.getByTestId("picture-preview");
const previewImage = () =>
  preview().querySelector("img")?.getAttribute("src") ?? null;

describe("DisplayNameForm: the picture choice (R79)", () => {
  it("offers three choices, sent as the 'picture' field", () => {
    renderForm();
    const radios = screen.getAllByRole("radio") as HTMLInputElement[];
    expect(radios.map((radio) => radio.value)).toEqual([
      "google",
      "upload",
      "initial",
    ]);
    expect(radios.every((radio) => radio.name === "picture")).toBe(true);
  });

  it("starts on the stored choice", () => {
    renderForm({ pictureChoice: "initial" });
    expect(choice(/Just my initial/).checked).toBe(true);
  });

  // What friends will see, for whichever is chosen.
  it("previews the chosen picture", () => {
    renderForm({ ownPicture: OWN });
    expect(previewImage()).toBe(GOOGLE);

    fireEvent.click(choice(/My own picture/));
    expect(previewImage()).toBe(OWN);

    fireEvent.click(choice(/Just my initial/));
    expect(previewImage()).toBeNull();
    expect(preview().textContent).toBe("C");
  });

  // E27: no Google picture to choose.
  it("cannot choose Google's picture when the account has none", () => {
    renderForm({ googlePicture: null, pictureChoice: "initial" });
    expect(choice(/My Google picture/).disabled).toBe(true);
    expect(screen.getByText(/Your Google account has no picture/)).toBeTruthy();
  });

  // E69: nothing uploaded yet.
  it("needs an upload before 'my own picture' can be chosen", () => {
    renderForm({ ownPicture: null });
    expect(choice(/My own picture/).disabled).toBe(true);
    expect(
      screen.getByRole("button", { name: "Upload a picture" }),
    ).toBeTruthy();
  });

  it("offers to replace or remove an uploaded picture", () => {
    renderForm({ ownPicture: OWN, pictureChoice: "upload" });
    expect(choice(/My own picture/).disabled).toBe(false);
    expect(screen.getByRole("button", { name: "Replace" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remove" })).toBeTruthy();
  });

  it("opens the cropper to upload", () => {
    renderForm();
    fireEvent.click(screen.getByRole("button", { name: "Upload a picture" }));
    expect(screen.getByLabelText("Choose a photo")).toBeTruthy();
  });

  it("removes the uploaded picture through the server", async () => {
    renderForm({ ownPicture: OWN, pictureChoice: "upload" });
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: "Remove" })),
    );
    expect(removePicture).toHaveBeenCalled();
    // R111 (T59)
    expect(toast.success).toHaveBeenCalledWith(
      "Picture removed",
      expect.anything(),
    );
  });

  it("says so in a message if the picture could not be removed", async () => {
    removePicture.mockResolvedValue({
      status: "error",
      message: "That picture couldn't be removed. Please try again.",
    });
    renderForm({ ownPicture: OWN, pictureChoice: "upload" });
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: "Remove" })),
    );
    expect(toast.error).toHaveBeenCalledWith(
      "That picture couldn't be removed. Please try again.",
      expect.anything(),
    );
  });

  // E92 (T59): the save never reached the server; the typed name stays.
  it("keeps the typed name when the save never reached the server", async () => {
    saveDisplayName.mockRejectedValue(new TypeError("Failed to fetch"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderForm({ initialName: "Cam" });
    const name = screen.getByLabelText("Display name") as HTMLInputElement;
    fireEvent.change(name, { target: { value: "Cameron" } });

    await act(async () => {
      fireEvent.submit(name.closest("form")!);
    });

    expect(toast.error).toHaveBeenCalledWith(
      expect.stringMatching(/^Couldn't save/),
      expect.anything(),
    );
    expect(
      (screen.getByLabelText("Display name") as HTMLInputElement).value,
    ).toBe("Cameron");
  });

  it("still has the display name field", () => {
    renderForm({ initialName: "Cam" });
    expect(
      (screen.getByLabelText("Display name") as HTMLInputElement).value,
    ).toBe("Cam");
  });
});
