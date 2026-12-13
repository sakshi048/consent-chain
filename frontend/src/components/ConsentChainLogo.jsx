import "./ConsentChainLogo.css";
import logoImage from "../assets/brand/consentchain-logo-universal.png";

export default function ConsentChainLogo({ dark = false, size = "default" }) {
  return (
    <div className={`cc-logo cc-logo-${size} ${dark ? "cc-logo-dark" : ""}`}>
      <img src={logoImage} alt="ConsentChain — Financial Data Consent Platform" />
    </div>
  );
}
