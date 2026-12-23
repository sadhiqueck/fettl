// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AxiosError } from "axios";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { apiClient } from "@/shared/lib/apiClient";
import AuthPage from "@/pages/AuthPage";
import { ProtectedRoute, PublicRoute } from "./RouteGuards";

vi.mock("@/shared/lib/apiClient", () => ({
  apiClient: { get: vi.fn(), post: vi.fn() },
}));

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.clearAllMocks();
});

it.each(["/dashboard", "/profile", "/analytics", "/groups/shared-trip"])(
  "opens sign-in from %s when the session has expired",
  async (path) => {
    vi.mocked(apiClient.get).mockRejectedValue(
      Object.assign(new AxiosError("Session expired"), {
        response: { status: 401 },
      }),
    );
    const client = new QueryClient();

    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route path="*" element={<h1>Private workspace</h1>} />
            </Route>
            <Route element={<PublicRoute />}>
              <Route path="/login" element={<AuthPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByRole("heading", { name: "Welcome back" }),
    ).toBeTruthy();
    expect(screen.queryByText("Private workspace")).toBeNull();
  },
);

it("offers a retry on connection failure without redirecting to sign-in", async () => {
  vi.mocked(apiClient.get)
    .mockRejectedValueOnce(new AxiosError("Network Error", "ERR_NETWORK"))
    .mockResolvedValue({ data: { id: "user", isOnboarded: true } });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<h1>Private workspace</h1>} />
          </Route>
          <Route element={<PublicRoute />}>
            <Route path="/login" element={<AuthPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

  expect(await screen.findByRole("heading", { name: "Can’t connect to Fettl" })).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Welcome back" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("heading", { name: "Private workspace" })).toBeTruthy();
});

it("keeps the OTP step after the sign-in page remounts", async () => {
  vi.mocked(apiClient.get).mockRejectedValue(new AxiosError("No session"));
  vi.mocked(apiClient.post).mockResolvedValue({ data: { message: "Sent" } });
  const renderLogin = () =>
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={["/login"]}>
          <Routes>
            <Route element={<PublicRoute />}>
              <Route path="/login" element={<AuthPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

  const first = renderLogin();
  fireEvent.change(await screen.findByLabelText("Email address"), {
    target: { value: "Person@Example.com" },
  });
  fireEvent.click(screen.getByRole("button", { name: /Continue with email/i }));
  expect(await screen.findByLabelText("Verification code")).toBeTruthy();
  expect(screen.getByText(/person@example.com/)).toBeTruthy();
  expect(screen.queryByRole("link", { name: /Open Gmail/i })).toBeNull();
  expect(apiClient.post).toHaveBeenCalledWith("/auth/passwordless/start", {
    email: "person@example.com",
  });

  first.unmount();
  renderLogin();
  expect(await screen.findByLabelText("Verification code")).toBeTruthy();
  expect(screen.queryByLabelText("Email address")).toBeNull();
});

it("offers a direct inbox link after sending a code to Gmail", async () => {
  vi.mocked(apiClient.get).mockRejectedValue(new AxiosError("No session"));
  vi.mocked(apiClient.post).mockResolvedValue({ data: { message: "Sent" } });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/login"]}>
        <Routes>
          <Route element={<PublicRoute />}>
            <Route path="/login" element={<AuthPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

  fireEvent.change(await screen.findByLabelText("Email address"), {
    target: { value: "person@gmail.com" },
  });
  fireEvent.click(screen.getByRole("button", { name: /Continue with email/i }));
  const link = await screen.findByRole("link", { name: "Open Gmail" });
  expect(link.getAttribute("href")).toBe("https://mail.google.com/");
  expect(link.getAttribute("target")).toBe("_blank");
  expect(screen.getByLabelText("Verification code")).toBeTruthy();
});

it("shows the public home page during the session check, then redirects signed-in users", async () => {
  vi.mocked(apiClient.get).mockResolvedValue({ data: { id: "user", isOnboarded: true } });

  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <Routes>
          <Route element={<PublicRoute />}>
            <Route index element={<h1>Public home</h1>} />
          </Route>
          <Route path="/dashboard" element={<h1>Dashboard</h1>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

  expect(screen.getByRole("heading", { name: "Public home" })).toBeTruthy();
  expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeTruthy();
});

it("resumes an expired chat link once after login", async () => {
  vi.mocked(apiClient.get).mockRejectedValueOnce(
    Object.assign(new AxiosError("Session expired"), { response: { status: 401 } }),
  ).mockResolvedValue({ data: { id: "user", isOnboarded: true } });
  function open(path: string) {
    return render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<h1>Dashboard</h1>} />
              <Route path="/groups/weekend" element={<h1>Weekend chat</h1>} />
            </Route>
            <Route path="/login" element={<h1>Sign in</h1>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
  }
  const first = open("/groups/weekend");
  await screen.findByText("Sign in");
  first.unmount();
  const second = open("/dashboard");
  await screen.findByText("Weekend chat");
  second.unmount();
  open("/dashboard");
  await screen.findByText("Dashboard");
});
