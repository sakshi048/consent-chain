import hdfcBankLogo from "../assets/brand/hdfc-bank-logo.png";
import "./BankBrand.css";

const BRAND_REGISTRY = [
    {
        id: "HDFC",
        label: "HDFC Bank",
        aliases: ["HDFC", "HDFC BANK", "HDFCBANK"],
        image: hdfcBankLogo,
        className: "hdfc",
    },
    {
        id: "BAJAJ",
        label: "Bajaj Finserv",
        aliases: ["BAJAJ", "BAJAJ FINSERV", "BAJAJFIN", "BAJAJ FINANCE"],
        className: "bajaj",
    },
    { id: "SBI", label: "State Bank of India", aliases: ["SBI", "STATE BANK OF INDIA", "STATEBANKOFINDIA"], className: "sbi" },
    { id: "ICICI", label: "ICICI Bank", aliases: ["ICICI", "ICICI BANK", "ICICIBANK"], className: "icici" },
];

function normalizeInstitution(value) {
    return String(value || "")
        .normalize("NFKD")
        .replace(/[._-]+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .toUpperCase();
}

export function resolveBankBrand(value) {
    const normalized = normalizeInstitution(value);
    if (!normalized) return null;
    return BRAND_REGISTRY.find((brand) => brand.aliases.some((alias) => {
        const candidate = normalizeInstitution(alias);
        return normalized === candidate || normalized.startsWith(`${candidate} `);
    })) || null;
}

export function isHdfcInstitution(value) {
    return resolveBankBrand(value)?.id === "HDFC";
}

export function hasBankBrand(value) {
    return Boolean(resolveBankBrand(value));
}

export function BankLogo({ name, className = "" }) {
    const brand = resolveBankBrand(name);
    if (!brand) return null;

    return <span className={`bank-logo bank-logo-${brand.className} ${className}`.trim()} aria-label={brand.label} title={brand.label}>
        {brand.image
            ? <img src={brand.image} alt={brand.label} />
            : <span className="bank-logo-wordmark"><strong>{brand.id === "BAJAJ" ? "BAJAJ" : brand.id}</strong>{brand.id === "BAJAJ" && <small>FINSERV</small>}</span>}
    </span>;
}
