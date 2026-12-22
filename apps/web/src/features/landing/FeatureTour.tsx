import {
  ArrowLeftRight,
  ArrowRight,
  ChartNoAxesColumnIncreasing,
  Check,
  MessagesSquare,
  ReceiptText,
} from "lucide-react";
import { Tabs } from "radix-ui";
import { goaTrip } from "@/features/demo/goa";
import { formatCurrency } from "@/shared/lib/format";

const people = ["You", ...goaTrip.friends];
const [dinner, , villa] = goaTrip.bills;
const tripTotal = goaTrip.bills.reduce(
  (sum, expense) => sum + expense.amount,
  0,
);

function Split() {
  return (
    <>
      <div className="ft-panel-head">
        <strong>{dinner.title}</strong>
        <strong>{formatCurrency(dinner.amount)}</strong>
      </div>
      <p>Paid by {dinner.payer} · Split equally</p>
      {people.map((person) => (
        <div className="ft-person" key={person}>
          <span aria-hidden="true">{person[0]}</span>
          {person}
          <strong>{formatCurrency(dinner.amount / people.length)}</strong>
        </div>
      ))}
    </>
  );
}

function Chat() {
  return (
    <>
      <div className="ft-panel-head">
        <strong>{goaTrip.name}</strong>
        <MessagesSquare aria-hidden="true" />
      </div>
      <p>{people.length} members</p>
      <div className="ft-chat">
        <strong>You paid {formatCurrency(villa.amount)}</strong>
        <p>
          {villa.title} · {formatCurrency(villa.amount / people.length)} each
        </p>
      </div>
      <div className="ft-chat">
        <strong>Leela</strong>
        <p>I sent my share of the villa. Can you confirm it in Balances?</p>
      </div>
    </>
  );
}

function Payment() {
  return (
    <>
      <div className="ft-panel-head">
        <strong>Payment from Leela</strong>
        <ArrowLeftRight aria-hidden="true" />
      </div>
      <p>
        {villa.title} · {goaTrip.name}
      </p>
      <strong className="ft-payment">
        {formatCurrency(villa.amount / people.length)}
      </strong>
      <p>“My share of the villa”</p>
      <div className="ft-status">Awaiting your confirmation</div>
    </>
  );
}

function Spending() {
  return (
    <>
      <div className="ft-panel-head">
        <strong>Group spending</strong>
        <strong>{formatCurrency(tripTotal)}</strong>
      </div>
      <p>
        {goaTrip.name} · {goaTrip.bills.length} expenses
      </p>
      {goaTrip.bills.map(({ title, amount, category }) => (
        <div className="ft-chart-row" data-category={category} key={title}>
          <div>
            {title} <strong>{formatCurrency(amount)}</strong>
          </div>
          <meter min={0} max={tripTotal} value={amount} aria-label={title} />
        </div>
      ))}
    </>
  );
}

const topics = [
  {
    id: "split",
    label: "Split bills",
    icon: ReceiptText,
    title: "Split the bill your way.",
    text: "Invite friends to a group and add a bill. Choose who’s included, then split equally, by exact amount, by percentage or by shares.",
    preview: Split,
  },
  {
    id: "chat",
    label: "Group chat",
    icon: MessagesSquare,
    title: "Keep the receipt with the conversation.",
    text: "Attach a receipt to an expense and discuss it in the group chat. Everyone can check what they paid and find the original bill.",
    preview: Chat,
  },
  {
    id: "settle",
    label: "Settle up",
    icon: ArrowLeftRight,
    title: "See who still needs to pay.",
    text: "Pay through your UPI app with a link or QR code, then report the payment in Fettl. Balances update when the recipient confirms.",
    preview: Payment,
  },
  {
    id: "analytics",
    label: "Analytics",
    icon: ChartNoAxesColumnIncreasing,
    title: "See where the money went.",
    text: "Review spending by group, month and category. See how much of the trip went towards the villa, meals and getting around.",
    preview: Spending,
  },
];

export function FeatureTour() {
  return (
    <section
      id="how-it-works"
      className="ft-tour"
      aria-labelledby="tour-heading"
    >
      <div className="wrap">
        <h2 id="tour-heading">How Fettl works</h2>
        <Tabs.Root defaultValue={topics[0].id}>
          <Tabs.List aria-label="Fettl features" className="ft-tabs">
            {topics.map(({ id, icon: Icon, label }) => (
              <Tabs.Trigger key={id} value={id}>
                <Icon aria-hidden="true" /> {label}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          {topics.map(({ id, title, text, preview: Preview }) => (
            <Tabs.Content className="ft-feature" key={id} value={id}>
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
                <a href="/demo/groups/goa">
                  Open the Goa demo{" "}
                  <ArrowRight size={18} aria-hidden="true" />
                </a>
              </div>
              <div className="ft-panel" data-visual="">
                <Preview />
              </div>
            </Tabs.Content>
          ))}
        </Tabs.Root>
        <p className="ft-tour-note">
          <Check size={16} aria-hidden="true" /> The demo resets when you
          refresh.
        </p>
      </div>
    </section>
  );
}
