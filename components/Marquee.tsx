const ITEMS = [
  "FASHION",
  "ART",
  "SOUND",
  "CULTURE",
  "NO ALGORITHMS",
  "HUMAN MADE",
  "CREATORS KEEP CREATING",
  "UPLOAD YOUR WORK",
];

export function Marquee() {
  const line = [...ITEMS, ...ITEMS];
  return (
    <div className="ticker" aria-hidden="true">
      <div className="ticker-track">
        {[0, 1].map((half) => (
          <div key={half} style={{ display: "flex" }}>
            {line.map((item, i) => (
              <span className="ticker-item" key={`${half}-${i}`}>
                {item}
                <span className="ticker-star">✳</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
