// Every number the game uses, with where it comes from.
// "data" means the effect is driven by a real series in economy.json.
// "assumption" means it is a game rule that we chose. Assumptions are not claims about reality.
// All math in the engine avoids pow/exp/log so every browser produces identical results.

import type { Archetype, Policy } from "./types";

export const TAX = 0.2; // flat effective rate, income and payroll together
export const BENEFIT_SHARE = 0.4; // of take-home pay
export const BENEFIT_MONTHS = 6;
export const CARD_LIMIT_REAL = 6000; // in January 2024 dollars
export const CARD_SPREAD = 13; // points above the federal funds rate
export const CARD_APR_MIN = 0.15;
export const CARD_APR_MAX = 0.29;
export const LOAN_RATE = 0.055;
export const LOAN_MONTHS = 120;
export const CASH_YIELD_SHARE = 0.8; // of the federal funds rate
export const CASH_YIELD_MIN = 0.001;
export const BOND_YIELD_MIN = 0.005;

// Markets (real data where it exists; the rest are labelled game rules)
/** Intermediate Treasury fund: price moves about this many percent per point change in the 10-year yield. An approximation. */
export const BOND_DURATION = 7;
/** A modest home's price in January 2000. Later prices follow the FHFA House Price Index. A game choice. */
export const HOME_BASE_PRICE = 100000;
export const HOME_BASE_MONTH = "2000-01";
/** Rent in January 2024 dollars, inside ESSENTIALS_REAL. It follows CPI, not home prices. A game choice. */
export const RENT_REAL = 950;
export const DOWN_PAYMENT = 0.1;
export const CLOSING_COST = 0.03; // of the price, paid when buying
export const SELLING_COST = 0.06; // of the value, paid when selling
/** Property tax, insurance and upkeep, per year as a share of the home's value. A game choice. */
export const HOME_CARRY = 0.02;
export const PMI_RATE = 0.005; // per year on the loan while it is more than 80% of the value
export const MAX_PAYMENT_SHARE = 0.4; // lenders: housing payment up to this share of gross pay

export const LAYOFF_BASE = 0.008; // per month at 5% unemployment
export const LAYOFF_MIN = 0.002;
export const LAYOFF_MAX = 0.06;

export const EVENT_PROB = { car: 0.012, medical: 0.01, family: 0.008, windfall: 0.008 } as const;
export const EVENT_BASE = { car: 1800, medical: 2400, family: 1500, windfall: 2500 } as const; // January 2024 dollars

/** Essentials (rent, food, transport, bills) in January 2024 dollars per month, rising with CPI. */
export const ESSENTIALS_REAL = 1500;
/** Share of usual take-home pay that goes to everything else: spending grows with income. */
export const DISC_SHARE = 0.3;
/** While out of work, that discretionary spending is cut by this much. */
export const DISC_CUT_UNEMPLOYED = 0.4;
/** Lifestyle scales only the discretionary part of spending, not rent, food, bills or loan payments. */
export const LIFESTYLE_DISC = [0.5, 1, 1.25] as const;
export const LIFESTYLE_WB = [-12, 0, 10] as const;
export const LIFESTYLE_NAMES = ["Frugal", "Standard", "Comfortable"] as const;

/** The wealth score reaches its maximum at this many times your starting salary, in start-year dollars. */
export const WEALTH_TARGET = 3;

export const RETRAIN_COST = 4000; // January 2024 dollars
export const RETRAIN_MONTHS = 3;

export const DEFAULT_POLICY: Policy = { saveRate: 0.1, bondShare: 0.5, stockShare: 0, lifestyle: 1 };

export interface ArchetypeInfo {
  id: Archetype;
  label: string;
  blurb: string;
  /** salary, starting cash and loans in January 2024 dollars */
  salary: number;
  cash: number;
  loans: number;
  /** multiplies the layoff chance (assumption) */
  layoffMult: number;
}

export const ARCHETYPES: Record<Archetype, ArchetypeInfo> = {
  trades: { id: "trades", label: "Trades apprentice", blurb: "Lower pay, no student loans, work that tracks the building cycle.", salary: 42000, cash: 3000, loans: 0, layoffMult: 1.3 },
  office: { id: "office", label: "Office associate", blurb: "Middle pay, student loans, a typical exposure to layoffs.", salary: 52000, cash: 1500, loans: 22000, layoffMult: 1.0 },
  health: { id: "health", label: "Health-care tech", blurb: "Higher pay, bigger loans, steadier work.", salary: 60000, cash: 1000, loans: 30000, layoffMult: 0.6 },
};

export const START_YEARS = Array.from({ length: 18 }, (_, i) => 1991 + i); // 1991 to 2008 (FHFA's monthly home price index begins in January 1991)
export const HORIZONS = [10, 15, 20, 0] as const;

export interface RuleNote {
  kind: "data" | "assumption";
  title: string;
  text: string;
}

export const RULE_NOTES: RuleNote[] = [
  { kind: "data", title: "Prices", text: "Rent, food and bills rise with CPI from the month you start." },
  { kind: "data", title: "Interest rates", text: "Cash earns 80% of the federal funds rate. Card debt costs the funds rate plus 13 points." },
  { kind: "data", title: "Stocks", text: "Stocks track the S&P 500 with its dividends reinvested, using Robert Shiller's monthly data. Prices are monthly averages, so the swings are a little smoother than the real market. No taxes or fund fees." },
  { kind: "data", title: "Bonds", text: "Bonds are a 10-year Treasury fund. They earn the real 10-year yield, and their price falls when that yield rises (about 7% for each point), so 1994 and 2022 hurt." },
  { kind: "data", title: "Home prices and mortgages", text: "A home's price follows the FHFA national House Price Index (U.S. government data). Your mortgage is a 30-year fixed loan at Freddie Mac's average rate for the month you buy." },
  { kind: "data", title: "Layoffs", text: "Your monthly chance rises with the unemployment rate and with jobless claims, scaled by how exposed your line of work is." },
  { kind: "data", title: "Job search", text: "The higher the unemployment rate, the longer finding work takes." },
  { kind: "data", title: "Raises", text: "Each January you get a cost-of-living raise from CPI inflation, plus a random merit raise that disappears during recessions and shrinks when unemployment is high." },
  { kind: "assumption", title: "Pay, debts and bills", text: "Starting pay, loans, essentials, car and medical bills are game choices, scaled to the year with CPI. About 30% of your usual take-home goes to everything else, so spending creeps up as pay does, and drops 40% if you lose your job. Lifestyle changes only that part: frugal spends half as much, comfortable a quarter more." },
  { kind: "assumption", title: "The home", text: "The home you can buy costs $100,000 in January 2000 and moves with the real index. Rent is $950 a month in 2024 dollars and follows CPI. You put 10% down and pay 3% closing costs, 2% of the value a year for tax, insurance and upkeep, and mortgage insurance while you owe more than 80%. Selling costs 6%. Lenders cap the payment at 40% of your pay. Owning gives no happiness bonus and no tax break here." },
  { kind: "assumption", title: "Taxes and benefits", text: "A flat 20% tax. Unemployment benefits pay 40% of take-home for up to 6 months." },
  { kind: "assumption", title: "Wellbeing", text: "It drifts toward a target set by your lifestyle, your cash cushion, your debts and whether you have work." },
  { kind: "assumption", title: "Scoring", text: "Wealth is worth 50 points and tops out at three times your starting salary in start-year dollars. Wellbeing is worth 30 and resilience, months with three months of cash, 20." },
];
