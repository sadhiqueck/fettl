import { isDemo } from "@/features/demo/mode";
import { lazy, Suspense, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { isToday, isYesterday } from "date-fns";
import {
  ArrowDownLeft,
  ArrowUpRight,
  BriefcaseBusiness,
  Check,
  ChevronRight,
  House,
  Link2,
  MessageCircle,
  Plane,
  Plus,
  ReceiptText,
  Search,
  UsersRound,
  Wallet,
  X,
} from "lucide-react";
import { CreateGroupModal } from "@/features/groups/components/CreateGroupModal";
import { useGroups, type GroupData } from "@/features/groups/hooks/useGroups";
import { parseInviteCode } from "@/features/groups/lib/inviteCode";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { formatCurrency, formatMessageTime } from "@/shared/lib/format";

const AddExpenseModal = lazy(() =>
  import("@/features/groups/components/AddExpenseModal").then(
    ({ AddExpenseModal }) => ({ default: AddExpenseModal }),
  ),
);

const categoryIcons: Record<string, typeof Plane> = {
  Travel: Plane,
  Home: House,
  Friends: UsersRound,
  Work: BriefcaseBusiness,
};

function GroupIcon({ category }: { category: string }) {
  const Icon = categoryIcons[category] ?? MessageCircle;
  return (
    <span className="chat-avatar" data-category={category}>
      <Icon size={23} aria-hidden="true" />
    </span>
  );
}

const shortDate = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
});
function activityTime(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  if (isToday(date)) return formatMessageTime(value);
  return isYesterday(date) ? "Yesterday" : shortDate.format(date);
}

function GroupSearch({
  search,
  change,
}: {
  search: string;
  change: (value: string) => void;
}) {
  return (
    <div className="chat-search">
      <Search size={18} aria-hidden="true" />
      <input
        type="search"
        aria-label="Search groups"
        placeholder="Search groups or people"
        value={search}
        onChange={(event) => change(event.target.value)}
      />
      {search && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => change("")}
        >
          <X size={17} />
        </button>
      )}
    </div>
  );
}

function matches(group: GroupData, query: string) {
  const term = query.trim().toLowerCase();
  return (
    group.name.toLowerCase().includes(term) ||
    group.members.some((m) => m.name.toLowerCase().includes(term))
  );
}

function BalanceSummary({
  groups,
  add,
}: {
  groups: GroupData[];
  add: () => void;
}) {
  const balances = groups.map((group) => Math.round(group.userBalance * 100));
  const owed = balances.reduce((sum, value) => sum + Math.max(0, value), 0);
  const owe = balances.reduce((sum, value) => sum + Math.max(0, -value), 0);
  const net = owed - owe;
  return (
    <aside className="inbox-summary" aria-label="Balance summary">
      <div className="min-w-0">
        <h2>
          <Wallet size={17} aria-hidden="true" /> Net balance
        </h2>
        <strong>
          {net < 0 ? "−" : net > 0 ? "+" : ""}
          {formatCurrency(net / 100)}
        </strong>
      </div>
      <button type="button" onClick={add} className="quick-expense">
        <Plus size={18} aria-hidden="true" /> Add expense
      </button>
      <dl>
        <div>
          <dt>
            <ArrowDownLeft size={16} aria-hidden="true" /> Owed to you
          </dt>
          <dd>{formatCurrency(owed / 100)}</dd>
        </div>
        <div>
          <dt>
            <ArrowUpRight size={16} aria-hidden="true" /> You owe
          </dt>
          <dd>{formatCurrency(owe / 100)}</dd>
        </div>
      </dl>
    </aside>
  );
}

function Conversation({ group, add }: { group: GroupData; add: () => void }) {
  const balance = Math.round(group.userBalance * 100);
  return (
    <li className="inbox-row">
      <Link to={`/groups/${group.id}`} className="inbox-link">
        <GroupIcon category={group.category} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <strong className="truncate">{group.name}</strong>
            <time className="shrink-0" dateTime={group.lastActivity}>
              {activityTime(group.lastActivity)}
            </time>
          </div>
          <p className="truncate">
            {group.preview ||
              `${group.category} · ${group.memberCount} ${group.memberCount === 1 ? "member" : "members"}`}
          </p>
          <span
            className="inbox-status"
            data-balance={
              balance > 0 ? "credit" : balance < 0 ? "debit" : "settled"
            }
          >
            {balance > 0 ? (
              <ArrowDownLeft />
            ) : balance < 0 ? (
              <ArrowUpRight />
            ) : (
              <Check />
            )}
            {balance === 0
              ? "Settled up"
              : `${balance > 0 ? "Owed to you" : "You owe"} ${formatCurrency(balance / 100)}`}
          </span>
        </div>
      </Link>
      <Button
        type="button"
        variant="ghost"
        size="icon-lg"
        onClick={add}
        aria-label={`Add expense in ${group.name}`}
        title={`Add expense in ${group.name}`}
      >
        <ReceiptText className="size-[19px]" aria-hidden="true" />
      </Button>
    </li>
  );
}

export default function DashboardPage() {
  const { data: groups = [], isPending, isError, refetch } = useGroups();
  const [dialog, setDialog] = useState<"create" | "join" | "choose" | null>(
    null,
  );
  const [expenseGroup, setExpenseGroup] = useState<GroupData | null>(null);
  const [search, setSearch] = useState("");
  const [pickerSearch, setPickerSearch] = useState("");
  const [invite, setInvite] = useState("");
  const [inviteError, setInviteError] = useState("");
  const navigate = useNavigate();
  const visible = groups.filter((group) => matches(group, search));
  const choices = groups.filter((group) => matches(group, pickerSearch));
  const chooseGroup = () => {
    if (groups.length === 1) return setExpenseGroup(groups[0]);
    setPickerSearch("");
    setDialog("choose");
  };
  const openJoin = () => {
    setInvite("");
    setInviteError("");
    setDialog("join");
  };

  return (
    <div className="inbox-scroll">
      <div className="inbox">
        <header className="inbox-heading">
          <h1>Group chats</h1>
          {!isDemo && (
            <div className="flex gap-1 sm:gap-2">
              <Button
                className="min-h-11"
                variant="ghost"
                onClick={openJoin}
                aria-label="Join group"
              >
                <Link2 />{" "}
                <span>
                  Join<span className="hidden sm:inline"> group</span>
                </span>
              </Button>
              <Button
                className="min-h-11"
                variant="outline"
                onClick={() => setDialog("create")}
                aria-label="Create group"
              >
                <UsersRound />{" "}
                <span>
                  New<span className="hidden sm:inline"> group</span>
                </span>
              </Button>
            </div>
          )}
        </header>
        {isPending ? (
          <div
            role="status"
            aria-label="Loading group chats"
            className="space-y-4"
          >
            <Skeleton className="h-11" />
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-20" />
            ))}
          </div>
        ) : isError ? (
          <div role="alert" className="inbox-empty">
            <h2>We couldn’t load your groups</h2>
            <Button variant="outline" onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        ) : !groups.length ? (
          <div className="inbox-empty">
            <GroupIcon category="Friends" />
            <h2>Start your first group</h2>
            <p>Chat and split bills with friends, flatmates or teammates.</p>
            <Button className="h-11" onClick={() => setDialog("create")}>
              <Plus /> Create group
            </Button>
          </div>
        ) : (
          <>
            <BalanceSummary groups={groups} add={chooseGroup} />
            <section className="min-w-0" aria-label="Conversations">
              <GroupSearch search={search} change={setSearch} />
              {visible.length ? (
                <ul>
                  {visible.map((group) => (
                    <Conversation
                      key={group.id}
                      group={group}
                      add={() => setExpenseGroup(group)}
                    />
                  ))}
                </ul>
              ) : (
                <div className="inbox-empty" role="status">
                  <h2>No matching groups</h2>
                  <Button variant="outline" onClick={() => setSearch("")}>
                    Show all groups
                  </Button>
                </div>
              )}
            </section>
          </>
        )}
        <Dialog
          open={dialog === "choose"}
          onOpenChange={(open) => !open && setDialog(null)}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add expense</DialogTitle>
              <DialogDescription>Which group is this for?</DialogDescription>
            </DialogHeader>
            <GroupSearch search={pickerSearch} change={setPickerSearch} />
            <div className="grid max-h-[45dvh] overflow-y-auto">
              {choices.map((group) => (
                <button
                  type="button"
                  key={group.id}
                  className="flex min-h-16 items-center gap-3 rounded-xl px-2 text-left font-medium hover:bg-muted focus-visible:-outline-offset-2"
                  onClick={() => {
                    setDialog(null);
                    setExpenseGroup(group);
                  }}
                >
                  <GroupIcon category={group.category} />
                  <span className="min-w-0 flex-1 wrap-anywhere">
                    {group.name}
                  </span>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              ))}
              {!choices.length && <p role="status">No matching groups</p>}
            </div>
          </DialogContent>
        </Dialog>
        {expenseGroup && (
          <Suspense fallback={<p role="status">Opening expense editor…</p>}>
            <AddExpenseModal
              isOpen
              groupId={expenseGroup.id}
              groupName={expenseGroup.name}
              members={expenseGroup.members}
              onClose={() => setExpenseGroup(null)}
            />
          </Suspense>
        )}
        {dialog === "create" && (
          <CreateGroupModal
            open
            onOpenChange={(open) => !open && setDialog(null)}
          />
        )}
        <Dialog
          open={dialog === "join"}
          onOpenChange={(open) => !open && setDialog(null)}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Join a group</DialogTitle>
              <DialogDescription>
                Paste the invite link or enter the code a member shared with
                you.
              </DialogDescription>
            </DialogHeader>
            <form
              className="grid gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                const code = parseInviteCode(invite);
                if (!code) {
                  setInviteError(
                    "Enter a valid six-character code or invite link.",
                  );
                  return;
                }
                setDialog(null);
                navigate(`/groups/join/${code}`);
              }}
            >
              <Label htmlFor="invite-code">Invite link or code</Label>
              <Input
                id="invite-code"
                required
                value={invite}
                onChange={(event) => {
                  setInvite(event.target.value);
                  setInviteError("");
                }}
                autoComplete="off"
                aria-invalid={Boolean(inviteError)}
                aria-describedby={inviteError ? "invite-code-error" : undefined}
              />
              {inviteError && (
                <p
                  id="invite-code-error"
                  role="alert"
                  className="text-sm text-destructive"
                >
                  {inviteError}
                </p>
              )}
              <Button type="submit" disabled={!invite.trim()}>
                Review invitation
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
