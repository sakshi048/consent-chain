import ConsentChainLogo from "./ConsentChainLogo";

// Two engraved bands share a crossing, like the links in the ConsentChain mark.
const filaments = Array.from({ length: 55 }, (_, i) => {
    const t = i / 54;
    return `M -60 ${66 + 224*t} C 184 ${380 - 268*t}, 366 ${-110 + 648*t}, 776 ${254 - 224*t}`;
});

function CopperEngraving() {
    return <svg className="auth-engraving" viewBox="0 0 720 400" preserveAspectRatio="none" aria-hidden="true">
        <defs>
            <linearGradient id="etched-copper" x1="0" y1="0.7" x2="1" y2="0.3">
                <stop stopColor="#975531" /><stop offset=".24" stopColor="#ffc797" />
                <stop offset=".5" stopColor="#a75c33" /><stop offset=".76" stopColor="#ffcea4" />
                <stop offset="1" stopColor="#b56e42" />
            </linearGradient>
            <g id="copper-threads" stroke="url(#etched-copper)" fill="none" strokeWidth=".95">
                {filaments.map(d => <path d={d} key={d} />)}
            </g>
        </defs>
        <g className="auth-far-band"><use href="#copper-threads" transform="translate(745 415) rotate(180)" /></g>
        <g className="auth-near-band"><use href="#copper-threads" /></g>
    </svg>;
}

export default function AuthBrand() {
    return (
        <aside className="auth-login-brand">
            <ConsentChainLogo dark />
            <div className="auth-login-message">
                <p className="auth-login-eyebrow">Financial data consent platform</p>
                <h1>Your financial data.<br />Your consent.<br /><em>Your control.</em></h1>
                <p className="auth-description">Review who wants access, choose what to share and revoke access at any time.</p>
            </div>
            <CopperEngraving />
        </aside>
    );
}
