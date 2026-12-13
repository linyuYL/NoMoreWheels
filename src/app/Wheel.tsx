export function Wheel({ mini = false }: { mini?: boolean }) {
  return (
    <svg
      className={mini ? "mini" : "wheel"}
      viewBox={mini ? "52 30 168 158" : "0 0 322 239"}
      aria-hidden="true"
      fill="none"
      stroke="#23221f"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {!mini && (
        <>
          <ellipse
            cx="159"
            cy="220"
            rx="114"
            ry="7"
            fill="#e5dcc9"
            stroke="none"
          />
          <path
            d="M95 151 Q92 191 55 184 M154 164 Q168 211 207 196"
            strokeWidth="11"
          />
          <path
            fill="#ffb321"
            d="M61 178 Q53 198 41 200 Q29 199 23 170 Q20 148 36 149 Q48 150 48 170Z M192 192 Q211 155 227 178 Q243 199 186 214 L179 201Z"
          />
          <path
            d="M28 158 Q28 182 45 197 M185 209 Q219 201 229 184"
            strokeWidth="3"
          />
          <path d="M73 101 Q39 86 30 124" strokeWidth="9" />
          <path
            fill="white"
            d="M45 116 C25 99 8 122 16 134 C21 140 25 138 27 134 Q31 149 44 136 Q56 132 45 116Z"
          />
          <path d="M27 134l1-6m9 10 1-6" strokeWidth="3" />
          <path d="M32 61h28M8 79h34m27-38h11" strokeWidth="4" />
        </>
      )}
      <circle cx="128" cy="108" r="73" fill="#262522" />
      <g stroke="#716d63" strokeWidth="3">
        {Array.from({ length: 12 }, (_, i) => (
          <path
            key={i}
            d="M60 104l19 8"
            transform={"rotate(" + i * 30 + " 128 108)"}
          />
        ))}
      </g>
      <circle cx="146" cy="108" r="73" fill="#ffad21" />
      <circle cx="146" cy="108" r="57" fill="#ffd563" strokeWidth="3" />
      <circle cx="146" cy="108" r="48" fill="#fff8e5" strokeWidth="4" />
      <path d="M142 95v11m29-15v11" strokeWidth="9" />
      <path d="M141 122q18 22 33-5" />
      <path d="M121 116l9-3m50-4 6-2" stroke="#ff9961" strokeWidth="6" />
      {!mini && (
        <>
          <path d="M192 154Q217 171 236 142" strokeWidth="10" />
          <g transform="rotate(28 262 83)">
            <rect
              x="252"
              y="120"
              width="20"
              height="65"
              rx="9"
              fill="#ffaf27"
            />
            <circle cx="262" cy="83" r="43" fill="#282721" />
            <circle
              cx="262"
              cy="83"
              r="34"
              fill="#b1dfdc"
              stroke="#fff"
              strokeWidth="3"
            />
            <path d="M242 83q1-14 12-18m8-2h2" stroke="white" strokeWidth="6" />
          </g>
          <path
            fill="#fff"
            d="M219 144 Q213 133 225 123 Q236 117 242 129 Q259 134 246 151 Q237 164 219 144Z"
          />
          <path d="M232 130l10 5m-15 3 10 6" strokeWidth="3" />
          <path
            fill="#ffbc2c"
            strokeWidth="3"
            d="M214 6q0 20 18 21-17 1-18 20-2-19-18-20 16-1 18-21ZM287 141q0 15 14 16-14 1-14 16-1-15-14-16 12-1 14-16Z"
          />
          <path d="M283 27l8-14m7 23 12-8m-4 22 11-2" strokeWidth="4" />
        </>
      )}
    </svg>
  );
}
