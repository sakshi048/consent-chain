import { resolveBankBrand } from "./bankBrandUtils";
import "./BankBrand.css";

export function BankLogo({ name, className = "" }) {
    const brand = resolveBankBrand(name);
    if (!brand) return null;

    return <span className={`bank-logo bank-logo-${brand.className} ${className}`.trim()} aria-label={brand.label} title={brand.label}>
        {brand.image
            ? <img src={brand.image} alt={brand.label} />
            : <span className="bank-logo-wordmark"><strong>{brand.id === "BAJAJ" ? "BAJAJ" : brand.id}</strong>{brand.id === "BAJAJ" && <small>FINSERV</small>}</span>}
    </span>;
}
