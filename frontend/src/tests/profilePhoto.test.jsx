import React from "react";
import { MemoryRouter } from "react-router-dom";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App.jsx";
import * as authApi from "../api/authApi.js";
import * as usersApi from "../api/usersApi.js";
import * as doctorsApi from "../api/doctorsApi.js";

vi.mock("../api/client.js", () => ({
  checkBackendHealth: vi.fn().mockResolvedValue({ status: "ok", phase: 2 }),
  setAccessToken: vi.fn(),
  getAccessToken: vi.fn(),
  setUnauthorizedHandler: vi.fn(),
  apiClient: {
    get: vi.fn().mockResolvedValue({
      data: { stats: {}, activityChart: [], upcomingAppointments: [], recentSessions: [] },
    }),
    post: vi.fn(),
  },
}));

vi.mock("../api/authApi.js", () => ({
  registerUser: vi.fn(),
  loginUser: vi.fn(),
  refreshAuthSession: vi.fn(),
  logoutUser: vi.fn().mockResolvedValue({ message: "Logged out successfully." }),
  fetchCurrentUser: vi.fn(),
}));

vi.mock("../api/usersApi.js", () => ({
  getMyUserProfile: vi.fn(),
  updateMyUserProfile: vi.fn(),
  updateMyUserSettings: vi.fn(),
  uploadMyAvatar: vi.fn(),
  deleteMyAvatar: vi.fn(),
  fetchMyAvatarBlobUrl: vi.fn(),
}));

vi.mock("../api/doctorsApi.js", () => ({
  getMyDoctorProfile: vi.fn(),
  updateMyDoctorProfile: vi.fn(),
  getSpecializations: vi.fn(),
  listVerifiedDoctors: vi.fn().mockResolvedValue({ doctors: [] }),
  getDoctorById: vi.fn(),
  getDoctorSlots: vi.fn(),
  getMyDoctorAvailability: vi.fn(),
  updateMyDoctorAvailability: vi.fn(),
}));

const ROUTER_FUTURE = { v7_startTransition: true, v7_relativeSplatPath: true };

function renderApp(initialPath = "/patient/dashboard") {
  return render(
    <MemoryRouter initialEntries={[initialPath]} future={ROUTER_FUTURE}>
      <App />
    </MemoryRouter>
  );
}

describe("Profile Photo Upload, Cropper, Navbar Dropdown & Persistence", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.clearAllMocks();

    usersApi.getMyUserProfile.mockResolvedValue({
      user: {
        id: "p1",
        name: "Ananya Verma",
        email: "ananya@gmail.com",
        role: "PATIENT",
        profilePhotoUrl: "",
      },
      profile: {
        age: 26,
        gender: "Female",
        bloodGroup: "B+",
        city: "Pune",
        allergies: [],
        chronicConditions: [],
      },
    });

    doctorsApi.getMyDoctorProfile.mockResolvedValue({
      user: {
        id: "d1",
        name: "Dr. Kavita Rao",
        email: "kavita@gmail.com",
        role: "DOCTOR",
        profilePhotoUrl: "",
      },
      profile: {
        specializationName: "Cardiologist",
        qualification: "MBBS, MD",
        registrationNumber: "MCI-901",
        hospital: "Care Hospital",
        city: "Mumbai",
        consultationFee: 900,
        bio: "Senior cardiologist",
        verificationStatus: "VERIFIED",
      },
    });
    doctorsApi.getSpecializations.mockResolvedValue({
      specializations: [{ id: "s1", name: "Cardiologist" }],
    });
  });

  it("shows default initials avatar when no photo exists and opens navbar dropdown with all 5 actions", async () => {
    localStorage.setItem("sht_phase1_preview_role", "PATIENT");
    renderApp("/patient/dashboard");

    const trigger = await screen.findByRole("button", { name: /Open profile menu/i });
    expect(trigger).toBeInTheDocument();

    fireEvent.click(trigger);

    const menu = await screen.findByRole("menu", { name: /Profile actions/i });
    expect(within(menu).getByRole("menuitem", { name: /View Profile/i })).toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: /Edit Profile/i })).toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: /Upload \/ Change Photo/i })).toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: /Account Settings/i })).toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: /Logout/i })).toBeInTheDocument();
  });

  it("opens Profile Photo modal from navbar menu and rejects invalid file type or >5 MB upload", async () => {
    authApi.loginUser.mockResolvedValueOnce({
      accessToken: "tok-1",
      user: {
        id: "u-pat-1",
        name: "Ananya Verma",
        email: "ananya@gmail.com",
        role: "PATIENT",
        profilePhotoUrl: "",
      },
    });

    renderApp("/login");
    fireEvent.change(screen.getByPlaceholderText(/you@gmail\.com/i), {
      target: { value: "ananya@gmail.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "Password@123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Sign In$/i }));

    expect(await screen.findByRole("heading", { name: /Patient Dashboard/i })).toBeInTheDocument();
    const trigger = await screen.findByRole("button", { name: /Open profile menu/i });
    fireEvent.click(trigger);
    fireEvent.click(await screen.findByRole("menuitem", { name: /Upload \/ Change Photo/i }));

    const dialog = await screen.findByRole("dialog", { name: /Manage Profile Photo/i });
    expect(within(dialog).getByText(/Drag & drop a profile photo here/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/Supports JPG, JPEG, PNG, WEBP · Max 5 MB/i)).toBeInTheDocument();

    const fileInput = within(dialog).getByTestId("avatar-file-input");

    // Reject executable file
    const exeFile = new File(["MZ-binary"], "payload.exe", { type: "application/x-msdownload" });
    fireEvent.change(fileInput, { target: { files: [exeFile] } });
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(/Unsupported format/i);

    // Reject > 5 MB file
    const oversized = new File(["x"], "huge.jpg", { type: "image/jpeg" });
    Object.defineProperty(oversized, "size", { value: 5 * 1024 * 1024 + 50 });
    fireEvent.change(fileInput, { target: { files: [oversized] } });
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(/5 MB/i);

    expect(usersApi.uploadMyAvatar).not.toHaveBeenCalled();
  });

  it("supports image crop preview, upload with progress, display sync, and photo removal", async () => {
    authApi.loginUser.mockResolvedValueOnce({
      accessToken: "tok-upload",
      user: {
        id: "u-pat-2",
        name: "Ananya Verma",
        email: "ananya@gmail.com",
        role: "PATIENT",
        profilePhotoUrl: "",
      },
    });
    usersApi.uploadMyAvatar.mockResolvedValueOnce({
      message: "Profile photo updated successfully.",
      profilePhotoUrl: "/api/users/me/avatar?v=12345",
      user: {
        id: "u-pat-2",
        name: "Ananya Verma",
        email: "ananya@gmail.com",
        role: "PATIENT",
        profilePhotoUrl: "/api/users/me/avatar?v=12345",
        profilePhotoUpdatedAt: "2026-11-27T01:00:00.000Z",
      },
    });
    usersApi.fetchMyAvatarBlobUrl.mockResolvedValue("blob:http://localhost/avatar-v1");
    usersApi.deleteMyAvatar.mockResolvedValueOnce({
      message: "Profile photo removed.",
      user: {
        id: "u-pat-2",
        name: "Ananya Verma",
        email: "ananya@gmail.com",
        role: "PATIENT",
        profilePhotoUrl: "",
        profilePhotoUpdatedAt: null,
      },
    });

    renderApp("/login");
    fireEvent.change(screen.getByPlaceholderText(/you@gmail\.com/i), {
      target: { value: "ananya@gmail.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "Password@123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Sign In$/i }));

    // Wait for dashboard route mount, then navigate via Navbar View Profile -> PatientProfilePage
    expect(await screen.findByRole("heading", { name: /Patient Dashboard/i })).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: /Open profile menu/i }));
    fireEvent.click(await screen.findByRole("menuitem", { name: /View Profile/i }));

    expect(await screen.findByRole("heading", { name: /^Patient Profile$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Upload or change profile photo/i })).toBeInTheDocument();

    // Open Upload modal via camera overlay icon
    fireEvent.click(screen.getByRole("button", { name: /Upload or change profile photo/i }));
    const dialog = await screen.findByRole("dialog", { name: /Manage Profile Photo/i });
    const fileInput = within(dialog).getByTestId("avatar-file-input");

    const pngFile = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], "portrait.png", {
      type: "image/png",
    });
    fireEvent.change(fileInput, { target: { files: [pngFile] } });

    // Wait for FileReader -> crop stage appears
    const zoomSlider = await within(dialog).findByRole("slider", { name: /Zoom profile photo/i });
    expect(within(dialog).getByLabelText(/Circular profile photo crop area/i)).toBeInTheDocument();
    fireEvent.change(zoomSlider, { target: { value: "1.6" } });
    fireEvent.click(within(dialog).getByRole("button", { name: /Reset/i }));

    fireEvent.click(within(dialog).getByRole("button", { name: /Save Photo/i }));

    await waitFor(() => {
      expect(usersApi.uploadMyAvatar).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(usersApi.fetchMyAvatarBlobUrl).toHaveBeenCalled();
    });

    // Uploaded image appears in DOM (banner + navbar + sidebar)
    const avatarImgs = await screen.findAllByAltText(/Ananya Verma profile photo/i);
    expect(avatarImgs.length).toBeGreaterThanOrEqual(2);
    expect(avatarImgs[0]).toHaveAttribute("src", "blob:http://localhost/avatar-v1");

    // Remove photo from ProfileHeroBanner
    fireEvent.click(screen.getByRole("button", { name: /Remove Photo/i }));
    await waitFor(() => {
      expect(usersApi.deleteMyAvatar).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(screen.queryByAltText(/Ananya Verma profile photo/i)).not.toBeInTheDocument();
    });
  });

  it("renders ProfileHeroBanner on Doctor and Admin profile pages", async () => {
    localStorage.setItem("sht_phase1_preview_role", "DOCTOR");
    const { unmount } = renderApp("/doctor/profile");
    expect(await screen.findByRole("heading", { name: /Doctor Profile & Credentials/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Upload or change profile photo/i })).toBeInTheDocument();
    unmount();

    localStorage.setItem("sht_phase1_preview_role", "ADMIN");
    renderApp("/admin/profile");
    expect(await screen.findByRole("heading", { name: /^Admin Profile$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Upload or change profile photo/i })).toBeInTheDocument();
  });

  it("clears avatar on logout and restores persisted profilePhotoUrl upon re-login", async () => {
    authApi.loginUser
      .mockResolvedValueOnce({
        accessToken: "tok-first",
        user: {
          id: "u-pat-3",
          name: "Vivek Singh",
          email: "vivek@gmail.com",
          role: "PATIENT",
          profilePhotoUrl: "/api/users/me/avatar?v=999",
          profilePhotoUpdatedAt: "2026-11-27T01:05:00.000Z",
        },
      })
      .mockResolvedValueOnce({
        accessToken: "tok-second",
        user: {
          id: "u-pat-3",
          name: "Vivek Singh",
          email: "vivek@gmail.com",
          role: "PATIENT",
          profilePhotoUrl: "/api/users/me/avatar?v=999",
          profilePhotoUpdatedAt: "2026-11-27T01:05:00.000Z",
        },
      });
    usersApi.fetchMyAvatarBlobUrl.mockResolvedValue("blob:http://localhost/persisted-avatar");

    renderApp("/login");
    fireEvent.change(screen.getByPlaceholderText(/you@gmail\.com/i), {
      target: { value: "vivek@gmail.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "Password@123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Sign In$/i }));

    expect(await screen.findByRole("heading", { name: /Patient Dashboard/i })).toBeInTheDocument();
    const imgsBefore = await screen.findAllByAltText(/Vivek Singh profile photo/i);
    expect(imgsBefore[0]).toHaveAttribute("src", "blob:http://localhost/persisted-avatar");

    // Logout via NavbarProfileMenu dropdown
    fireEvent.click(screen.getByRole("button", { name: /Open profile menu/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Logout/i }));

    expect(
      await screen.findByRole("heading", { name: /Sign in to Smart Health Triage/i })
    ).toBeInTheDocument();
    expect(screen.queryByAltText(/Vivek Singh profile photo/i)).not.toBeInTheDocument();

    // Re-login and verify photo is fetched & displayed again
    fireEvent.change(screen.getByPlaceholderText(/you@gmail\.com/i), {
      target: { value: "vivek@gmail.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "Password@123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Sign In$/i }));

    expect(await screen.findByRole("heading", { name: /Patient Dashboard/i })).toBeInTheDocument();
    const imgsAfter = await screen.findAllByAltText(/Vivek Singh profile photo/i);
    expect(imgsAfter[0]).toHaveAttribute("src", "blob:http://localhost/persisted-avatar");
  });
});
