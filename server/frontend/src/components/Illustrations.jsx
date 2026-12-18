/**
 * Drawings for the website, as inline SVG (no image files to download): the hero scene, the three steps, the feature
 * pictures and small document thumbnails. Names and amounts follow the app's sample data (Sharma Furniture Works
 * bills Rao Constructions: ₹64,000 + CGST 9% + SGST 9% = ₹75,520). The motion is decorative and stops for people
 * who ask for reduced motion (styles.css, ".ill").
 */

import Icon from './Icons.jsx';

const C = {
  blue: '#224cc8',
  blueSoft: '#eef2fd',
  blueLine: '#c9d5f7',
  orange: '#d8943e',
  orangeSoft: '#fdf3e6',
  green: '#059669',
  greenSoft: '#e7f8f0',
  wa: '#25d366',
  red: '#dc2626',
  redSoft: '#fdecec',
  purple: '#7c3aed',
  ink: '#0f172a',
  ink2: '#334155',
  muted: '#7b8799',
  line: '#e5e8f0',
  bg: '#f6f7fb',
  surface2: '#f8f9fc',
  dark: '#1e293b',
};
export const TONES = C;

/** Text in a drawing. */
function T({ x, y, s = 11, w = 400, c = C.ink, a, children, ...rest }) {
  return (
    <text x={x} y={y} fontSize={s} fontWeight={w} fill={c} textAnchor={a} {...rest}>
      {children}
    </text>
  );
}
/** A grey line standing in for text. */
const Bar = ({ x, y, w, h = 5, c = C.line }) => <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={c} />;
/** A round tick. */
function Tick({ x, y, r = 8, c = C.green }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={c} />
      <path
        d={`M${x - r * 0.42} ${y + 0.3}l${r * 0.3} ${r * 0.3} ${r * 0.56} ${-r * 0.62}`}
        fill="none"
        stroke="#fff"
        strokeWidth={r * 0.26}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}
/** A soft drop shadow (ids are unique per drawing; every drawing appears once on a page). */
function Shadow({ id, dy = 10, blur = 12, o = 0.14 }) {
  return (
    <filter id={id} x="-30%" y="-30%" width="160%" height="175%">
      <feDropShadow dx="0" dy={dy} stdDeviation={blur} floodColor="#0f172a" floodOpacity={o} />
    </filter>
  );
}
/** A line icon from Icons.jsx inside a drawing. */
const Ico = ({ name, x, y, size = 16, c = C.blue, sw = 1.9 }) => <Icon name={name} size={size} x={x} y={y} strokeWidth={sw} style={{ color: c }} />;
/** A floating card: positioned by the outer group, bobbing by the inner one. */
const Float = ({ x, y, delay = 0, children }) => (
  <g transform={`translate(${x} ${y})`}>
    <g className="ill-float" style={delay ? { animationDelay: `${delay}s` } : undefined}>
      {children}
    </g>
  </g>
);

/** A UPI QR code look-alike (not scannable): finder squares and a fixed pattern. */
function QrMark({ x, y, size = 46 }) {
  const n = 21;
  const m = size / n;
  const f = (v) => +v.toFixed(2);
  let d = '';
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      const finder = (r < 8 && c < 8) || (r < 8 && c > n - 9) || (r > n - 9 && c < 8);
      if (!finder && ((((r + 1) * 2654435761) ^ ((c + 1) * 40503)) >>> 0) % 5 < 2) d += `M${f(c * m)} ${f(r * m)}h${f(m)}v${f(m)}h${f(-m)}z`;
    }
  }
  const finder = (fx, fy) => (
    <g key={`${fx}-${fy}`}>
      <rect x={f(fx)} y={f(fy)} width={f(7 * m)} height={f(7 * m)} fill={C.ink} />
      <rect x={f(fx + m)} y={f(fy + m)} width={f(5 * m)} height={f(5 * m)} fill="#fff" />
      <rect x={f(fx + 2 * m)} y={f(fy + 2 * m)} width={f(3 * m)} height={f(3 * m)} fill={C.ink} />
    </g>
  );
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={d} fill={C.ink} />
      {finder(0, 0)}
      {finder((n - 7) * m, 0)}
      {finder(0, (n - 7) * m)}
    </g>
  );
}

/**
 * Hero: the invoice form (saved customer, saved products, tax added) and the finished tax invoice coming out of it,
 * with "tax added for you" and "shared on WhatsApp".
 */
export function HeroScene() {
  const row = (y, name, hsn, qty, amount) => (
    <g>
      <T x={112} y={y} s={10.5} w={650}>
        {name}
      </T>
      <T x={112} y={y + 12} s={8.5} c={C.muted}>
        HSN {hsn} · GST 18%
      </T>
      <T x={222} y={y + 5} s={10.5} w={600} a="middle">
        {qty}
      </T>
      <T x={292} y={y + 5} s={10.5} w={700} a="end">
        {amount}
      </T>
    </g>
  );
  const sum = (y, label, value, strong) => (
    <g>
      <T x={114} y={y} s={strong ? 11 : 9.5} w={strong ? 800 : 500} c={strong ? C.ink : C.ink2}>
        {label}
      </T>
      <T x={290} y={y} s={strong ? 12.5 : 9.5} w={strong ? 800 : 650} c={strong ? C.blue : C.ink2} a="end">
        {value}
      </T>
    </g>
  );
  const prow = (y, name, qty, amount) => (
    <g>
      <T x={24} y={y} s={8.5} w={600}>
        {name}
      </T>
      <T x={150} y={y} s={8.5} a="middle">
        {qty}
      </T>
      <T x={226} y={y} s={8.5} w={650} a="end">
        {amount}
      </T>
      <line x1="18" x2="232" y1={y + 8} y2={y + 8} stroke={C.line} />
    </g>
  );
  return (
    <svg
      className="ill ill-hero"
      viewBox="0 0 620 500"
      role="img"
      aria-label="A tax invoice in DocGen: pick a saved customer and saved products, the GST is added for you, and the finished invoice is shared as a PDF on WhatsApp"
      data-testid="hero-illustration"
    >
      <defs>
        <Shadow id="ill-hero-sh" dy={14} blur={16} o={0.13} />
        <Shadow id="ill-hero-sh2" dy={8} blur={10} o={0.16} />
      </defs>

      {/* The app window */}
      <g transform="translate(0 30)">
        <rect width="430" height="310" rx="16" fill="#fff" filter="url(#ill-hero-sh)" />
        <path d="M16 0h398a16 16 0 0 1 16 16v22H0V16A16 16 0 0 1 16 0z" fill={C.surface2} />
        <line x1="0" x2="430" y1="38" y2="38" stroke={C.line} />
        <circle cx="20" cy="19" r="5" fill="#f87171" />
        <circle cx="36" cy="19" r="5" fill="#fbbf24" />
        <circle cx="52" cy="19" r="5" fill="#34d399" />
        <T x={200} y={24} s={12} w={650} c={C.ink2} a="middle">
          New Tax Invoice
        </T>
        <rect x="350" y="8" width="68" height="22" rx="7" fill={C.blue} />
        <T x={384} y={23} s={10.5} w={700} c="#fff" a="middle">
          Save
        </T>

        <path d="M0 38h92v272H16A16 16 0 0 1 0 294z" fill={C.surface2} />
        <line x1="92" x2="92" y1="38" y2="310" stroke={C.line} />
        <rect x="12" y="52" width="18" height="18" rx="5" fill={C.blue} />
        <T x={35} y={65} s={11} w={800} c={C.blue}>
          Doc<tspan fill={C.orange}>Gen</tspan>
        </T>
        <rect x="10" y="84" width="72" height="20" rx="6" fill={C.blueSoft} />
        <Bar x={18} y={91.5} w={48} c={C.blue} />
        <Bar x={18} y={117} w={56} />
        <Bar x={18} y={139} w={44} />
        <Bar x={18} y={161} w={52} />

        <T x={104} y={62} s={9} w={750} c={C.muted} letterSpacing=".04em">
          CUSTOMER
        </T>
        <rect x="104" y="70" width="196" height="30" rx="8" fill="#fff" stroke={C.blueLine} />
        <circle cx="119" cy="85" r="9" fill={C.orangeSoft} />
        <T x={119} y={89} s={10} w={800} c={C.orange} a="middle">
          R
        </T>
        <T x={134} y={89} s={11.5} w={650}>
          Rao Constructions
        </T>
        <Tick x={286} y={85} r={7} />

        <rect x="104" y="112" width="196" height="20" rx="6" fill={C.bg} />
        <T x={112} y={125.5} s={8.5} w={750} c={C.muted}>
          ITEM
        </T>
        <T x={222} y={125.5} s={8.5} w={750} c={C.muted} a="middle">
          QTY
        </T>
        <T x={292} y={125.5} s={8.5} w={750} c={C.muted} a="end">
          AMOUNT
        </T>
        {row(150, 'Teak Dining Table', '9403', '2', '50,000')}
        <line x1="104" x2="300" y1="172" y2="172" stroke={C.line} />
        {row(190, 'Office Chair', '9401', '4', '14,000')}
        <line x1="104" x2="300" y1="212" y2="212" stroke={C.line} />

        <rect x="104" y="222" width="196" height="78" rx="8" fill={C.bg} />
        <rect x="108" y="243" width="188" height="31" rx="5" fill={C.greenSoft} />
        {sum(238, 'Taxable value', '64,000')}
        {sum(256, 'CGST 9%', '5,760')}
        {sum(270, 'SGST 9%', '5,760')}
        <line x1="112" x2="292" y1="279" y2="279" stroke={C.line} />
        {sum(294, 'Total', '₹75,520', true)}

        <path d="M312 38h118v256a16 16 0 0 1-16 16H312z" fill="#f1f4fa" />
        <T x={324} y={58} s={8.5} w={750} c={C.muted} letterSpacing=".04em">
          PREVIEW
        </T>
        <rect x="324" y="66" width="94" height="128" rx="4" fill="#fff" stroke={C.line} />
        <Bar x={332} y={76} w={40} h={5} c={C.ink2} />
        <Bar x={332} y={88} w={78} h={3} c={C.blue} />
      </g>

      {/* Save → the finished invoice */}
      <path className="ill-dash" d="M420 60C468 70 488 98 478 142" fill="none" stroke={C.blue} strokeWidth="2" strokeDasharray="5 6" strokeLinecap="round" />
      <path d="M471 134l7 10 7-9" fill="none" stroke={C.blue} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

      {/* The invoice */}
      <g transform="translate(338 152) rotate(3)">
        <g className="ill-pop">
          <rect width="250" height="330" rx="6" fill="#fff" filter="url(#ill-hero-sh)" />
          <circle cx="29" cy="31" r="11" fill={C.orange} />
          <T x={29} y={35} s={11} w={800} c="#fff" a="middle">
            S
          </T>
          <T x={46} y={29} s={9.5} w={800}>
            Sharma Furniture Works
          </T>
          <T x={46} y={40} s={7} c={C.muted}>
            GSTIN 27AAPFU0939F1ZV
          </T>
          <T x={232} y={29} s={10} w={800} c={C.blue} a="end">
            TAX INVOICE
          </T>
          <T x={232} y={40} s={7.5} c={C.muted} a="end">
            INV-00042
          </T>
          <line x1="18" x2="232" y1="52" y2="52" stroke={C.blue} strokeWidth="1.5" />
          <T x={18} y={68} s={6.5} w={750} c={C.muted} letterSpacing=".05em">
            BILL TO
          </T>
          <T x={18} y={80} s={9} w={750}>
            Rao Constructions
          </T>
          <Bar x={18} y={86} w={92} h={4} />
          <Bar x={18} y={94} w={68} h={4} />
          <T x={232} y={68} s={6.5} w={750} c={C.muted} a="end" letterSpacing=".05em">
            DATE
          </T>
          <T x={232} y={80} s={8.5} w={650} a="end">
            16-12-2026
          </T>
          <rect x="18" y="108" width="214" height="16" rx="2" fill={C.blue} />
          <T x={24} y={119} s={6.5} w={750} c="#fff" letterSpacing=".04em">
            ITEM
          </T>
          <T x={150} y={119} s={6.5} w={750} c="#fff" a="middle" letterSpacing=".04em">
            QTY
          </T>
          <T x={226} y={119} s={6.5} w={750} c="#fff" a="end" letterSpacing=".04em">
            AMOUNT
          </T>
          {prow(140, 'Teak Dining Table', '2', '50,000')}
          {prow(164, 'Office Chair', '4', '14,000')}
          <T x={18} y={192} s={6.5} w={750} c={C.muted} letterSpacing=".05em">
            AMOUNT IN WORDS
          </T>
          <T x={18} y={204} s={7.5}>
            Seventy-Five Thousand Five
          </T>
          <T x={18} y={214} s={7.5}>
            Hundred Twenty Rupees Only
          </T>
          {[
            [192, 'Taxable', '64,000'],
            [205, 'CGST 9%', '5,760'],
            [218, 'SGST 9%', '5,760'],
          ].map(([y, l, v]) => (
            <g key={l}>
              <T x={134} y={y} s={7.5} c={C.ink2}>
                {l}
              </T>
              <T x={226} y={y} s={7.5} w={600} a="end">
                {v}
              </T>
            </g>
          ))}
          <rect x="128" y="226" width="104" height="20" rx="4" fill={C.blue} />
          <T x={134} y={240} s={8.5} w={750} c="#fff">
            Total
          </T>
          <T x={226} y={240} s={9.5} w={800} c="#fff" a="end">
            ₹75,520
          </T>
          <QrMark x={18} y={262} size={44} />
          <T x={70} y={279} s={7.5} w={750}>
            Scan &amp; pay
          </T>
          <T x={70} y={290} s={6.5} c={C.muted}>
            Any UPI app
          </T>
          <path d="M172 286c6-12 10-12 9-2s7-14 10-6 4 4 8-2 6 2 10-1" fill="none" stroke={C.blue} strokeWidth="1.4" strokeLinecap="round" />
          <line x1="160" x2="232" y1="296" y2="296" stroke={C.line} />
          <T x={196} y={306} s={6} c={C.muted} a="middle">
            Authorised signatory
          </T>
        </g>
      </g>

      <Float x={444} y={0}>
        <rect width="170" height="46" rx="12" fill="#fff" filter="url(#ill-hero-sh2)" />
        <Tick x={24} y={23} r={11} />
        <T x={44} y={20} s={11.5} w={750}>
          Tax added for you
        </T>
        <T x={44} y={35} s={9.5} c={C.muted}>
          CGST 9% + SGST 9%
        </T>
      </Float>
      <Float x={16} y={372} delay={-2.5}>
        <rect width="200" height="50" rx="12" fill="#fff" filter="url(#ill-hero-sh2)" />
        <circle cx="26" cy="25" r="14" fill={C.wa} />
        <Ico name="chat" x={17} y={16} size={18} c="#fff" sw={2.1} />
        <T x={48} y={22} s={11.5} w={750}>
          Shared on WhatsApp
        </T>
        <T x={48} y={38} s={9.5} c={C.muted}>
          The PDF, sent in one tap
        </T>
      </Float>
    </svg>
  );
}

/* ------------------------------------------------------------------ the three steps */

/** Step 1: DocGen on a laptop and a phone, with the download badge. */
export function StepDevicesArt() {
  return (
    <svg className="ill ill-step" viewBox="0 0 280 150" aria-hidden="true">
      <defs>
        <Shadow id="ill-s1-sh" dy={6} blur={8} o={0.14} />
      </defs>
      <rect x="34" y="14" width="164" height="104" rx="9" fill={C.dark} filter="url(#ill-s1-sh)" />
      <rect x="40" y="20" width="152" height="92" rx="3" fill="#fff" />
      <rect x="40" y="20" width="34" height="92" fill={C.surface2} />
      <rect x="45" y="27" width="24" height="7" rx="3" fill={C.blue} />
      <Bar x={45} y={42} w={22} h={4} />
      <Bar x={45} y={52} w={18} h={4} />
      <Bar x={45} y={62} w={20} h={4} />
      {[80, 117, 154].map((x) => (
        <g key={x}>
          <rect x={x} y="28" width="32" height="24" rx="4" fill={C.blueSoft} />
          <Bar x={x + 5} y={34} w={12} h={4} c={C.blue} />
          <Bar x={x + 5} y={43} w={18} h={3} c={C.blueLine} />
        </g>
      ))}
      {[62, 74, 86, 98].map((y) => (
        <g key={y}>
          <Bar x={80} y={y} w={60} h={4} />
          <Bar x={160} y={y} w={26} h={4} c={y === 62 ? C.greenSoft : C.line} />
        </g>
      ))}
      <path d="M22 118h188l-10 11H32z" fill="#cbd5e1" />
      <rect x="206" y="42" width="50" height="94" rx="9" fill={C.dark} filter="url(#ill-s1-sh)" />
      <rect x="210" y="48" width="42" height="82" rx="5" fill="#fff" />
      <rect x="214" y="53" width="34" height="6" rx="3" fill={C.blue} />
      <rect x="214" y="64" width="16" height="15" rx="3" fill={C.blueSoft} />
      <rect x="232" y="64" width="16" height="15" rx="3" fill={C.greenSoft} />
      <Bar x={214} y={85} w={34} h={4} />
      <Bar x={214} y={94} w={26} h={4} />
      <Bar x={214} y={103} w={30} h={4} />
      <line x1="210" x2="252" y1="118" y2="118" stroke={C.line} />
      <Float x={0} y={0}>
        <circle cx="236" cy="24" r="16" fill={C.blue} />
        <path d="M236 15v14m-5.5-5.5L236 29l5.5-5.5M228.5 33h15" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </Float>
    </svg>
  );
}

/** Step 2: the business details card with logo, tax number and bank, and "Taxes set". */
export function StepBusinessArt() {
  return (
    <svg className="ill ill-step" viewBox="0 0 280 150" aria-hidden="true">
      <defs>
        <Shadow id="ill-s2-sh" dy={6} blur={8} o={0.13} />
      </defs>
      <rect x="34" y="8" width="204" height="134" rx="12" fill="#fff" filter="url(#ill-s2-sh)" />
      <circle cx="62" cy="38" r="16" fill={C.orangeSoft} stroke={C.orange} strokeDasharray="3 3" />
      <T x={62} y={43} s={14} w={800} c={C.orange} a="middle">
        S
      </T>
      <T x={86} y={34} s={10.5} w={800}>
        Sharma Furniture Works
      </T>
      <rect x="86" y="42" width="62" height="16" rx="8" fill={C.blueSoft} />
      <T x={117} y={53.5} s={8} w={700} c={C.blue} a="middle">
        India · GST
      </T>
      <T x={50} y={78} s={7.5} w={750} c={C.muted} letterSpacing=".05em">
        GSTIN
      </T>
      <rect x="50" y="82" width="172" height="17" rx="4" fill="#fff" stroke={C.line} />
      <T x={57} y={94} s={8.5} w={650}>
        27AAPFU0939F1ZV
      </T>
      <T x={50} y={113} s={7.5} w={750} c={C.muted} letterSpacing=".05em">
        BANK &amp; UPI
      </T>
      <rect x="50" y="117" width="172" height="17" rx="4" fill="#fff" stroke={C.line} />
      <Bar x={57} y={123.5} w={54} h={4} />
      <Bar x={118} y={123.5} w={40} h={4} />
      <Float x={170} y={88} delay={-1.5}>
        <rect width="100" height="28" rx="14" fill="#fff" filter="url(#ill-s2-sh)" />
        <Tick x={16} y={14} r={8} />
        <T x={30} y={18.5} s={10} w={750}>
          Taxes set
        </T>
      </Float>
    </svg>
  );
}

/** Step 3: the finished document going to print, PDF, WhatsApp and email. */
export function StepShareArt() {
  const action = (cx, cy, fill, children) => (
    <g>
      <circle cx={cx} cy={cy} r="19" fill={fill} />
      {children}
    </g>
  );
  return (
    <svg className="ill ill-step" viewBox="0 0 280 150" aria-hidden="true">
      <defs>
        <Shadow id="ill-s3-sh" dy={6} blur={8} o={0.14} />
      </defs>
      {[
        'M104 52L64 40',
        'M104 100L64 112',
        'M176 52L216 40',
        'M176 100L216 112',
      ].map((d) => (
        <path key={d} className="ill-dash" d={d} stroke={C.blueLine} strokeWidth="2" strokeDasharray="3 5" strokeLinecap="round" />
      ))}
      <rect x="104" y="18" width="72" height="112" rx="5" fill="#fff" filter="url(#ill-s3-sh)" />
      <path d="M104 23a5 5 0 0 1 5-5h62a5 5 0 0 1 5 5v11h-72z" fill={C.blue} />
      <T x={140} y={29.5} s={7.5} w={800} c="#fff" a="middle" letterSpacing=".06em">
        INVOICE
      </T>
      <Bar x={112} y={42} w={30} h={4} c={C.ink2} />
      <Bar x={112} y={50} w={44} h={3} />
      <rect x="112" y="60" width="56" height="6" rx="1" fill={C.blueSoft} />
      <Bar x={112} y={72} w={56} h={3} />
      <Bar x={112} y={80} w={56} h={3} />
      <Bar x={112} y={88} w={56} h={3} />
      <rect x="140" y="98" width="28" height="9" rx="2" fill={C.blue} />
      <QrMark x={112} y={98} size={18} />
      {action(
        45,
        36,
        C.blueSoft,
        <Ico name="printer" x={34} y={25} size={22} />,
      )}
      {action(
        45,
        116,
        C.orangeSoft,
        <Ico name="mail" x={34} y={105} size={22} c={C.orange} />,
      )}
      {action(
        235,
        36,
        C.redSoft,
        <T x={235} y={40} s={10.5} w={800} c={C.red} a="middle">
          PDF
        </T>,
      )}
      {action(235, 116, C.wa, <Ico name="chat" x={225} y={106} size={20} c="#fff" sw={2.1} />)}
      <Float x={0} y={0} delay={-1}>
        <Tick x={252} y={100} r={7} c={C.green} />
      </Float>
    </svg>
  );
}

/* ------------------------------------------------------------------ feature pictures */

/** Tax: the invoice totals with CGST + SGST, the amount in words, HSN and the IGST case. */
export function TaxArt() {
  const line = (y, label, value, opts = {}) => (
    <g>
      <T x={86} y={y} s={opts.s || 11.5} w={opts.w || 500} c={opts.c || C.ink2}>
        {label}
      </T>
      <T x={334} y={y} s={opts.vs || 11.5} w={opts.vw || 650} c={opts.vc || C.ink} a="end">
        {value}
      </T>
    </g>
  );
  return (
    <svg className="ill ill-feature" viewBox="0 0 420 300" aria-hidden="true">
      <defs>
        <Shadow id="ill-tax-sh" />
        <Shadow id="ill-tax-sh2" dy={6} blur={8} o={0.15} />
      </defs>
      <rect x="62" y="34" width="296" height="234" rx="16" fill="#fff" filter="url(#ill-tax-sh)" />
      <T x={86} y={68} s={14} w={800}>
        Tax Invoice
      </T>
      <T x={334} y={68} s={10.5} c={C.muted} a="end">
        INV-00042
      </T>
      <rect x="86" y="80" width="178" height="22" rx="11" fill={C.blueSoft} />
      <T x={98} y={95} s={9.5} w={650} c={C.blue}>
        Same state → CGST + SGST
      </T>
      {line(128, 'Taxable value', '₹64,000')}
      <rect x="76" y="138" width="268" height="50" rx="8" fill={C.greenSoft} />
      {line(158, 'CGST @ 9%', '₹5,760', { vc: C.green, vw: 750 })}
      {line(178, 'SGST @ 9%', '₹5,760', { vc: C.green, vw: 750 })}
      <line x1="86" x2="334" y1="198" y2="198" stroke={C.line} />
      {line(224, 'Total', '₹75,520', { s: 14, w: 800, c: C.ink, vs: 18, vw: 800, vc: C.blue })}
      <T x={86} y={250} s={9.5} c={C.muted} fontStyle="italic">
        Seventy-Five Thousand Five Hundred Twenty Rupees Only
      </T>
      <Float x={290} y={10}>
        <rect width="116" height="34" rx="10" fill="#fff" filter="url(#ill-tax-sh2)" />
        <T x={14} y={15} s={8} w={750} c={C.muted} letterSpacing=".04em">
          HSN 9403
        </T>
        <T x={14} y={27} s={10} w={750}>
          Furniture · 18%
        </T>
      </Float>
      <Float x={14} y={262} delay={-2.5}>
        <rect width="168" height="40" rx="10" fill="#fff" filter="url(#ill-tax-sh2)" />
        <circle cx="20" cy="20" r="10" fill={C.orangeSoft} />
        <path d="M15 20h10m-3.5-3.5L25 20l-3.5 3.5" fill="none" stroke={C.orange} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <T x={38} y={17} s={8.5} c={C.muted}>
          Buyer in another state?
        </T>
        <T x={38} y={30} s={10} w={750}>
          IGST 18% instead
        </T>
      </Float>
    </svg>
  );
}

/** Ledger: what a customer owes, their bills by status, and a WhatsApp reminder. */
export function LedgerArt() {
  const bill = (y, no, sub, status, fill, color) => (
    <g>
      <T x={46} y={y} s={10.5} w={750}>
        {no}
      </T>
      <T x={46} y={y + 14} s={9} c={C.muted}>
        {sub}
      </T>
      <rect x={172} y={y - 11} width="68" height="20" rx="10" fill={fill} />
      <T x={206} y={y + 2.5} s={9} w={750} c={color} a="middle">
        {status}
      </T>
      <line x1="40" x2="248" y1={y + 24} y2={y + 24} stroke={C.line} />
    </g>
  );
  return (
    <svg className="ill ill-feature" viewBox="0 0 420 300" aria-hidden="true">
      <defs>
        <Shadow id="ill-led-sh" />
        <Shadow id="ill-led-sh2" dy={6} blur={8} o={0.15} />
      </defs>
      <rect x="24" y="18" width="240" height="266" rx="16" fill="#fff" filter="url(#ill-led-sh)" />
      <circle cx="56" cy="52" r="16" fill={C.orangeSoft} />
      <T x={56} y={57} s={13} w={800} c={C.orange} a="middle">
        R
      </T>
      <T x={82} y={49} s={12} w={750}>
        Rao Constructions
      </T>
      <T x={82} y={64} s={9.5} c={C.muted}>
        Customer · 3 bills
      </T>
      <rect x="40" y="82" width="208" height="52" rx="10" fill={C.greenSoft} />
      <T x={54} y={102} s={9} w={750} c={C.green} letterSpacing=".04em">
        I&apos;LL GET
      </T>
      <T x={54} y={124} s={18} w={800} c={C.green}>
        ₹18,400
      </T>
      <path d="M200 120l10-12 8 6 12-16" fill="none" stroke={C.green} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity=".5" />
      {bill(162, 'INV-00042', '12 Dec · ₹75,520', 'Paid', C.greenSoft, C.green)}
      {bill(206, 'INV-00047', '14 Dec · ₹20,000', 'Part-paid', C.orangeSoft, C.orange)}
      {bill(250, 'INV-00051', '16 Dec · ₹8,400', 'Due', C.redSoft, C.red)}
      <Float x={252} y={176} delay={-1.5}>
        <path d="M12 0h138a12 12 0 0 1 12 12v60a12 12 0 0 1-12 12H24l-14 12V82A12 12 0 0 1 0 72V12A12 12 0 0 1 12 0z" fill="#e7fbe9" stroke="#b9ecc4" filter="url(#ill-led-sh2)" />
        <circle cx="22" cy="20" r="9" fill={C.wa} />
        <Ico name="chat" x={16} y={14} size={12} c="#fff" sw={2.4} />
        <T x={37} y={24} s={9.5} w={750} c={C.green}>
          Payment reminder
        </T>
        <T x={14} y={46} s={10}>
          ₹8,400 is due on 20 Dec.
        </T>
        <T x={14} y={61} s={10}>
          Thank you!
        </T>
        <T x={150} y={76} s={8} c={C.muted} a="end">
          10:42 ✓✓
        </T>
      </Float>
    </svg>
  );
}

/** Offline: a laptop and a phone, no Wi-Fi needed, the data locked on the device. */
export function OfflineArt() {
  return (
    <svg className="ill ill-feature" viewBox="0 0 420 300" aria-hidden="true">
      <defs>
        <Shadow id="ill-off-sh" />
        <Shadow id="ill-off-sh2" dy={6} blur={8} o={0.15} />
      </defs>
      <rect x="46" y="46" width="230" height="150" rx="12" fill={C.dark} filter="url(#ill-off-sh)" />
      <rect x="54" y="54" width="214" height="134" rx="4" fill="#fff" />
      <rect x="54" y="54" width="46" height="134" fill={C.surface2} />
      <rect x="60" y="62" width="34" height="9" rx="4" fill={C.blue} />
      <Bar x={60} y={80} w={30} h={5} />
      <Bar x={60} y={92} w={26} h={5} />
      <Bar x={60} y={104} w={30} h={5} />
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <Bar x={110} y={70 + i * 14} w={92} h={5} />
          <Bar x={226} y={70 + i * 14} w={32} h={5} c={C.blueLine} />
        </g>
      ))}
      <path d="M30 196h262l-14 14H44z" fill="#cbd5e1" />
      <rect x="290" y="96" width="78" height="150" rx="13" fill={C.dark} filter="url(#ill-off-sh)" />
      <rect x="296" y="104" width="66" height="134" rx="7" fill="#fff" />
      <rect x="302" y="112" width="54" height="9" rx="4" fill={C.blue} />
      <rect x="302" y="128" width="25" height="22" rx="4" fill={C.blueSoft} />
      <rect x="331" y="128" width="25" height="22" rx="4" fill={C.greenSoft} />
      <Bar x={302} y={158} w={54} h={5} />
      <Bar x={302} y={170} w={40} h={5} />
      <Bar x={302} y={182} w={48} h={5} />
      <line x1="296" x2="362" y1="222" y2="222" stroke={C.line} />
      {/* The data stays here */}
      <path d="M161 112l30 11v22c0 19-13 33-30 39-17-6-30-20-30-39v-22z" fill={C.blue} />
      <rect x="150" y="142" width="22" height="18" rx="3" fill="#fff" />
      <path d="M155 142v-5a6 6 0 0 1 12 0v5" fill="none" stroke="#fff" strokeWidth="2.6" />
      <circle cx="161" cy="151" r="2.4" fill={C.blue} />
      <Float x={330} y={18}>
        <circle cx="30" cy="30" r="27" fill="#fff" filter="url(#ill-off-sh2)" />
        <path d="M16 27a20 20 0 0 1 28 0M20.5 32a13 13 0 0 1 19 0M25 37a6 6 0 0 1 10 0" fill="none" stroke={C.muted} strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="30" cy="42" r="2" fill={C.muted} />
        <path d="M17 17l26 30" stroke={C.red} strokeWidth="2.6" strokeLinecap="round" />
      </Float>
      <Float x={18} y={232} delay={-2.5}>
        <rect width="188" height="40" rx="12" fill="#fff" filter="url(#ill-off-sh2)" />
        <Tick x={22} y={20} r={10} />
        <T x={40} y={17} s={10.5} w={750}>
          Saved on this device
        </T>
        <T x={40} y={30} s={8.5} c={C.muted}>
          Back up to a file any time
        </T>
      </Float>
    </svg>
  );
}

/** Reports: sales chart, and the month's PDF, CSV and GST register on their way to the accountant. */
export function ReportsArt() {
  const bars = [42, 58, 50, 74, 66, 92];
  const file = (x, y, rot, label, color, soft) => (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <path d="M0 6a6 6 0 0 1 6-6h34l16 16v54a6 6 0 0 1-6 6H6a6 6 0 0 1-6-6z" fill="#fff" stroke={C.line} filter="url(#ill-rep-sh2)" />
      <path d="M40 0v10a6 6 0 0 0 6 6h10" fill={soft} stroke={C.line} />
      <rect x="6" y="46" width="44" height="18" rx="4" fill={soft} />
      <T x={28} y={59} s={9} w={800} c={color} a="middle">
        {label}
      </T>
      <Bar x={8} y={24} w={30} h={3.5} />
      <Bar x={8} y={32} w={38} h={3.5} />
    </g>
  );
  return (
    <svg className="ill ill-feature" viewBox="0 0 420 300" aria-hidden="true">
      <defs>
        <Shadow id="ill-rep-sh" />
        <Shadow id="ill-rep-sh2" dy={4} blur={5} o={0.12} />
      </defs>
      <rect x="28" y="30" width="236" height="190" rx="16" fill="#fff" filter="url(#ill-rep-sh)" />
      <T x={50} y={60} s={12} w={750}>
        Sales · last 6 months
      </T>
      <T x={50} y={78} s={18} w={800} c={C.blue}>
        ₹4,86,300
      </T>
      {bars.map((h, i) => (
        <rect key={i} x={54 + i * 34} y={196 - h} width="20" height={h} rx="4" fill={i === bars.length - 1 ? C.blue : C.blueLine} />
      ))}
      <line x1="46" x2="246" y1="197" y2="197" stroke={C.line} />
      {file(280, 34, -8, 'PDF', C.red, C.redSoft)}
      {file(346, 46, 7, 'CSV', C.green, C.greenSoft)}
      {file(304, 122, -3, 'GSTR', C.blue, C.blueSoft)}
      <path className="ill-dash" d="M334 206c0 22-6 32-16 40" fill="none" stroke={C.blue} strokeWidth="2" strokeDasharray="4 6" strokeLinecap="round" />
      <Float x={214} y={236} delay={-1.5}>
        <rect width="120" height="56" rx="12" fill="#fff" filter="url(#ill-rep-sh)" />
        <rect x="14" y="14" width="34" height="26" rx="4" fill={C.orangeSoft} stroke={C.orange} />
        <path d="M14 18l17 12 17-12" fill="none" stroke={C.orange} strokeWidth="1.8" strokeLinejoin="round" />
        <T x={56} y={26} s={10} w={750}>
          To your CA
        </T>
        <T x={56} y={40} s={8.5} c={C.muted}>
          December 2026
        </T>
      </Float>
    </svg>
  );
}

/* ------------------------------------------------------------------ documents */

/** A small paper with a coloured header: a document type at a glance. */
export function DocThumb({ tone = C.blue, kind = 'bill' }) {
  return (
    <svg className="doc-thumb" viewBox="0 0 64 84" aria-hidden="true">
      <rect x="1" y="1" width="62" height="82" rx="5" fill="#fff" stroke={C.line} />
      <path d="M1 6a5 5 0 0 1 5-5h52a5 5 0 0 1 5 5v10H1z" fill={tone} />
      <rect x="8" y="6" width="22" height="4" rx="2" fill="#fff" opacity=".9" />
      <Bar x={8} y={23} w={24} h={4} c={C.ink2} />
      <Bar x={8} y={31} w={36} h={3} />
      {kind === 'letter' ? (
        <>
          <Bar x={8} y={42} w={48} h={3} />
          <Bar x={8} y={49} w={44} h={3} />
          <Bar x={8} y={56} w={48} h={3} />
          <Bar x={8} y={63} w={30} h={3} />
        </>
      ) : kind === 'receipt' ? (
        <>
          <rect x="8" y="42" width="48" height="16" rx="3" fill={tone} opacity=".14" />
          <Bar x={13} y={48} w={26} h={4} c={tone} />
          <Bar x={8} y={65} w={30} h={3} />
        </>
      ) : (
        <>
          <rect x="8" y="40" width="48" height="5" rx="1" fill={tone} opacity=".16" />
          <Bar x={8} y={49} w={48} h={3} />
          <Bar x={8} y={55} w={48} h={3} />
          <Bar x={8} y={61} w={48} h={3} />
          <rect x="34" y="69" width="22" height="7" rx="2" fill={tone} opacity=".85" />
        </>
      )}
    </svg>
  );
}

/** A right arrow with moving dashes, between two documents. */
export function FlowArrow() {
  return (
    <svg className="flow-arrow" viewBox="0 0 44 16" aria-hidden="true">
      <path className="ill-dash" d="M2 8h34" stroke={C.blueLine} strokeWidth="2" strokeDasharray="4 5" strokeLinecap="round" />
      <path d="M32 3l6 5-6 5" fill="none" stroke={C.blue} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** The lines from "what you add" into DocGen ("in") and from DocGen to "what you get" ("out"). */
export function Connector({ dir = 'in' }) {
  const paths =
    dir === 'in'
      ? ['M0 50C34 50 26 150 60 150', 'M0 150H60', 'M0 250C34 250 26 150 60 150']
      : ['M0 150C34 150 26 50 60 50', 'M0 150H60', 'M0 150C34 150 26 250 60 250'];
  return (
    <svg className="explain-lines" viewBox="0 0 60 300" preserveAspectRatio="none" aria-hidden="true">
      {paths.map((d) => (
        <g key={d}>
          <path d={d} fill="none" stroke={C.blueSoft} strokeWidth="6" vectorEffect="non-scaling-stroke" />
          <path className="ill-dash" d={d} fill="none" stroke={C.blue} strokeWidth="2" strokeDasharray="4 7" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </g>
      ))}
    </svg>
  );
}

/* ------------------------------------------------------------------ partner programme */

/**
 * The partnership in one picture: you share your link → businesses buy DocGen → your commission, paid monthly.
 * No amounts: the partner's percentage is agreed on approval.
 */
export function PartnerScene() {
  const shop = (y, icon, tone, soft, name, note) => (
    <g>
      <rect x="330" y={y} width="176" height="64" rx="12" fill="#fff" filter="url(#ill-pt-sh)" />
      <rect x="342" y={y + 12} width="40" height="40" rx="10" fill={soft} />
      <Ico name={icon} x={351} y={y + 21} size={22} c={tone} />
      <T x={392} y={y + 29} s={12} w={750}>
        {name}
      </T>
      <T x={392} y={y + 45} s={9.5} c={C.muted}>
        {note}
      </T>
      <Tick x={490} y={y + 32} r={8} />
    </g>
  );
  const badge = (x, y, n) => (
    <g>
      <circle cx={x} cy={y} r="11" fill={C.blue} stroke="#fff" strokeWidth="2.5" />
      <T x={x} y={y + 4} s={11} w={800} c="#fff" a="middle">
        {n}
      </T>
    </g>
  );
  const bars = [26, 34, 30, 46, 52, 64, 78];
  return (
    <svg className="ill ill-partner" viewBox="0 0 520 400" role="img" aria-label="You share your DocGen link, businesses buy DocGen and you earn a commission, paid monthly" data-testid="partner-illustration">
      <defs>
        <Shadow id="ill-pt-sh" dy={8} blur={10} o={0.12} />
        <linearGradient id="ill-pt-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={C.green} />
          <stop offset="1" stopColor="#34d399" />
        </linearGradient>
      </defs>

      {/* 1 → shops */}
      {['M232 92C282 92 284 52 330 52', 'M232 104C282 104 284 144 330 144', 'M232 116C278 116 270 236 330 236'].map((d) => (
        <path key={d} className="ill-dash" d={d} fill="none" stroke={C.blue} strokeWidth="2" strokeDasharray="4 6" strokeLinecap="round" />
      ))}
      {/* shops → 3 */}
      <path className="ill-dash" d="M418 270V318H274" fill="none" stroke={C.green} strokeWidth="2.2" strokeDasharray="4 6" strokeLinecap="round" />

      {/* you */}
      <rect x="20" y="24" width="212" height="164" rx="16" fill="#fff" filter="url(#ill-pt-sh)" />
      <circle cx="56" cy="62" r="20" fill={C.blueSoft} />
      <Ico name="user" x={45} y={51} size={22} />
      <T x={86} y={58} s={14} w={800}>
        You
      </T>
      <T x={86} y={75} s={10} c={C.muted}>
        DocGen Partner
      </T>
      <T x={36} y={106} s={9} w={700} c={C.muted} letterSpacing=".06em">
        YOUR LINK
      </T>
      <rect x="36" y="113" width="180" height="26" rx="8" fill={C.blueSoft} />
      <Ico name="link" x={44} y={119} size={14} />
      <T x={64} y={130} s={10} w={650} c={C.blue}>
        docgen.reyven.in/r/YOU123
      </T>
      <circle cx="50" cy="161" r="12" fill={C.wa} />
      <Ico name="chat" x={43} y={154} size={14} c="#fff" sw={2.1} />
      <circle cx="80" cy="161" r="12" fill={C.orangeSoft} />
      <Ico name="mail" x={73} y={154} size={14} c={C.orange} />
      <circle cx="110" cy="161" r="12" fill={C.blueSoft} />
      <Ico name="share" x={103} y={154} size={14} />
      <T x={130} y={165} s={10.5} w={650} c={C.ink2}>
        Share anywhere
      </T>

      {shop(20, 'box', C.orange, C.orangeSoft, 'Kirana store', 'Bought DocGen')}
      {shop(112, 'chart', C.blue, C.blueSoft, 'CA office', 'Bought DocGen')}
      {shop(204, 'phone', C.purple, '#f1eafd', 'Mobile shop', 'Renewed this year')}

      {/* your commission */}
      <rect x="20" y="226" width="254" height="156" rx="16" fill="#fff" filter="url(#ill-pt-sh)" />
      <circle cx="50" cy="256" r="15" fill={C.greenSoft} />
      <Ico name="rupee" x={41} y={247} size={18} c={C.green} />
      <T x={74} y={252} s={12.5} w={800}>
        Your commission
      </T>
      <T x={74} y={267} s={9.5} c={C.muted}>
        Sales and renewals · last 30 days
      </T>
      {bars.map((h, i) => (
        <rect key={i} x={40 + i * 30} y={350 - h} width="18" height={h} rx="4" fill={i === bars.length - 1 ? 'url(#ill-pt-g)' : C.greenSoft} />
      ))}
      <line x1="36" y1="351" x2="258" y2="351" stroke={C.line} strokeWidth="1.5" />
      <Tick x={44} y={367} r={7} />
      <T x={58} y={371} s={10} w={650} c={C.ink2}>
        Paid monthly · bank or UPI
      </T>

      {/* coins on the way */}
      <Float x={418} y={296} delay={-2}>
        <circle r="13" fill="#fbbf24" stroke="#f59e0b" strokeWidth="2" />
        <T x={0} y={4.5} s={13} w={800} c="#92400e" a="middle">
          ₹
        </T>
      </Float>
      <Float x={340} y={318} delay={-0.5}>
        <circle r="13" fill="#fbbf24" stroke="#f59e0b" strokeWidth="2" />
        <T x={0} y={4.5} s={13} w={800} c="#92400e" a="middle">
          ₹
        </T>
      </Float>

      {badge(282, 70, 1)}
      {badge(316, 98, 2)}
      {badge(300, 318, 3)}
    </svg>
  );
}

/**
 * reyven.in, the company behind DocGen, with what it makes (as in the app's own reyven.in ads): drawn for the blue
 * partner band, so the lines and labels are white.
 */
export function ReyvenPartnerArt() {
  const chip = (x, y, w, icon, label) => (
    <g>
      <rect x={x - w / 2} y={y - 15} width={w} height="30" rx="15" fill="#fff" />
      <Ico name={icon} x={x - w / 2 + 10} y={y - 8} size={16} />
      <T x={x - w / 2 + 32} y={y + 4} s={11.5} w={700} c={C.blue}>
        {label}
      </T>
    </g>
  );
  const spokes = ['M300 130L300 46', 'M300 130L392 92', 'M300 130L392 172', 'M300 130L300 214'];
  return (
    <svg className="ill ill-reyven" viewBox="0 0 470 260" role="img" aria-label="You and reyven.in, the company behind DocGen: billing software, POS billing, websites and custom software" data-testid="reyven-partner-art">
      {spokes.map((d) => (
        <path key={d} d={d} stroke="rgba(255,255,255,.55)" strokeWidth="2" strokeDasharray="3 5" strokeLinecap="round" />
      ))}
      <path className="ill-dash" d="M104 130H252" stroke="#fff" strokeWidth="2.4" strokeDasharray="5 7" strokeLinecap="round" />

      <circle cx="70" cy="130" r="40" fill="rgba(255,255,255,.14)" />
      <circle cx="70" cy="130" r="32" fill="#fff" />
      <Ico name="user" x={57} y={117} size={26} />
      <T x={70} y={192} s={13} w={750} c="#fff" a="middle">
        You
      </T>

      <Float x={178} y={130}>
        <circle r="20" fill="#fbbf24" stroke="#fff" strokeWidth="3" />
        <Ico name="link" x={-9} y={-9} size={18} c="#92400e" sw={2.2} />
      </Float>

      <circle cx="300" cy="130" r="54" fill="rgba(255,255,255,.14)" />
      <circle cx="300" cy="130" r="45" fill="#fff" />
      <T x={300} y={135} s={15} w={800} c={C.blue} a="middle">
        reyven.in
      </T>

      {chip(300, 32, 112, 'file', 'DocGen')}
      {chip(404, 92, 116, 'card', 'POS billing')}
      {chip(404, 172, 104, 'globe', 'Websites')}
      {chip(300, 228, 150, 'settings', 'Custom software')}
    </svg>
  );
}
