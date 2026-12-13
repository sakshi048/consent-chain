export default function UserMark({ className = "", size = 34 }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      role="img"
      aria-label="User account"
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle cx="20" cy="20" r="17" fill="#30343B" stroke="#A66B48" strokeWidth="2" />
      <circle cx="20" cy="15" r="5" fill="#FFF8F2" />
      <path d="M10.5 29.5c1.2-5.2 4.5-8 9.5-8s8.3 2.8 9.5 8A14.6 14.6 0 0 1 20 34.2a14.6 14.6 0 0 1-9.5-4.7Z" fill="#FFF8F2" />
      <path d="M28.1 7.2a15 15 0 0 1 6.1 6.2" stroke="#D08E66" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
