import { useRef } from "react";
import { MdSearch, MdClose } from "react-icons/md";
import "./SearchBox.css";

export default function SearchBox({ label, placeholder, value, onChange }) {
    const field = useRef(null);
    return <div className="cc-search">
        <MdSearch aria-hidden="true" />
        <input ref={field} type="search" aria-label={label} placeholder={placeholder}
            value={value} onChange={event => onChange(event.target.value)} />
        {value && <button type="button" aria-label={`Clear ${label.toLowerCase()}`} onClick={() => {
            onChange("");
            field.current.focus();
        }}><MdClose aria-hidden="true" /></button>}
    </div>;
}
