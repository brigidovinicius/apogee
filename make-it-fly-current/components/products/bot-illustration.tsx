// The three shapes and eye marks match the agents in the conversation selector.
const tones = [
  ["#adfff0","#2fdfbe","#019983","#006b79"],
  ["#d7bdff","#a280ff","#8150ec","#5230b7"],
  ["#ffd1ed","#ff83bf","#f03491","#b8256d"],
];

function Star({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return <path transform={`translate(${x} ${y}) scale(${size})`} fill="#fff4c4" d="M0-12Q1-1 10 0 1 1 0 12-1 1-10 0-1-1 0-12Z" />;
}

function Agent({ index }: { index: number }) {
  const fill = `url(#body-${index})`;
  const shape = index === 0 ? <circle r="61"/> : index === 1
    ? <rect x="-51" y="-51" width="102" height="102" rx="24"/>
    : <path d="M-21-48C-15-71 16-71 21-48C42-62 66-36 52-17C76-9 73 19 53 23C62 45 40 64 20 51C10 71-16 70-22 49C-46 62-65 39-52 19C-73 9-72-18-50-22C-62-44-39-61-21-48Z"/>;
  return (
    <g>
      <g fill={tones[index][3]} transform="translate(1 5)">{shape}</g>
      <g fill={fill} stroke={tones[index][0]} strokeOpacity=".32" strokeWidth="1.5">{shape}</g>
      <g fill="white">
        {[-10,12].map(x=><rect key={x} x={x-6} y="-14" width="12" height="30" rx="6"/>)}
        <ellipse cx="-24" cy="-34" rx="11" ry="4" transform="rotate(-22 -24 -34)" opacity=".42"/>
      </g>
    </g>
  );
}

function Apps() {
  return <>
    <path d="M58 106C85 190 235 195 308 87" stroke="#bcdcff" strokeWidth="2" strokeDasharray="4 7" fill="none" strokeLinecap="round"/>
    <g transform="translate(177 99) rotate(-10)">
      <path d="M-67 2C-67-93 67-93 67 2" fill="none" stroke="#b0c5ff" strokeWidth="9"/>
      <Agent index={0}/>
      {[-1,1].map(i=><g key={i} transform={`scale(${i} 1)`}>
        <rect x="53" y="-13" rx="11" width="22" height="50" fill="#11284d"/>
        <rect x="58" y="-12" rx="9" width="19" height="44" fill="url(#ice-0)"/>
        <rect x="71" y="1" rx="3" width="5" height="15" fill="#7495df"/>
      </g>)}
      <path d="M66 30Q64 51 27 47" fill="none" stroke="#102341" strokeWidth="5"/>
      <rect x="13" y="40" width="27" height="13" rx="7" fill="#102341"/>
    </g>
    <g transform="translate(58 108) rotate(-16)">
      <path d="M0 39L-22 9A28 28 0 1 1 22 9Z" fill="#ba2849" transform="translate(1 4)"/>
      <path d="M0 39L-22 9A28 28 0 1 1 22 9Z" fill="url(#red-0)"/>
      <circle cy="-8" r="12" fill="#fff7eb"/>
      <path d="M-20-15Q-16-25-6-28" fill="none" stroke="#ffc6b7" strokeWidth="4" strokeLinecap="round"/>
    </g>
    <g transform="translate(294 66) rotate(17)">
      <circle cy="-23" r="6" fill="#ffc460"/>
      <circle cy="19" r="9" fill="#ff993d"/>
      <path d="M-27 12C-15 5-30-21 0-21S15 5 27 12Q33 21 24 21H-24Q-33 21-27 12" fill="url(#sun-0)"/>
      <path d="M-12-2Q-11-11-6-12" fill="none" stroke="#fff6b5" strokeWidth="5" strokeLinecap="round"/>
      <path d="M-39-5Q-39-20-26-30M39-5Q39-20 26-30" stroke="#ffdf86" strokeWidth="3" fill="none" strokeLinecap="round"/>
    </g>
    <Star x={88} y={39}/><Star x={262} y={142} size={1.2}/>
  </>;
}

function Meetings({ when }: { when: string }) {
  const angles: Record<string,number> = {"9h30":180, "9h45":270, "10h":0};
  const minute = angles[when] ?? 0;
  return <>
    <g transform="translate(208 98) rotate(8)">
      <rect x="-84" y="-60" width="168" height="137" rx="18" fill="#7894cc"/>
      <rect x="-84" y="-64" width="168" height="136" rx="18" fill="#d0e3ff"/>
      <rect x="-84" y="-67" width="168" height="134" rx="18" fill="url(#ice-1)"/>
      <path d="M-84-30V-49Q-84-67-66-67H66Q84-67 84-49V-30Z" fill="url(#red-1)"/>
      {[-50,50].map(x=><g key={x} transform={`translate(${x} -54)`}>
        <circle r="8" fill="#93243f"/><rect x="-5" y="-26" width="10" height="30" rx="5" fill="url(#ice-1)"/>
      </g>)}
      <text textAnchor="middle" x="0" y="14" fill="#132e65" fontFamily="Inter,Arial,sans-serif" fontSize="37" fontWeight="700" letterSpacing="-1.2">{when}</text>
      <rect x="-51" y="30" width="102" height="11" rx="5.5" fill="#a2edda"/>
    </g>
    <g transform="translate(102 119) rotate(-14)"><Agent index={1}/></g>
    <g transform="translate(287 142) rotate(5)" strokeLinecap="round">
      <circle r="41" cy="4" fill="#c07022"/><circle r="41" fill="url(#sun-1)"/>
      <circle r="32" fill="#fffdf2" stroke="#f2aa37" strokeWidth="2"/>
      {[0,90,180,270].map(i=><path key={i} d="M0-27v3" transform={`rotate(${i})`} stroke="#7181a4" strokeWidth="3"/>)}
      <path d="M0 0V-17" stroke="#122955" strokeWidth="5" transform={`rotate(${when==="10h"?300:270+minute/12})`}/>
      <path d="M0 0V-22" stroke="#132e65" strokeWidth="3" transform={`rotate(${minute})`}/>
      <circle r="4" fill="#fa6656"/>
    </g>
    <Star x={89} y={33} size={1.15}/><Star x={325} y={77}/><Star x={35} y={128} size={.65}/>
  </>;
}

function Messages() {
  return <>
    <g transform="translate(172 116) rotate(-7)">
      <path d="M-92-32L-14-84Q0-94 14-84L92-32V53Q92 65 79 65H-79Q-92 65-92 53Z" fill="#f0872d"/>
      <path d="M-92-32L-14-84Q0-94 14-84L92-32L0 29Z" fill="#db6723"/>
      <rect x="-70" y="-52" rx="9" width="140" height="96" fill="url(#ice-2)" transform="rotate(10)"/>
      <g transform="translate(-5 -41) rotate(18) scale(.94)"><Agent index={2}/></g>
      <path d="M-92-32L0 20 92-32V50Q92 62 79 62H-79Q-92 62-92 50Z" fill="url(#sun-2)"/>
      <path d="M-88 59L-9 9Q0 3 9 9L88 59Q85 62 79 62H-79Q-86 62-88 59Z" fill="url(#fold-2)"/>
      <path d="M-81 55L-9 9Q0 3 9 9L81 55" fill="none" stroke="#fff2a6" strokeWidth="2"/>
      <circle cy="22" r="16" fill="#ed691d"/><circle cy="20" r="16" fill="url(#red-2)"/>
      <path d="M0 9Q1 19 10 20 1 21 0 31-1 21-10 20-1 19 0 9" fill="#fff6c9"/>
    </g>
    <g transform="translate(278 57) rotate(12)">
      <path d="M-36-28H22A28 28 0 0 1 22 28H-8L-30 43-26 28H-30A28 28 0 0 1-30-28Z" fill="url(#ice-2)"/>
      {[-23,-4,15].map(x=><circle key={x} cx={x} r="5.6" fill="#3062ca"/>)}
    </g>
    <Star x={62} y={50} size={1.2}/><Star x={300} y={145}/><Star x={43} y={147} size={.65}/>
  </>;
}

export function BotIllustration({ index, when = "" }: { index: 0 | 1 | 2; when?: string }) {
  const [a,b,c,d]=tones[index];
  return <svg viewBox="0 0 360 205" aria-hidden="true" focusable="false" width="360" height="205">
    <defs>
      <radialGradient id={`body-${index}`} cx=".3" cy=".16" r=".88">
        <stop stopColor={a}/><stop offset=".37" stopColor={b}/><stop offset=".87" stopColor={c}/><stop offset="1" stopColor={d}/>
      </radialGradient>
      {Object.entries({ice:["#fff","#eff5ff","#b3cdf8"],sun:["#fff498","#ffcd41","#f79324"],red:["#ff9b75","#ff5955","#e63556"],fold:["#ffefa3","#ffd342","#ffae20"]}).map(([id,colors])=>
        <linearGradient key={id} id={id+"-"+index} x1=".2" y1="0" x2=".7" y2="1">
          <stop stopColor={colors[0]}/><stop offset=".6" stopColor={colors[1]}/><stop offset="1" stopColor={colors[2]}/>
        </linearGradient>)}
    </defs>
    <ellipse cx="180" cy="187" rx="94" ry="8" fill="#04163e" opacity=".35"/>
    <ellipse cx="180" cy="98" rx="156" ry="65" stroke="#96c8ff" opacity=".32" fill="none" transform={`rotate(${index===1 ? 13:-14} 180 98)`}/>
    {index===0 ? <Apps/> : index===1 ? <Meetings when={when}/> : <Messages/>}
  </svg>;
}
