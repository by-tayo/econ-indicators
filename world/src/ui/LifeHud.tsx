import { useEffect, useState } from "react";
import { monthLabel, world } from "../data";
import { homeEquity, money, monthlyExpenses, monthlySurplus, netWorth, ownerCarry } from "../life/calc";
import { worldEcon as E } from "../life/econ";
import { describeEvent } from "../life/events";
import { homeQuote } from "../life/home";
import { getSession, SPEED_LABELS, useLife } from "../life/lifeStore";
import { LIFESTYLE_NAMES, TAX } from "../life/rules";
import { useStore } from "../store";

export function LifeHud() {
  const v = useLife((s) => s.version);
  const running = useLife((s) => s.running);
  const skipping = useLife((s) => s.skipping);
  const speedIdx = useLife((s) => s.speedIdx);
  const news = useLife((s) => s.news);
  const { setRunning, setSpeed, skipToEvent, setPolicy, finish, buyHome, sellHome } = useLife.getState();
  const [confirm, setConfirm] = useState<null | "buy" | "sell">(null);
  const flyTo = useStore((s) => s.flyTo);
  const session = getSession();
  void v;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el?.tagName === "SELECT" || el?.tagName === "INPUT" || el?.tagName === "BUTTON") return;
      if (e.code === "Space") {
        e.preventDefault();
        const s = useLife.getState();
        s.setRunning(!s.running);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!session) return null;
  const L = session.life;
  const m = Math.max(L.startM, L.m - 1);
  const last = L.history[L.history.length - 1];
  const age = 22 + Math.floor((L.m - L.startM) / 12);
  const net = netWorth(L);
  const real = last?.real ?? net;
  const done = L.m - L.startM;
  const total = L.endM - L.startM;
  const p = L.policy;
  const locked = !!L.pending;
  const bills = monthlyExpenses(L, E, m);
  const cover = bills > 0 ? Math.max(0, L.cash) / bills : 0;
  const surplus = monthlySurplus(L, E, m);
  const saved = L.job ? (L.job.salary / 12) * (1 - TAX) * p.saveRate : 0;
  const carry = ownerCarry(L);
  const quote = homeQuote(L, E);
  const mk = E.markets;
  const yoy = (f: (i: number) => number) => (m >= 12 ? (f(m) / f(m - 12) - 1) * 100 : null);
  const stockYoy = mk ? yoy(mk.sp) : null;
  const homeYoy = mk ? yoy(mk.home) : null;

  return (
    <aside className="lifehud panel" aria-label="Your life">
      <div className="lh-top">
        <div>
          <div className="kicker">Time Machine</div>
          <div className="lh-age">
            Age {age} · {monthLabel(world.months[m])}
          </div>
        </div>
        <span className={`pill ${L.job ? "ok" : "bad"}`}>{L.job ? "Working" : L.retrainLeft > 0 ? "Retraining" : "Out of work"}</span>
      </div>
      <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label="Run progress">
        <span style={{ width: `${Math.min(100, (done / Math.max(1, total)) * 100)}%` }} />
      </div>

      <div className="controls row">
        <button className="btn primary" onClick={() => setRunning(!running)} disabled={locked || !!L.over}>
          {running && !skipping ? "Pause" : "Play"}
        </button>
        <button className="btn" onClick={skipToEvent} disabled={locked || !!L.over}>
          Next event
        </button>
        <select aria-label="Speed" value={speedIdx} onChange={(e) => setSpeed(Number(e.target.value))}>
          {SPEED_LABELS.map((s, i) => (
            <option key={s} value={i}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <dl className="money">
        <div><dt>Cash</dt><dd className={L.cash < 0 ? "neg" : ""}>{money(L.cash)}</dd></div>
        {E.markets && <div><dt>Stocks</dt><dd>{money(L.stocks)}</dd></div>}
        <div><dt>Bonds</dt><dd>{money(L.bonds)}</dd></div>
        {L.home && <div><dt>Home equity</dt><dd>{money(homeEquity(L))}</dd></div>}
        <div><dt>Card debt</dt><dd className={L.card > 0 ? "neg" : ""}>{L.card > 0 ? `-${money(L.card)}` : "$0"}</dd></div>
        <div><dt>Student loan</dt><dd className={L.loan > 0 ? "neg" : ""}>{L.loan > 0 ? `-${money(L.loan)}` : "$0"}</dd></div>
        <div className="tot"><dt>Net worth</dt><dd>{money(net)}</dd></div>
        <div className="sub"><dt>In {world.months[L.startM].slice(0, 4)} dollars</dt><dd>{money(real)}</dd></div>
      </dl>
      <div className="meter" aria-label={`Wellbeing ${Math.round(L.wb)} of 100`}>
        <span className="ml">Wellbeing</span>
        <div className="bar"><span style={{ width: `${L.wb}%`, background: L.wb >= 65 ? "#3f9d6a" : L.wb >= 40 ? "#d9a334" : "#c0392b" }} /></div>
        <span className="mv">{Math.round(L.wb)}</span>
      </div>
      <p className="muted small">Cash covers {cover.toFixed(1)} months of bills.</p>

      <h3>Your plan</h3>
      <label className="dial">
        <span className="dl">Set aside from pay<b>{Math.round(p.saveRate * 100)}%</b></span>
        <input type="range" min={0} max={0.3} step={0.05} value={p.saveRate} disabled={locked} onChange={(e) => setPolicy({ ...p, saveRate: Number(e.target.value) })} aria-label="Share of pay set aside" />
      </label>
      <label className="dial">
        <span className="dl">Of that, into bonds<b>{Math.round(p.bondShare * 100)}%</b></span>
        <input type="range" min={0} max={1 - (E.markets ? p.stockShare : 0)} step={0.25} value={p.bondShare} disabled={locked} onChange={(e) => setPolicy({ ...p, bondShare: Number(e.target.value) })} aria-label="Share of savings in bonds" />
      </label>
      {E.markets && (
        <label className="dial">
          <span className="dl">Of that, into stocks<b>{Math.round(p.stockShare * 100)}%</b></span>
          <input type="range" min={0} max={1} step={0.25} value={p.stockShare} disabled={locked} onChange={(e) => setPolicy({ ...p, stockShare: Number(e.target.value), bondShare: Math.min(p.bondShare, 1 - Number(e.target.value)) })} aria-label="Share of savings in stocks" />
        </label>
      )}
      <div className="segrow" role="group" aria-label="Lifestyle">
        {LIFESTYLE_NAMES.map((n, i) => (
          <button key={n} className={`seg${p.lifestyle === i ? " on" : ""}`} disabled={locked} aria-pressed={p.lifestyle === i} onClick={() => setPolicy({ ...p, lifestyle: i as 0 | 1 | 2 })}>
            {n}
          </button>
        ))}
      </div>
      <p className="muted small">
        {L.job ? `After bills you have about ${money(Math.max(0, surplus))} a month before saving.` : "You have no paycheck, so nothing is left to save."}
        {L.job && saved > surplus + 1 ? ` Setting aside ${money(saved)} is more than that and will drain your cash.` : ""}
      </p>
      <p className="muted small">
        Savings pay off card debt first. Stocks and bonds move with the real markets and can lose money, and cash earns little, but only cash counts as your cushion. Money you invest starts earning next month.
      </p>

      {E.markets && (
        <>
          <h3>Housing</h3>
          {L.home ? (
            <div className="homebox">
              <p className="small">
                You own a home worth {money(L.home.value)}. You owe {money(L.home.loan)} at {(L.home.rate * 100).toFixed(2)}%, paying {money(L.home.pmt)} a month plus about {money(carry)} for tax, insurance and upkeep.
              </p>
              {confirm === "sell" && !locked ? (
                <div className="confirm">
                  <p className="small">Selling costs 6% of the value. After that and the mortgage you keep about {money(L.home.value * 0.94 - L.home.loan)}.</p>
                  <div className="row">
                    <button className="btn small primary" onClick={() => { sellHome(); setConfirm(null); }}>Confirm sale</button>
                    <button className="btn small" onClick={() => setConfirm(null)}>Cancel</button>
                  </div>
                </div>
              ) : (
                <button className="btn small" disabled={locked} onClick={() => setConfirm("sell")}>Sell the home</button>
              )}
            </div>
          ) : (
            quote && (
              <div className="homebox">
                <p className="small">
                  A modest home costs {money(quote.price)} now and mortgages are {quote.rate.toFixed(2)}%. Buying means {money(quote.down + quote.closing)} up front (10% down plus 3% closing) and about {money(quote.pmt + quote.carry)} a month, against rent of {money(quote.rent)}.
                </p>
                {confirm === "buy" && !locked && !quote.reason ? (
                  <div className="confirm">
                    <p className="small">The rate and price are fixed today. If prices fall you still owe the loan.</p>
                    <div className="row">
                      <button className="btn small primary" onClick={() => { buyHome(); setConfirm(null); }}>Confirm purchase</button>
                      <button className="btn small" onClick={() => setConfirm(null)}>Cancel</button>
                    </div>
                  </div>
                ) : (
                  <button className="btn small" disabled={locked || !!quote.reason} onClick={() => setConfirm("buy")}>Buy a home</button>
                )}
                {quote.reason && <p className="muted small">{quote.reason}</p>}
              </div>
            )
          )}
        </>
      )}

      <p className="econ small">
        The economy: unemployment {E.unrate(m).toFixed(1)}% · inflation {E.inflation(m).toFixed(1)}% · funds rate {E.fedfunds(m).toFixed(2)}%
        {E.recession(m) === 1 ? " · recession" : ""}
        {mk && stockYoy !== null && homeYoy !== null ? ` · stocks ${stockYoy >= 0 ? "+" : ""}${stockYoy.toFixed(0)}% over 12 months · home prices ${homeYoy >= 0 ? "+" : ""}${homeYoy.toFixed(1)}% · mortgages ${mk.mortgage(m).toFixed(2)}%` : ""}
      </p>
      {news.length > 0 && (
        <ul className="news" aria-live="polite">
          {news.slice(0, 2).map((n) => (
            <li key={`${n.m}-${n.text}`} className={n.tone}>
              <b>{monthLabel(world.months[n.m], true)}</b> {n.text}
            </li>
          ))}
        </ul>
      )}
      <div className="row">
        <button className="btn small" onClick={() => flyTo("you")}>Your home</button>
        <button className="btn small" onClick={() => finish()}>End run now</button>
      </div>
    </aside>
  );
}

export function LifeEvent() {
  const v = useLife((s) => s.version);
  const { decide } = useLife.getState();
  const session = getSession();
  void v;
  const pending = session?.life.pending ?? null;

  useEffect(() => {
    if (!pending) return;
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= 3) decide(n - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pending, decide]);

  if (!session || !pending) return null;
  const t = describeEvent(pending, session.life, E);
  return (
    <div className="modal-back">
      <div className="modal panel" role="dialog" aria-modal="true" aria-labelledby="ev-title">
        <div className="kicker">{monthLabel(world.months[pending.m])}</div>
        <h2 id="ev-title">{t.title}</h2>
        <p>{t.body}</p>
        <div className="opts">
          {t.options.map((o, i) => (
            <button key={o.label} className="opt" onClick={() => decide(i)} autoFocus={i === 0}>
              <b>
                <kbd>{i + 1}</kbd> {o.label}
              </b>
              <span>{o.detail}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
