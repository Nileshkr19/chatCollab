import { createBrowserRouter, type RouteObject } from "react-router";
import { NotFoundPage } from "@/components/common/NotFoundPage";
import {
  ProtectedRoute,
  PublicOnlyRoute,
} from "@/features/auth/components/RouteGuards";
import { ForgotPasswordPage } from "@/features/auth/pages/ForgotPasswordPage";
import { LoginPage } from "@/features/auth/pages/LoginPage";
import { RegisterPage } from "@/features/auth/pages/RegisterPage";
import { ResetPasswordPage } from "@/features/auth/pages/ResetPasswordPage";
import { VerifyEmailPage } from "@/features/auth/pages/VerifyEmailPage";
import { ChannelViewPage } from "@/features/channels/pages/ChannelViewPage";
import { InvitationsPage } from "@/features/channels/pages/InvitationsPage";
import { DmConversationPage } from "@/features/direct-messages/pages/DmConversationPage";
import { DmInboxPage } from "@/features/direct-messages/pages/DmInboxPage";
import { LandingPage } from "@/features/landing/LandingPage";
import { NotificationsPage } from "@/features/notifications/pages/NotificationsPage";
import { SearchResultsPage } from "@/features/search/pages/SearchResultsPage";
import { PreferencesSettingsPage } from "@/features/settings/pages/PreferencesSettingsPage";
import { ProfileSettingsPage } from "@/features/settings/pages/ProfileSettingsPage";
import { WorkspaceSettingsPage } from "@/features/settings/pages/WorkspaceSettingsPage";
import { TasksBoardPage } from "@/features/tasks/pages/TasksBoardPage";
import { MembersDirectoryPage } from "@/features/workspaces/pages/MembersDirectoryPage";
import { WorkspaceHomePage } from "@/features/workspaces/pages/WorkspaceHomePage";
import { WorkspaceIndexPage } from "@/features/workspaces/pages/WorkspaceIndexPage";
import { WorkspaceNewPage } from "@/features/workspaces/pages/WorkspaceNewPage";
import { AppLayout } from "@/layouts/AppLayout";
import { PublicLayout } from "@/layouts/PublicLayout";

export const appRoutes: RouteObject[] = [
  {
    element: <PublicLayout />,
    children: [
      { path: "/", element: <LandingPage /> },
      {
        element: <PublicOnlyRoute />,
        children: [
          { path: "/login", element: <LoginPage /> },
          { path: "/register", element: <RegisterPage /> },
        ],
      },
      { path: "/verify-email", element: <VerifyEmailPage /> },
      { path: "/forgot-password", element: <ForgotPasswordPage /> },
      { path: "/reset-password", element: <ResetPasswordPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: "/app", element: <WorkspaceIndexPage /> },
          { path: "/app/workspaces/new", element: <WorkspaceNewPage /> },
          { path: "/app/settings/profile", element: <ProfileSettingsPage /> },
          {
            path: "/app/settings/preferences",
            element: <PreferencesSettingsPage />,
          },
          { path: "/app/:workspaceId", element: <WorkspaceHomePage /> },
          {
            path: "/app/:workspaceId/channels/:channelId",
            element: <ChannelViewPage />,
          },
          { path: "/app/:workspaceId/dm", element: <DmInboxPage /> },
          {
            path: "/app/:workspaceId/dm/:conversationId",
            element: <DmConversationPage />,
          },
          {
            path: "/app/:workspaceId/members",
            element: <MembersDirectoryPage />,
          },
          {
            path: "/app/:workspaceId/invitations",
            element: <InvitationsPage />,
          },
          { path: "/app/:workspaceId/tasks", element: <TasksBoardPage /> },
          {
            path: "/app/:workspaceId/notifications",
            element: <NotificationsPage />,
          },
          { path: "/app/:workspaceId/search", element: <SearchResultsPage /> },
          {
            path: "/app/:workspaceId/settings",
            element: <WorkspaceSettingsPage />,
          },
          { path: "/app/*", element: <NotFoundPage /> },
        ],
      },
    ],
  },
];

export const router = createBrowserRouter(appRoutes);
