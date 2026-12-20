// A single timeline keeps the customer decision ahead of the return journey.
// Each route is normalized to 100 so the same pulse can travel either way.
function Route({ path, stage }) {
    return <g className={`transfer transfer-${stage}`} fill="none" strokeLinecap="round">
        <path d={path} stroke="#a7efde" strokeOpacity=".72" strokeWidth="2.1" />
        <path d={path} pathLength="100" className="transfer-pulse" stroke="#c0fff0" strokeWidth="8" strokeDasharray="1.25 200" />
    </g>;
}

function GlassDisc({ x, main = false, children }) {
    return <g transform={`translate(${x} 222)`}>
        <g className={main ? "disc disc-main" : "disc"}>
            <g transform={main ? "scale(1.23)" : undefined}>
                <circle r="90" fill="url(#disc-halo)" />
                <circle r="75" fill="#032d31" stroke="url(#glass-edge)" strokeWidth="2.5" />
                <circle r="73" fill="url(#disc-glass)" />
                <circle r="69" stroke="#dcfff9" strokeOpacity=".17" />
                <path d="M-65 4A65 65 0 0 1 63-17Q19-41-65 4" fill="url(#disc-sheen)" />
                <path fill="none" d="M-48-54A72 72 0 0 1 46-55M-29 66A72 72 0 0 0 44 57" stroke="#edffff" strokeOpacity=".75" strokeWidth="1.4" strokeLinecap="round" />
                {main && <circle className="shield-rim" r="75" stroke="#a6fff1" strokeWidth="3.5" />}
                {children}
            </g>
        </g>
    </g>;
}

export function FlowWaves() {
    return <svg className="flow-waves" viewBox="0 0 900 185" preserveAspectRatio="none" fill="none" aria-hidden="true">
        {[-1, 1].map(side => <g key={side} transform={side < 0 ? "translate(900 26) scale(-1 1)" : undefined}>
            <g className="wave-ribbon">
                {Array.from({ length: 24 }, (_, i) => <path key={i} stroke="currentColor" strokeWidth=".9"
                    d={`M-90 ${23+i*3.6} C110 ${-22+i*4.5} 240 ${192-i*2} 417 ${130+i*2.6} S728 ${9+i*4.4} 1030 ${159-i*3}`} />)}
            </g>
        </g>)}
    </svg>;
}

export default function ConsentNetwork() {
    return (
        <svg viewBox="0 0 800 440" className="auth-network" fill="none" role="img" aria-labelledby="consent-flow-title consent-flow-description">
            <title id="consent-flow-title">How ConsentChain shares financial records</title>
            <desc id="consent-flow-description">The loan agency requests records through the account aggregator. The customer approves the request. After verification and customer confirmation, the bank sends the authorized records through the aggregator to the loan agency.</desc>
            <defs>
                <linearGradient id="glass-edge" x2=".25" y2="1">
                    <stop stopColor="#e1fffc"/><stop offset=".37" stopColor="#68b5b1"/>
                    <stop offset=".7" stopColor="#407e81"/><stop offset="1" stopColor="#cbfff8"/>
                </linearGradient>
                <linearGradient id="disc-glass" x1=".16" y1="0" x2=".77" y2="1">
                    <stop stopColor="#4d9793"/><stop offset=".38" stopColor="#165b5b"/>
                    <stop offset=".73" stopColor="#052e34"/><stop offset="1" stopColor="#226965"/>
                </linearGradient>
                <linearGradient id="disc-sheen" x2=".3" y2="1">
                    <stop stopColor="#fff" stopOpacity=".22"/><stop offset="1" stopColor="#eafffe" stopOpacity=".02"/>
                </linearGradient>
                <linearGradient id="porcelain" x2=".3" y2="1">
                    <stop stopColor="#ffffff" /><stop offset=".55" stopColor="#dbf9f3"/><stop offset="1" stopColor="#96d6cf"/>
                </linearGradient>
                <radialGradient id="disc-halo">
                    <stop offset=".68" stopColor="#7dfff1" stopOpacity=".48"/><stop offset="1" stopColor="#15c4a8" stopOpacity="0"/>
                </radialGradient>
                <radialGradient id="flow-aura">
                    <stop stopColor="#40fbd9" stopOpacity=".31"/><stop offset="1" stopColor="#15a991" stopOpacity="0"/>
                </radialGradient>
            </defs>
            <ellipse cx="400" cy="224" rx="245" ry="190" fill="url(#flow-aura)" />
            <g stroke="#a3e8dc" strokeWidth="1">
                <path d="M85 213Q360-67 722 218M115 224Q425-42 678 212" opacity=".19" />
                <path d="M114 234Q350-115 704 224M86 207Q455 9 702 219" opacity=".26" strokeDasharray="3 7" />
                <circle cx="400" cy="222" r="112" opacity=".25" />
                <circle cx="400" cy="222" r="126" opacity=".23" strokeDasharray="2 8" />
            </g>
            <g className="flow-sparks" fill="#c7fff5">
                <circle cx="239" cy="123" r="2.7"/><circle cx="548" cy="112" r="2.5"/>
                <circle cx="612" cy="137" r="2"/><circle cx="170" cy="141" r="1.8"/>
                <circle cx="400" cy="110" r="3.5"/>
            </g>
            <Route path="M186 229C222 229 259 260 315 254" stage="request" />
            <Route path="M400 130V70" stage="customer" />
            <Route path="M485 254C541 260 578 229 614 229" stage="bank" />
            <g className="customer-marker">
                <rect x="257" y="17" width="286" height="53" rx="26.5" fill="#073f41" stroke="#67ac9f" />
                <g transform="translate(288 43)" stroke="#bdfff1" strokeWidth="2.5" strokeLinecap="round">
                    <circle cy="-5" r="5" /><path d="M-10 10C-10 0 10 0 10 10" />
                </g>
                <text x="416" y="50" className="consent-pending">Customer consent</text>
                <text x="416" y="50" className="consent-granted">Customer approved</text>
            </g>
            <GlassDisc x={111}>
                <g fill="url(#porcelain)">
                    <path d="M-17-42q6-5 13 0 5-6 12 0 5-5 12-1l-7 12h-23zM-12-27H13C25-17 33-6 30 6Q27 17 13 17H-7Q-21 16-24 6C-27-6-22-17-12-27Z"/>
                    <path d="M-43 18h12v25h-12zm16 2 10-4 20 5q10 5 1 10l-15-2 16 6 24-14q10-5 11 5L10 46Q6 49-3 46l-24-6z"/>
                </g>
                <path d="M-5-18H12M-5-12H12M-3-18C12-18 12-6-4-6L7 6" stroke="#095054" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
            </GlassDisc>
            <GlassDisc x={400} main>
                <path d="M0-44Q17-31 37-30V-3Q36 27 0 45Q-36 27-37-3V-30Q-17-31 0-44Z" fill="url(#porcelain)" />
                <path d="M0-40V40Q-32 23-33-3V-26Q-13-28 0-40" fill="white" opacity=".35"/>
                <g fill="#08484c">
                    <path d="M-10-3V-11a10 10 0 0 1 20 0v8" fill="none" stroke="#08484c" strokeWidth="5" />
                    <rect x="-16" y="-5" width="32" height="25" rx="5"/>
                </g>
                <g className="consent-pending" fill="#effff5"><circle cy="5" r="3.6"/><path d="M-1 6h2l1 8h-4z"/></g>
                <path className="consent-granted" d="m-8 7 6 6 10-11" stroke="#91ffe3" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3.6"/>
            </GlassDisc>
            <GlassDisc x={689}>
                <g fill="url(#porcelain)">
                    <path d="M-44-18 0-43l44 25v7h-88zm6 46h76v5h-76zm-5 9h86v6h-86z" />
                    {[-32,-13,6,25].map(x => <rect key={x} x={x} y="-6" width="8" height="30" rx="1"/>)}
                </g>
                <circle cy="-25" r="5" fill="#16575b" />
            </GlassDisc>
            <g className="network-labels">
                <text x="111" y="342">Loan Agency</text>
                <text x="400" y="371">Account<tspan x="400" dy="32">Aggregator</tspan></text>
                <text x="689" y="342">Bank</text>
            </g>
        </svg>
    );
}
