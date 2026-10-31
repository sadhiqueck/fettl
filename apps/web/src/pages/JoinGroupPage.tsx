import { useEffect } from "react";
import { isAxiosError } from "axios";
import { useNavigate, useParams } from "react-router-dom";
import { UsersRound } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useUserProfile } from "@/shared/hooks/useUser";
import { useInvitePreview, useJoinGroup } from "@/features/groups/hooks/useGroups";
import { parseInviteCode } from "@/features/groups/lib/inviteCode";
import { Button } from "@/shared/components/ui/button";

const categoryNames: Record<string, string> = {
  TRIP: "Travel", HOME: "Home", ROOMMATES: "Home", OFFICE: "Work", FRIENDS: "Friends", OTHER: "Other",
};

function requestMessage(error: unknown, action: "verify" | "join") {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  if (status === 404) return "This invite code doesn't match a group. Check the code with the person who invited you.";
  if (status === 401) return "Your session expired. Sign in again to review this invitation.";
  if (status === 409) return "You're already a member of this group.";
  if (status === 403) return "This group is full. Ask a member for help.";
  if (status === 429) return "Too many attempts. Wait a minute and try again.";
  if (isAxiosError(error) && !error.response) return "Can't reach Fettl. Check your connection and try again.";
  return action === "verify" ? "Couldn't verify this invitation. Try again." : "Couldn't join the group. Try again.";
}

export default function JoinGroupPage() {
  const { inviteCode = "" } = useParams();
  const code = parseInviteCode(inviteCode);
  const { data: user, isPending, error, refetch } = useUserProfile();
  const preview = useInvitePreview(code ?? "", Boolean(code && user?.isOnboarded));
  const join = useJoinGroup();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const signedOut = isAxiosError(error) && error.response?.status === 401;
  const previewUnauthorized = isAxiosError(preview.error) && preview.error.response?.status === 401;
  const joinUnauthorized = isAxiosError(join.error) && join.error.response?.status === 401;
  const signInAgain = () => {
    if (code) sessionStorage.setItem("pendingInvite", code);
    queryClient.clear();
    navigate("/login", { replace: true });
  };

  useEffect(() => {
    if (!code) return;
    if (signedOut || (user && !user.isOnboarded)) {
      sessionStorage.setItem("pendingInvite", code);
      navigate(signedOut ? "/login" : "/onboarding", { replace: true });
    } else if (user?.isOnboarded) {
      sessionStorage.removeItem("pendingInvite");
    }
  }, [code, signedOut, user, navigate]);

  return (
    <main className="grid min-h-svh place-items-center bg-background p-5">
      <section className="w-full max-w-md space-y-5 rounded-xl border border-border bg-card p-6 shadow-sm sm:p-8" aria-labelledby="invite-title">
        <div>
          <p className="mb-2 text-xs font-medium text-muted-foreground">GROUP INVITATION</p>
          <h1 id="invite-title" className="text-2xl font-semibold tracking-tight">Review invitation</h1>
        </div>
        {!code ? (
          <p role="alert" className="text-sm text-destructive">This invite link isn't valid. Ask for a new link or code.</p>
        ) : isPending || signedOut || (user && !user.isOnboarded) ? (
          <p role="status" className="text-sm text-muted-foreground">Checking your account…</p>
        ) : error ? (
          <div className="space-y-3">
            <p role="alert" className="text-sm text-destructive">Can't load your account. Check your connection.</p>
            <Button variant="outline" onClick={() => void refetch()}>Try again</Button>
          </div>
        ) : preview.isPending ? (
          <p role="status" className="text-sm text-muted-foreground">Checking the invitation…</p>
        ) : preview.isError ? (
          <div className="space-y-3">
            <p role="alert" className="text-sm text-destructive">{requestMessage(preview.error, "verify")}</p>
            <Button variant="outline" onClick={previewUnauthorized ? signInAgain : () => void preview.refetch()}>
              {previewUnauthorized ? "Sign in again" : "Try again"}
            </Button>
          </div>
        ) : preview.data ? (
          <>
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-start gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                  <UsersRound className="size-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="break-words text-lg font-semibold">{preview.data.group.name}</h2>
                  <p className="text-sm text-muted-foreground">
                    {categoryNames[preview.data.group.category] ?? "Group"} · {preview.data.group.memberCount} {preview.data.group.memberCount === 1 ? "member" : "members"}
                  </p>
                </div>
              </div>
              {preview.data.group.description && (
                <p className="mt-4 break-words border-t border-border pt-4 text-sm text-muted-foreground">{preview.data.group.description}</p>
              )}
            </div>
            {preview.data.group.alreadyMember ? (
              <>
                <p className="text-sm text-muted-foreground">You're already a member of this group.</p>
                <Button className="w-full" onClick={() => navigate(`/groups/${preview.data.group.id}`, { replace: true })}>Open group</Button>
              </>
            ) : preview.data.group.isFull ? (
              <p role="status" className="text-sm text-muted-foreground">This group is full. Ask a member for help.</p>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">Joining lets group members share expenses and see your profile name.</p>
                {join.isError && <p role="alert" className="text-sm text-destructive">{requestMessage(join.error, "join")}</p>}
                {joinUnauthorized && <Button variant="outline" onClick={signInAgain}>Sign in again</Button>}
                <Button className="w-full" disabled={join.isPending || joinUnauthorized} onClick={() => join.mutate(code, {
                  onSuccess: (data) => navigate(`/groups/${data.group.id}`, { replace: true }),
                })}>
                  {join.isPending ? "Joining…" : `Join ${preview.data.group.name}`}
                </Button>
              </>
            )}
          </>
        ) : null}
        <Button variant="link" className="px-0" onClick={() => navigate("/dashboard")}>Back to overview</Button>
      </section>
    </main>
  );
}
