import { useState, useRef } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Car,
  Check,
  ChevronDown,
  House,
  Menu,
  Play,
  Utensils,
  X,
} from "lucide-react";
import tripArt from "@/assets/goa-weekend.webp";
import { goaTrip } from "@/features/demo/goa";
import { formatCurrency } from "@/shared/lib/format";
import { FeatureTour } from "@/features/landing/FeatureTour";
import "./landing.css";

const sections = [
  ["How it works", "#how-it-works"],
  ["Roadmap", "#roadmap"],
  ["FAQ", "#faq"],
] as const;

const questions = [
  [
    "Can I try Fettl before signing up?",
    "Yes. Open the demo to explore a Goa trip, a shared flat and a badminton club. You can add expenses and try out the balances. Refreshing the demo resets your changes.",
  ],
  [
    "How do I invite friends?",
    "Create a group and share its invite link or code. Friends can join with Google or a code sent to their email.",
  ],
  [
    "What if we didn’t all spend the same amount?",
    "Choose who took part in each expense. You can split it evenly, enter exact amounts, set percentages or assign shares.",
  ],
  [
    "Does Fettl transfer money?",
    "Payments happen outside Fettl. If your friend has added a UPI ID, use the payment link or QR code to pay in your UPI app. Mark the payment as sent and your friend can confirm it in Balances.",
  ],
  [
    "Which currencies can I use?",
    "Fettl currently records expenses in Indian rupees (INR). Support for more currencies is on the roadmap.",
  ],
] as const;

function Brand() {
  return (
    <a href="#top" className="ft-brand" aria-label="Fettl home">
      <img src="/logo.png" width="36" height="36" alt="" />
      Fettl
    </a>
  );
}

function GetStarted() {
  return (
    <Link to="/signup" className="ft-button ft-primary">
      Get started <ArrowRight aria-hidden="true" />
    </Link>
  );
}

function DemoLink() {
  // Demo mode is chosen at document startup, before the router mounts.
  return (
    <a className="ft-button ft-secondary" href="/demo">
      <Play aria-hidden="true" /> Try the demo
    </a>
  );
}

function Navigation() {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  return (
    <header
      className="ft-header"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          setOpen(false);
          toggle.current?.focus();
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <div className="ft-nav wrap">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Brand />
        <button
          ref={toggle}
          type="button"
          className="ft-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-controls="site-links"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
        <nav id="site-links" aria-label="Main" data-open={open}>
          {sections.map(([label, href]) => (
            <a key={href} href={href} onClick={() => setOpen(false)}>
              {label}
            </a>
          ))}
          <a href="/demo">
            Live demo <ArrowRight size={15} aria-hidden="true" />
          </a>
        </nav>
        <div className="ft-actions">
          <Link className="ft-login" to="/login">
            Sign in
          </Link>
          <GetStarted />
        </div>
      </div>
    </header>
  );
}

const expenseIcons = {
  FOOD: Utensils,
  TRANSPORT: Car,
  ACCOMMODATION: House,
};
const groupSize = goaTrip.friends.length + 1;

function ExpensePreview() {
  const [selected, setSelected] = useState(() => goaTrip.bills.map(() => true));
  const total = goaTrip.bills.reduce(
    (sum, bill, i) => sum + (selected[i] ? bill.amount : 0),
    0,
  );

  return (
    <div className="ft-paper" data-visual="">
      <div
        className="ft-receipt"
        role="group"
        aria-label="Interactive expense preview"
      >
        <div className="ft-trip">
          <div>
            <strong className="ft-trip-title">{goaTrip.name}</strong>
            <div className="ft-members">
              <span className="ft-faces" aria-hidden="true">
                {["You", ...goaTrip.friends].map((name) => (
                  <span key={name}>{name[0]}</span>
                ))}
              </span>
              {groupSize} members
            </div>
          </div>
          <img
            src={tripArt}
            alt=""
            width="720"
            height="480"
            fetchPriority="high"
          />
        </div>
        <fieldset>
          <legend>Select demo expenses to split</legend>
          {goaTrip.bills.map(({ title, payer, amount, category }, i) => {
            const Icon = expenseIcons[category];
            return (
              <label className="ft-expense" key={title}>
                <span className="ft-icon" data-category={category}>
                  <Icon aria-hidden="true" />
                </span>
                <span className="ft-expense-name">
                  <strong>{title}</strong>
                  <span>
                    {payer === "me" ? "You paid" : `Paid by ${payer}`}
                  </span>
                </span>
                <strong className="ft-amount">{formatCurrency(amount)}</strong>
                <span className="ft-check">
                  <input
                    type="checkbox"
                    checked={selected[i]}
                    onChange={() =>
                      setSelected((current) =>
                        current.map((included, index) =>
                          index === i ? !included : included,
                        ),
                      )
                    }
                  />
                  <Check size={14} aria-hidden="true" />
                </span>
              </label>
            );
          })}
        </fieldset>
        <div className="ft-summary" aria-live="polite" aria-atomic="true">
          <div>
            Total expenses <strong>{formatCurrency(total)}</strong>
          </div>
          <div className="ft-share">
            Your share{" "}
            <strong key={total}>{formatCurrency(total / groupSize)}</strong>
          </div>
        </div>
      </div>
      <div className="ft-hint" aria-hidden="true">
        <svg
          viewBox="0 0 70 50"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 46C36 45 57 27 54 5M42 16 54 4q4 8 12 12" />
        </svg>
        Try it out!
      </div>
    </div>
  );
}

function Hero() {
  return (
    <section
      className="ft-hero hero hero--split"
      data-enter=""
      aria-labelledby="ft-title"
    >
      <div className="wrap">
        <div className="ft-intro">
          <h1 id="ft-title">
            Split expenses.
            <br />
            Stay{" "}
            <span>
              friends.
              <svg
                aria-hidden="true"
                viewBox="0 0 330 26"
                preserveAspectRatio="none"
              >
                <path d="M3 17 Q115 -5 247 5 Q330 10 328 18 Q323 21 294 18 Q158 7 9 25 Q-1 26 3 17Z" />
                <path d="M24 22 Q175 0 306 19 Q314 21 302 21 Q169 10 24 25Z" />
              </svg>
            </span>
          </h1>
          <p className="hero__lead">
            From weekend trips to monthly rent, Fettl tracks who paid, who owes
            what, and when everyone’s settled up.
          </p>
          <div className="ft-actions">
            <GetStarted />
            <DemoLink />
          </div>
        </div>
        <ExpensePreview />
      </div>
    </section>
  );
}

function Questions() {
  return (
    <section id="faq" className="ft-faq" aria-labelledby="faq-heading">
      <div className="wrap">
        <h2 id="faq-heading">Frequently asked questions</h2>
        <div>
          {questions.map(([question, answer]) => (
            <details key={question} name="faq">
              <summary>
                {question} <ChevronDown aria-hidden="true" />
              </summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function LandingPage() {
  return (
    <div className="ft" id="top">
      <Navigation />
      <main id="main" tabIndex={-1}>
        <Hero />
        <FeatureTour />
        <section
          id="roadmap"
          className="ft-roadmap"
          aria-labelledby="roadmap-heading"
        >
          <div className="wrap">
            <div>
              <h2 id="roadmap-heading">On the roadmap</h2>
              <p>These features are planned for future releases.</p>
            </div>
            <ul>
              <li>AI receipt scanning</li>
              <li>Guest splitting</li>
              <li>Multiple currencies</li>
              <li>Itemized bill splitting</li>
              <li>PDF and CSV exports</li>
            </ul>
          </div>
        </section>
        <Questions />
      </main>
      <footer className="ft-footer">
        <div className="wrap">
          <div className="ft-close">
            <h2>Start your first group.</h2>
            <div className="ft-actions">
              <GetStarted />
              <DemoLink />
            </div>
          </div>
          <div className="ft-legal">
            <Brand />
            <span>© {new Date().getFullYear()} Fettl</span>
            <Link to="/privacy">Privacy</Link>
            <Link to="/terms">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
