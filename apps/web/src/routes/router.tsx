import { isDemo } from "@/features/demo/mode";
import { lazy } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";
import {
  ProtectedRoute,
  PublicRoute,
} from "@/features/auth/components/RouteGuards";
import { ChatAppLayout } from "@/shared/components/layout/ChatAppLayout";
import { withSuspense } from "@/shared/components/layout/withSuspense";
import { RouteThemeMode } from "./RouteThemeMode";

import MagicLinkPage from "@/pages/MagicLinkPage";

const LandingPage = lazy(() => import("@/pages/LandingPage"));
const AuthPage = lazy(() => import("@/pages/AuthPage"));
const DashboardPage = lazy(() => import("@/pages/DashboardPage"));
const GroupDetailsPage = lazy(() => import("@/pages/GroupDetailsPage"));
const AnalyticsPage = lazy(() => import("@/pages/AnalyticsPage"));
const ProfilePage = lazy(() => import("@/pages/ProfilePage"));
const OnboardingPage = lazy(() => import("@/pages/OnboardingPage"));
const JoinGroupPage = lazy(() => import("@/pages/JoinGroupPage"));
const TermsPage = lazy(() => import("@/pages/TermsPage"));
const PrivacyPage = lazy(() => import("@/pages/PrivacyPage"));
const NotFoundPage = lazy(() => import("@/pages/NotFoundPage"));

const workspace = {
  element: <ChatAppLayout />,
  children: [
    { path: "dashboard", element: withSuspense(DashboardPage) },
    { path: "groups/:id", element: withSuspense(GroupDetailsPage) },
    { path: "analytics", element: withSuspense(AnalyticsPage) },
    ...(!isDemo ? [{ path: "profile", element: withSuspense(ProfilePage) }] : []),
  ],
};

export const router = createBrowserRouter([
  {
    element: <RouteThemeMode />,
    children: isDemo ? [
      workspace,
      { path: "*", element: <Navigate to="/dashboard" replace /> },
    ] : [
      // Public static pages (no auth required)
      { path: "terms", element: withSuspense(TermsPage) },
      { path: "privacy", element: withSuspense(PrivacyPage) },
      { path: "auth/confirm", element: <MagicLinkPage /> },

      // Invite links — handled by JoinGroupPage which redirects to login if needed
      { path: "groups/join/:inviteCode", element: withSuspense(JoinGroupPage) },

      {
        element: <PublicRoute />,
        children: [
          { index: true, element: withSuspense(LandingPage) },
          { path: "login", element: withSuspense(AuthPage) },
          { path: "signup", element: withSuspense(AuthPage) },
        ],
      },

      {
        element: <ProtectedRoute />,
        children: [
          { path: "onboarding", element: withSuspense(OnboardingPage) },
          workspace,
        ],
      },

      // Catch-all 404
      { path: "*", element: withSuspense(NotFoundPage) },
    ],
  },
], { basename: isDemo ? "/demo" : "/" });
