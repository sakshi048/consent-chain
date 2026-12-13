export default function AdminMark({ className = "", size = 34 }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      role="img"
      aria-label="Administrator"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M20 2.5 35 8v10.1c0 9-5.9 15.3-15 19.4C10.9 33.4 5 27.1 5 18.1V8l15-5.5Z" fill="#30343B" />
      <path d="M20 2.5 35 8v10.1c0 9-5.9 15.3-15 19.4V2.5Z" fill="#A66B48" />
      <circle cx="20" cy="15" r="5" fill="#FFF8F2" />
      <path d="M10.8 29.1c.9-5.1 4.4-7.8 9.2-7.8s8.3 2.7 9.2 7.8c-2.4 2.4-5.5 4.2-9.2 5.9-3.7-1.7-6.8-3.5-9.2-5.9Z" fill="#FFF8F2" />
      <path d="M20 2.5 35 8v10.1c0 9-5.9 15.3-15 19.4C10.9 33.4 5 27.1 5 18.1V8l15-5.5Z" stroke="#D08E66" strokeWidth="1.2" />
    </svg>
  );
}
