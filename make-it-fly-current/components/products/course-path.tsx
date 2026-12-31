import type { Product } from "@/content/products";
import styles from "./course-path.module.css";

type Module = Product["contents"][number];

function Scene({ module }: { module: Module }) {
  const id = module.insight;
  const panel = `url(#${id}-panel)`;
  const accent = `url(#${id}-accent)`;
  const setup = id === "module_setup";
  const install = id === "module_agents";
  const colors = install ? ["#a6ffea", "#13bfa9", "#03766e"] :
    setup ? ["#e6cbff", "#9561f7", "#5739bc"] : ["#ffc8e5", "#ff659b", "#aa285d"];
  return (
    <svg viewBox="0 0 220 144" width="220" height="144" focusable="false" aria-hidden="true">
      <defs>
        <linearGradient id={id+"-panel"} x2=".18" y2="1">
          <stop stopColor="white"/><stop offset=".64" stopColor="#eff5ff"/><stop offset="1" stopColor="#c3d5ff"/>
        </linearGradient>
        <radialGradient id={id+"-accent"} cx=".32" cy=".15" r=".92">
          <stop stopColor={colors[0]}/><stop offset=".58" stopColor={colors[1]}/><stop offset="1" stopColor={colors[2]}/>
        </radialGradient>
        <radialGradient id={id+"-shade"}>
          <stop stopColor="#1b337e" stopOpacity=".23"/><stop offset="1" stopColor="#1b337e" stopOpacity="0"/>
        </radialGradient>
      </defs>
      <ellipse cx="110" cy="129" rx="83" ry="10" fill={`url(#${id}-shade)`}/>
      <g fill="#304bd4">
        <path d="M37 23q1 11 11 12-10 1-11 12-1-11-11-12 10-1 11-12"/>
        <path d="M185 40q1 7 7 8-6 1-7 8-1-7-7-8 6-1 7-8" fill="#f0ac28"/>
        <circle cx="57" cy="17" r="2.5" fill="#97a6ed"/>
      </g>
      {install ? <>
        <g transform="rotate(-8 110 70)">
          <rect x="54" y="26" width="116" height="89" rx="18" fill="#687dd0"/>
          <rect x="54" y="21" width="116" height="89" rx="18" fill={panel} stroke="#a8baef"/>
          <path d="M55 43h114" stroke="#c4d4fb"/>
          {[69,78,87].map(x => <circle key={x} cx={x} cy="33" r="2.6" fill="#819aeb"/>)}
          <circle cx="112" cy="75" r="25" fill={accent}/>
          <path d="M106 72v7m12-7v7" stroke="white" strokeWidth="6" strokeLinecap="round"/>
          <path d="M94 67q4-8 13-10" stroke="white" strokeOpacity=".55" strokeWidth="3" strokeLinecap="round"/>
        </g>
        <g transform="rotate(8 157 97)">
          <circle cx="157" cy="100" r="26" fill="#182a91"/>
          <circle cx="157" cy="97" r="26" fill="#354bea" stroke="#819aff"/>
          <path d="M157 82v20m-9-9 9 9 9-9m-21 17h24" fill="none" stroke="white" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>
        </g>
      </> : setup ? <>
        <g transform="rotate(7 110 72)">
          <rect x="52" y="28" width="117" height="91" rx="19" fill="#7288dc"/>
          <rect x="52" y="23" width="117" height="91" rx="19" fill={panel} stroke="#a8baef"/>
          {[94,137,111].map((x,i) => <g key={x} transform={`translate(0 ${45+i*24})`}>
            <path d="M70 0h81" stroke="#b4c6f2" strokeWidth="7" strokeLinecap="round"/>
            <path d={`M70 0H${x}`} stroke="#425be0" strokeWidth="7" strokeLinecap="round"/>
            <circle cx={x} cy="2" r="10" fill="#697cc5"/>
            <circle cx={x} r="10" fill={accent} stroke="#fcfaff" strokeWidth="2"/>
          </g>)}
        </g>
        <g transform="translate(160 102) rotate(-9)">
          <circle r="23" cy="2" fill="#d68a18"/><circle r="23" fill="#ffce55"/>
          <circle r="17.5" fill="#fffdf6"/>
          <path d="M0-11V0H11" stroke="#183371" strokeLinecap="round" strokeWidth="3.5" fill="none"/>
          <circle r="2.7" fill="#fb684b"/>
        </g>
      </> : <>
        <g transform="rotate(-9 108 71)">
          <path d="M71 28h69a22 22 0 0 1 22 22v32a22 22 0 0 1-22 22H93l-25 16 3-16a22 22 0 0 1-22-22V50a22 22 0 0 1 22-22Z" fill="#7c92da"/>
          <path d="M71 23h69a22 22 0 0 1 22 22v32a22 22 0 0 1-22 22H93l-25 16 3-16a22 22 0 0 1-22-22V45a22 22 0 0 1 22-22Z" fill={panel} stroke="#a8baef"/>
          <path d="M72 46h53M72 61h65M72 76h32" stroke="#596ce1" strokeWidth="6" strokeLinecap="round"/>
        </g>
        <g transform="translate(149 92) rotate(8)">
          <circle r="31" cy="3" fill="#a22558"/><circle r="31" fill={accent}/>
          <path d="m-14 0 10 10 19-22" fill="none" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="7"/>
        </g>
      </>}
    </svg>
  );
}

export function CoursePath({ modules }: { modules: Module[] }) {
  return (
    <ol className={styles.path} role="list">
      {modules.map((module, index) => (
        <li key={module.title}>
          <div className={styles.art}>
            <Scene module={module} />
            {index < modules.length - 1 && (
              <svg className={styles.connector} viewBox="0 0 180 40" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="M4 30Q88-13 174 28" strokeDasharray="3 7"/>
                <path d="m166 18 9 11-14 1" strokeLinejoin="round"/>
              </svg>
            )}
          </div>
          <h3><span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>{module.title}</h3>
          <p>{module.items.join(" ")}</p>
          {module.example && <p className={styles.example}>“{module.example}”</p>}
        </li>
      ))}
    </ol>
  );
}
