import { memo } from "react";
import "./PortalArt.css";

const nodes = [[10,140],[180,75],[285,242],[40,385],[140,634],[410,485],
    [540,155],[782,304],[940,66],[1120,224],[1325,99],[1440,345],[1240,542],
    [1380,744],[975,710],[805,564],[569,770],[315,685]];

export default memo(function PortalArt({ styleName, paused }) {
    return <div className="review-art" data-art={styleName} data-paused={paused} aria-hidden="true">
        {styleName === "Mesh Grid" ? <div className="art-field" /> :
            <svg viewBox="0 0 1440 800" preserveAspectRatio="none" focusable="false">
                <g className="node-field">
                    <polyline points={nodes.join(" ")} />
                    <path d="M10 140L285 242L410 485L540 155L180 75 M40 385L410 485L315 685L140 634 M1325 99L1240 542L1120 224L805 564L975 710L1240 542L1440 345 M540 155L940 66L1120 224L1440 345 M1380 744L975 710" />
                    {nodes.map(([x,y],i) => <circle key={i} cx={x} cy={y} r="6" style={{animationDelay: -i+"s"}} />)}
                </g>
            </svg>}
    </div>;
});
