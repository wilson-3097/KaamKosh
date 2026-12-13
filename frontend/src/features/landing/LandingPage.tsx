import { type CSSProperties, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import "./landing.css";
import { startLanding } from "./scene.ts";

const rot = (r: string) => ({ "--r": r }) as CSSProperties;

function MicIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  );
}

/** The public landing page: a scroll-driven story, run by `scene.ts`. */
export default function LandingPage() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    return root ? startLanding(root) : undefined;
  }, []);

  return (
    <div className="lp" ref={ref}>
      <header className="top" id="top">
        <a className="brand" href="#top" data-q="0">
          <i>
            <MicIcon />
          </i>
          KaamKosh
        </a>
        <nav aria-label="Main">
          <a className="l" href="#A" data-q=".13">
            How it works
          </a>
          <a className="l" href="#A" data-q=".46">
            Insights
          </a>
          <a className="l" href="#A" data-q=".55">
            Community
          </a>
          <a className="l" href="#A" data-q="1">
            Languages
          </a>
        </nav>
        <Link className="ghost" to="/login">
          Log in
        </Link>
        <Link className="go" to="/login">
          Try the demo
        </Link>
      </header>
      <div className="bar" id="bar"></div>
      <div className="hint" id="hint">
        Scroll to step inside
      </div>

      <section className="lay" id="A">
        <div className="stage" id="stage">
          <div className="copy" id="hero">
            <h1>
              Say the work.
              <br />
              It is saved.
            </h1>
            <p className="sub">
              A voice-first job and money register for electricians, plumbers and mechanics.
            </p>
            <div className="typed">
              <div className="eq">
                <i></i>
                <i></i>
                <i></i>
              </div>
              <span id="typed">Arora ji ka switch board badla, 350 liye</span>
            </div>
          </div>
          <div className="copy" id="end" style={{ opacity: 0 }}>
            <h1>The worker's app.</h1>
            <p className="sub">No commission. His customers stay his. His book fills itself.</p>
            <div className="langs">
              <span>हिन्दी</span>
              <span>English</span>
              <span>ಕನ್ನಡ</span>
              <span>বাংলা</span>
              <span>தமிழ்</span>
            </div>
            <Link className="cta" to="/login">
              Try a sentence
            </Link>
          </div>

          <div className="fl" data-x=".5" data-y=".2" data-d=".5" data-note="1">
            <div className="note" style={rot("-6deg")}>
              Rathi ji 1500 baaki?
            </div>
          </div>
          <div className="fl" data-x=".88" data-y=".3" data-d=".9" data-note="1">
            <div className="note" style={rot("5deg")}>
              wire 1900 ka tha??
            </div>
          </div>
          <div className="fl" data-x=".56" data-y=".82" data-d=".7" data-note="1">
            <div className="note" style={rot("3deg")}>
              Mehta ji ka bill
            </div>
          </div>
          <div className="fl" data-x=".9" data-y=".72" data-d="1.3">
            <div className="coin">₹</div>
          </div>
          <div className="fl" data-x=".47" data-y=".55" data-d="1.6">
            <div className="coil"></div>
          </div>
          <div className="fl" data-x=".93" data-y=".2" data-d="1.1">
            <div className="mcb" style={rot("12deg")}></div>
          </div>
          <div className="fl" data-x=".62" data-y=".14" data-d="1.8">
            <div className="coin" style={{ width: 40, height: 40, fontSize: 18 }}>
              ₹
            </div>
          </div>

          <div className="rig" id="rig">
            <svg className="hand back" viewBox="0 0 430 520" aria-hidden="true">
              <path
                d="M110 120c-30 20-52 70-50 130 3 90 40 170 110 230h170c40-60 60-150 50-250-4-40-20-70-40-80z"
                fill="var(--skin2)"
              />
            </svg>
            <div className="phone">
              <div className="scr">
                <span className="k">Namaste, Imran</span>
                <h3>Today</h3>
                <div className="two">
                  <div className="tile">
                    <span className="k">Still due</span>
                    <b id="pDue">₹4,200</b>
                  </div>
                  <div className="tile">
                    <span className="k">Jobs</span>
                    <b id="pJobs">3</b>
                  </div>
                </div>
                <div className="tile" id="newJob">
                  <span className="k">Just saved</span>
                  <b style={{ fontSize: 17 }}>Rathi ji, ₹3,000</b>
                </div>
                <div className="pmic">
                  <MicIcon />
                </div>
              </div>
            </div>
            <svg className="hand front" viewBox="0 0 430 520" aria-hidden="true">
              <g fill="var(--skin)">
                <rect x="318" y="60" width="74" height="46" rx="23" />
                <rect x="324" y="118" width="78" height="46" rx="23" />
                <rect x="322" y="176" width="74" height="46" rx="23" />
                <rect x="316" y="234" width="64" height="42" rx="21" />
                <path d="M40 210c-10-40 10-80 40-90 14 30 16 90 8 150-30-10-42-30-48-60z" />
              </g>
            </svg>
          </div>

          <div className="in" id="in">
            <div className="cap" id="cap">
              <h2>He just says it.</h2>
              <p className="sub"></p>
            </div>
            <div className="abs" id="wave">
              <div className="wave"></div>
            </div>
            <div className="abs" id="mic">
              <div className="mic">
                <MicIcon />
              </div>
            </div>
            <div className="abs" id="cardW">
              <div className="card" id="card">
                <div className="badge" id="badge">
                  <svg viewBox="0 0 72 72" aria-hidden="true">
                    <circle
                      id="ring"
                      cx="36"
                      cy="36"
                      r="30"
                      fill="none"
                      stroke="var(--orange)"
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeDasharray="188.5"
                      transform="rotate(-90 36 36)"
                    />
                    <path
                      id="tick"
                      d="M23 37l9 9 17-19"
                      fill="none"
                      stroke="var(--on)"
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray="40"
                      strokeDashoffset="40"
                    />
                  </svg>
                  <span id="count">4</span>
                </div>
                <h3>Rathi ji</h3>
                <div className="row" data-r="0">
                  <span>Work</span>
                  <b>0 tasks</b>
                </div>
                <div className="row" data-r="1">
                  <span>Parts</span>
                  <b>₹0</b>
                </div>
                <div className="row" data-r="2">
                  <span>Bill</span>
                  <b>₹0</b>
                </div>
                <div className="row" data-r="3">
                  <span>Received</span>
                  <b>₹0</b>
                </div>
                <div className="row calc due">
                  <span>Still due</span>
                  <small>3,000 − 1,500</small>
                  <b>₹1,500</b>
                </div>
                <div className="row calc pro">
                  <span>Profit</span>
                  <small>3,000 − 1,000</small>
                  <b>₹2,000</b>
                </div>
                <div className="savedline" id="savedline">
                  Saved
                </div>
              </div>
            </div>
            <div className="abs" id="mapW">
              <div className="map" id="map"></div>
            </div>
            <div className="abs info" id="info">
              <span className="pill a" id="pillA"></span>
              <span className="pill b" id="pillB"></span>
            </div>
            <div className="abs parts" id="parts">
              <button type="button" data-p="0" aria-pressed="true">
                Copper wire
              </button>
              <button type="button" data-p="1" aria-pressed="false">
                MCB 32A
              </button>
              <button type="button" data-p="2" aria-pressed="false">
                Fan regulator
              </button>
            </div>
            <div className="abs" id="parcel"></div>
            <div className="abs" id="ripple"></div>
            <div id="whos"></div>
            <div id="drops">
              <div className="abs who">MCB 32A, ₹400</div>
              <div className="abs who">Copper wire, ₹1,900</div>
              <div className="abs who">Fan regulator, ₹450</div>
            </div>
            <div className="abs who say" id="sayB"></div>
            <div className="abs who" id="ansB">
              Deepak: I have one, Saki Naka
            </div>
            <div className="abs" id="vs">
              <div className="vc a">
                <h3>A marketplace</h3>
                <p>Owns the customer</p>
                <p>Sets the price</p>
                <p>Takes a commission</p>
              </div>
              <div className="vc b">
                <h3>KaamKosh</h3>
                <p>His customers stay his</p>
                <p>His rates, his area's prices</p>
                <p>No commission, no job selling</p>
              </div>
            </div>
            <div className="abs" id="insW">
              <div className="map" id="ins"></div>
            </div>
            <div className="abs info" id="stats">
              <span className="pill a">Still due ₹5,700</span>
              <span className="pill a">Profit this week ₹10,350</span>
            </div>
            <div className="abs tag" id="barLbl"></div>
            <div className="abs info" id="ask">
              <span className="pill a">“Kiska paisa baaki hai?”</span>
              <span className="pill b">Rathi ji ₹1,500, Mehta ji ₹2,200, Khan sahab ₹2,000</span>
            </div>
            <div className="abs job" id="job">
              <div>
                <b>Geyser not heating</b>
                <span className="k" id="cust">
                  Marol, today
                </span>
              </div>
              <button type="button" tabIndex={-1}>
                I can take it
              </button>
            </div>
            <div className="abs" id="exW">
              <div className="ex" id="ex"></div>
            </div>
            <div id="lbls"></div>
            <div id="toks"></div>
          </div>
        </div>
      </section>
    </div>
  );
}
