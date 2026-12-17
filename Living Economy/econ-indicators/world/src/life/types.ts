export type Archetype = "trades" | "office" | "health";

export interface Setup {
  seed: number;
  startYear: number;
  arch: Archetype;
  /** 0 means: play to the last published month */
  horizonYears: number;
}

export interface Policy {
  /** share of take-home pay set aside each month, 0..0.3 */
  saveRate: number;
  /** share of savings put in bonds rather than left in cash, 0..1 */
  bondShare: number;
  /** share of savings put in stocks, 0..1. Stocks plus bonds never exceed 1; the rest stays in cash. */
  stockShare: number;
  /** 0 frugal, 1 standard, 2 comfortable */
  lifestyle: 0 | 1 | 2;
}

export type EventKind = "layoff" | "review" | "car" | "medical" | "family" | "windfall";

export interface Pending {
  kind: EventKind;
  m: number;
  /** dollars, nominal; zero for layoff and review */
  amount: number;
  /** review only: the standard raise as a fraction */
  raise: number;
}

export interface Snap {
  m: number;
  /** net worth, nominal dollars */
  net: number;
  /** net worth in start-year dollars */
  real: number;
  wb: number;
  cash: number;
  stocks: number;
  bonds: number;
  /** home value less its mortgage; 0 when renting */
  equity: number;
  employed: boolean;
  interest: number;
  /** months of expenses covered by cash */
  cover: number;
}

export interface LoggedEvent {
  m: number;
  kind: EventKind;
  choice: number;
  cost: number;
}

/** A home you own. All dollars nominal. */
export interface Home {
  boughtM: number;
  price: number;
  /** market value now */
  value: number;
  loan: number;
  /** annual mortgage rate, fixed for life of the loan */
  rate: number;
  /** monthly principal and interest */
  pmt: number;
}

export interface HomeMove {
  m: number;
  kind: "buy" | "sell";
  price: number;
  /** cash that left (buy: down payment and closing) or arrived (sell: after costs and the mortgage) */
  cash: number;
}

export type SearchMode = "quick" | "hold" | "retrain";

export interface Life {
  setup: Setup;
  startM: number;
  endM: number;
  /** the next month to live */
  m: number;
  cash: number;
  bonds: number;
  stocks: number;
  home: Home | null;
  homeMoves: HomeMove[];
  card: number;
  loan: number;
  loanPmt: number;
  startSalary: number;
  job: { salary: number } | null;
  lastSalary: number;
  lastCpi: number;
  layoffM: number;
  benefitsLeft: number;
  retrainLeft: number;
  searchMode: SearchMode;
  wb: number;
  broke: number;
  over: null | "horizon" | "data" | "bankrupt";
  policy: Policy;
  pending: Pending | null;
  rolledM: number;
  history: Snap[];
  events: LoggedEvent[];
  layoffs: number;
}

/** `post` marks an action taken after that month's event was decided, so a replay applies it in the same order. */
export type Decision =
  | { m: number; t: "policy"; p: Policy; post?: true }
  | { m: number; t: "choice"; c: number }
  | { m: number; t: "home"; a: "buy" | "sell"; post?: true };

export interface RunLog {
  v: 1;
  setup: Setup;
  decisions: Decision[];
}
