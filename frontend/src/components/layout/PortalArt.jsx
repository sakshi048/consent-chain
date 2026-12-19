import { memo } from "react";
import "./PortalArt.css";

const nodes = [[10,140],[180,75],[285,242],[40,385],[140,634],[410,485],
    [540,155],[782,304],[940,66],[1120,224],[1325,99],[1440,345],[1240,542],
    [1380,744],[975,710],[805,564],[569,770],[315,685]];

function Artwork({ name }) {
    if (name === "Mesh Grid" || name === "Aurora Gradient" || name === "Security Radar")
        return <div className="art-field" />;
    if (name === "None") return null;
    const circuit = name === "Digital Circuit";
    const waves = name === "Waves";
    return <svg viewBox="0 0 1440 800" preserveAspectRatio="none" focusable="false">
        {name === "Blockchain Nodes" ? <g className="node-field">
            <polyline points={nodes.join(" ")} />
            <path d="M10 140L285 242L410 485L540 155L180 75 M40 385L410 485L315 685L140 634 M1325 99L1240 542L1120 224L805 564L975 710L1240 542L1440 345 M540 155L940 66L1120 224L1440 345 M1380 744L975 710" />
            {nodes.map(([x,y],i) => <circle key={i} cx={x} cy={y} r="6" style={{animationDelay: -i+"s"}} />)}
        </g> : Array.from({length:waves ? 24 : 9}, (_, i) => {
            const x = 80 + (i % 4) * 56;
            const y = 42 + i * 85;
            const d = circuit ? `M-20 ${y} H${x} l60 60 h750 l70 -70 H1460`
                : `M-80 ${145+i*(waves ? 18 : 69)} C420 ${860-i*9} 950 ${-160+i*27} 1530 ${280+i*(waves ? 11 : 55)}`;
            return <g key={i}>
                <path d={d} />
                {circuit && <>
                    <circle cx={x} cy={y} r="3" />
                    <circle cx={x+880} cy={y-10} r="3" />
                </>}
                {!waves && <path d={d} pathLength="100" className="art-pulse" style={{animationDelay: -i*3+"s"}} />}
            </g>;
        })}
    </svg>;
}

export default memo(function PortalArt({ styleName, paused }) {
    return <div className="review-art" data-art={styleName} data-paused={paused} aria-hidden="true">
        <Artwork name={styleName} />
    </div>;
});
