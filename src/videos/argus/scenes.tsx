import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { ReactNode } from "react";
import { C, FONT_DISPLAY, FONT_MONO, rgba } from "./theme";
import {
  Backdrop,
  CornerFrame,
  Counter,
  Eye,
  Fade,
  GithubIcon,
  InstagramIcon,
  Kicker,
  ModuleIcon,
  Pill,
  Rise,
  Rule,
  Scanlines,
  Terminal,
  TopHud,
  Typing,
} from "./ui";

const clamp = {
  extrapolateLeft: "clamp" as const,
  extrapolateRight: "clamp" as const,
};

const fadeOut = (frame: number, from: number, to: number) =>
  interpolate(frame, [from, to], [1, 0], clamp);

/* ------------------------------------------------------------------ */
/* 01 — Açılış                                                         */
/* ------------------------------------------------------------------ */

export const IntroScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const open = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: { damping: 24, mass: 1.3, stiffness: 46 },
    durationInFrames: 54,
  });
  const push = interpolate(frame, [0, 210], [1, 1.045], clamp);
  const endFade = interpolate(frame, [188, 210], [0, 1], clamp);

  return (
    <AbsoluteFill>
      <Backdrop glow="green" glowY={44}>
        <TopHud scene="INTRO / 00" right="SYS.ONLINE" />
        <CornerFrame />

        <AbsoluteFill
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            scale: push,
          }}
        >
          <Eye
            size={700}
            open={open}
            glow={1}
            spin={0.28}
            pulse={Math.max(0, Math.sin((frame - 70) / 16)) * 0.35}
            style={{ marginTop: -30 }}
          />

          <div style={{ marginTop: -112, textAlign: "center" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                fontFamily: FONT_DISPLAY,
                fontWeight: 700,
                fontSize: 186,
                lineHeight: 1,
                letterSpacing: 10,
                color: C.white,
                textShadow: `0 0 60px ${rgba(C.green, 0.18)}`,
              }}
            >
              {"ARGUS".split("").map((letter, index) => (
                <Rise key={letter + index} delay={38 + index * 5} distance={54}>
                  {letter}
                </Rise>
              ))}
              <Rise
                delay={68}
                distance={0}
                style={{ alignSelf: "flex-end", marginBottom: 28 }}
              >
                <span
                  style={{
                    display: "block",
                    width: 52,
                    height: 11,
                    backgroundColor: C.green,
                    marginLeft: 12,
                    opacity: Math.floor(frame / 10) % 2 === 0 ? 1 : 0.22,
                  }}
                />
              </Rise>
            </div>

            <Fade delay={96} duration={34}>
              <div
                style={{
                  marginTop: 18,
                  fontFamily: FONT_MONO,
                  fontSize: 21,
                  letterSpacing: 7,
                  textTransform: "uppercase",
                  color: C.ink2,
                }}
              >
                Bir hedef. <span style={{ color: C.green }}>Yüz göz.</span>
              </div>
            </Fade>

            <Fade delay={126} duration={30}>
              <div
                style={{
                  marginTop: 16,
                  fontFamily: FONT_MONO,
                  fontSize: 13,
                  letterSpacing: 3.4,
                  textTransform: "uppercase",
                  color: C.muted,
                }}
              >
                OSINT · Accounts · WebScan · Proxies · SysRecon
              </div>
            </Fade>

            <Rise delay={146} distance={18} style={{ marginTop: 38 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
                <Rule width={190} delay={152} color={rgba(C.green, 0.55)} thickness={1} />
                <span
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 12,
                    letterSpacing: 3,
                    color: C.muted,
                  }}
                >
                  ALL-IN-ONE RECON & GATHERING UNIFIED SUITE
                </span>
                <Rule width={190} delay={152} color={rgba(C.green, 0.55)} thickness={1} />
              </div>
            </Rise>
          </div>
        </AbsoluteFill>

        <Fade delay={148} duration={30} style={{ position: "absolute", left: 92, bottom: 150 }}>
          <div style={{ display: "flex", gap: 54, fontFamily: FONT_MONO }}>
            {[
              { value: 8, label: "MODÜL" },
              { value: 107, label: "HESAP SİTESİ" },
              { value: 282, label: "DİZİN" },
              { value: 176, label: "TEST" },
            ].map((item, index) => (
              <div key={item.label}>
                <div style={{ fontSize: 30, color: C.ink, fontWeight: 500 }}>
                  <Counter to={item.value} start={154 + index * 4} duration={30} />
                </div>
                <div style={{ fontSize: 10, letterSpacing: 2.4, color: C.muted, marginTop: 4 }}>
                  {item.label}
                </div>
              </div>
            ))}
          </div>
        </Fade>

        <Fade delay={152} duration={30} style={{ position: "absolute", right: 92, bottom: 156 }}>
          <div
            style={{
              fontFamily: FONT_MONO,
              fontSize: 11,
              letterSpacing: 2.6,
              color: C.muted,
              textAlign: "right",
              lineHeight: 1.8,
            }}
          >
            <div style={{ color: C.green }}>● KAYIT / NVR</div>
            <div>1920 × 1080 · 30 FPS</div>
          </div>
        </Fade>
      </Backdrop>
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: endFade, pointerEvents: "none" }} />
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* 02 — Problem → tek komut                                            */
/* ------------------------------------------------------------------ */

const TOOLS: Array<{ label: string; x: number; y: number; rotate: number }> = [
  { label: "whois", x: 262, y: 424, rotate: -7 },
  { label: "dig", x: 706, y: 384, rotate: 4 },
  { label: "nmap", x: 1064, y: 344, rotate: -3 },
  { label: "ffuf", x: 1448, y: 304, rotate: 6 },
  { label: "nuclei", x: 1690, y: 430, rotate: -5 },
  { label: "sherlock", x: 300, y: 624, rotate: 5 },
  { label: "jq", x: 762, y: 566, rotate: -4 },
  { label: "curl", x: 1122, y: 608, rotate: 3 },
  { label: "httpx", x: 1554, y: 654, rotate: -6 },
  { label: "amass", x: 432, y: 834, rotate: 2 },
  { label: "sqlmap", x: 980, y: 798, rotate: -5 },
  { label: "theHarvester", x: 1470, y: 834, rotate: 4 },
];

const TOOL_LINKS: Array<[number, number]> = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [0, 5],
  [5, 6],
  [6, 2],
  [6, 7],
  [7, 8],
  [8, 4],
  [5, 9],
  [9, 10],
  [10, 7],
  [10, 11],
  [11, 8],
  [3, 9],
];

export const ProblemScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const collapse = spring({
    frame: Math.max(0, frame - 96),
    fps,
    config: { damping: 200, mass: 1, stiffness: 55 },
    durationInFrames: 38,
  });
  const phaseA = fadeOut(frame, 96, 116);
  const headline = interpolate(frame, [0, 26], [0, 1], {
    ...clamp,
    easing: Easing.out(Easing.cubic),
  });
  const progress = interpolate(frame, [168, 178], [0, 1], clamp);

  return (
    <AbsoluteFill>
      <Backdrop glow="green" glowY={30}>
        <TopHud scene="PROBLEM / 01" right="FRAGMENTED" />
        <CornerFrame />

        <div style={{ position: "absolute", inset: 0, opacity: phaseA }}>
          <div style={{ position: "absolute", left: 108, top: 122, opacity: headline }}>
            <Kicker index="01" label="DURUM" />
            <div
              style={{
                marginTop: 18,
                fontFamily: FONT_DISPLAY,
                fontSize: 92,
                fontWeight: 600,
                letterSpacing: -2,
                color: C.ink,
              }}
            >
              Dağınık araçlar.
            </div>
            <Rule
              width={710}
              delay={42}
              duration={24}
              color={C.red}
              thickness={3}
              style={{ position: "absolute", left: -2, top: 92, rotate: "-1.2deg" }}
            />
            <div
              style={{
                marginTop: 14,
                fontFamily: FONT_MONO,
                fontSize: 18,
                letterSpacing: 1,
                color: C.muted,
              }}
            >
              Kopuk çıktılar. Tekrarlanan işler. Kaybolan raporlar.
            </div>
          </div>

          <svg
            width="100%"
            height="100%"
            viewBox="0 0 1920 1080"
            style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
          >
            {TOOL_LINKS.map(([a, b], index) => {
              const start = TOOLS[a];
              const end = TOOLS[b];
              return (
                <line
                  key={index}
                  x1={start.x}
                  y1={start.y}
                  x2={end.x}
                  y2={end.y}
                  stroke={rgba(C.green, 0.16)}
                  strokeWidth="1"
                  strokeDasharray="4 9"
                  strokeDashoffset={-frame * 1.6}
                />
              );
            })}
          </svg>

          {TOOLS.map((tool, index) => {
            const appear = interpolate(frame, [8 + index * 3, 26 + index * 3], [0, 1], clamp);
            const left = tool.x + (960 - tool.x) * collapse;
            const top = tool.y + (516 - tool.y) * collapse;
            return (
              <div
                key={tool.label}
                style={{
                  position: "absolute",
                  left,
                  top,
                  opacity: appear * (1 - collapse),
                  translate: "-50% -50%",
                  rotate: `${tool.rotate}deg`,
                  scale: `${1 - collapse * 0.7}`,
                  border: `1px solid ${rgba(C.green, 0.26)}`,
                  backgroundColor: rgba(C.panel, 0.82),
                  padding: "13px 20px",
                  fontFamily: FONT_MONO,
                  fontSize: 20,
                  color: C.ink2,
                  boxShadow: `0 14px 38px ${rgba("#000", 0.3)}`,
                  whiteSpace: "nowrap",
                }}
              >
                <span style={{ color: C.green, marginRight: 10 }}>·</span>
                {tool.label}
              </div>
            );
          })}
        </div>

        <AbsoluteFill style={{ opacity: 1 - phaseA, pointerEvents: "none" }}>
          <div
            style={{
              position: "absolute",
              top: 148,
              left: 0,
              right: 0,
              textAlign: "center",
            }}
          >
            <Rise delay={118} distance={30}>
              <div
                style={{
                  fontFamily: FONT_DISPLAY,
                  fontSize: 72,
                  fontWeight: 600,
                  letterSpacing: -1.5,
                  color: C.ink,
                }}
              >
                Tek komut. <span style={{ color: C.green }}>Tek çıktı.</span>
              </div>
            </Rise>
            <Rise delay={128} distance={20}>
              <div
                style={{
                  marginTop: 12,
                  fontFamily: FONT_MONO,
                  fontSize: 14,
                  letterSpacing: 3,
                  textTransform: "uppercase",
                  color: C.muted,
                }}
              >
                Sekiz modül · tek arayüz · otomasyona hazır
              </div>
            </Rise>
          </div>

          <Rise
            delay={116}
            distance={50}
            style={{
              position: "absolute",
              left: 400,
              top: 350,
              width: 1120,
            }}
          >
            <Terminal title="argus@recon: ~" width={1120} height={340} active>
              <div style={{ padding: "38px 42px" }}>
                <div
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 25,
                    lineHeight: 1.7,
                    color: C.ink,
                    whiteSpace: "nowrap",
                  }}
                >
                  <span style={{ color: C.green }}>argus@recon</span>
                  <span style={{ color: C.faint }}>:</span>
                  <span style={{ color: C.cyan }}>~</span>
                  <span style={{ color: C.muted }}>$ </span>
                  <Typing
                    text="argus --scan domain --target example.com --json"
                    start={124}
                    cps={40}
                  />
                </div>
                <Fade delay={160} duration={18}>
                  <div
                    style={{
                      marginTop: 24,
                      display: "flex",
                      alignItems: "center",
                      gap: 16,
                      fontFamily: FONT_MONO,
                      fontSize: 15,
                      color: C.muted,
                    }}
                  >
                    <Pill color={C.green} filled>
                      enter ↵
                    </Pill>
                    <span>hedef tipi otomatik algılanır</span>
                    <span style={{ color: C.faint }}>·</span>
                    <span>JSON + Markdown çıktı</span>
                  </div>
                </Fade>
                <Fade delay={166} duration={16}>
                  <div
                    style={{
                      marginTop: 26,
                      fontFamily: FONT_MONO,
                      fontSize: 15,
                      letterSpacing: 1.2,
                      color: C.green,
                    }}
                  >
                    › tarama başlatılıyor
                    <span style={{ opacity: Math.floor(frame / 8) % 2 === 0 ? 1 : 0.2 }}>
                      {" "}
                      ...
                    </span>
                  </div>
                </Fade>
                <Fade delay={168} duration={10}>
                  <div style={{ marginTop: 22 }}>
                    <div style={{ display: "flex", gap: 5 }}>
                      {Array.from({ length: 30 }, (_, index) => (
                        <div
                          key={index}
                          style={{
                            height: 4,
                            flex: 1,
                            backgroundColor:
                              index / 30 < progress ? C.green : rgba(C.ink, 0.12),
                            opacity: index / 30 < progress ? 1 : 0.55,
                          }}
                        />
                      ))}
                    </div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        marginTop: 10,
                        fontFamily: FONT_MONO,
                        fontSize: 11,
                        letterSpacing: 1.4,
                        color: C.muted,
                      }}
                    >
                      <span>DNS · WHOIS · TLS · SUBDOMAIN</span>
                      <span style={{ color: C.green }}>{Math.round(progress * 100)}%</span>
                    </div>
                  </div>
                </Fade>
              </div>
            </Terminal>
          </Rise>
        </AbsoluteFill>
      </Backdrop>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* 03 — Domain taraması                                                */
/* ------------------------------------------------------------------ */

const TermRow: React.FC<{
  delay: number;
  tag?: string;
  label: string;
  value?: string;
  status?: string;
  color?: string;
  indent?: number;
  size?: number;
}> = ({ delay, tag, label, value, status, color = C.green, indent = 0, size = 19 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: { damping: 200, mass: 0.5, stiffness: 150 },
    durationInFrames: 16,
  });

  return (
    <div
      style={{
        display: "flex",
        alignItems: "baseline",
        gap: 10,
        paddingLeft: indent,
        opacity: p,
        translate: `${(1 - p) * -12}px 0px`,
        fontFamily: FONT_MONO,
        fontSize: size,
        lineHeight: 1.58,
        whiteSpace: "nowrap",
      }}
    >
      <span style={{ color: C.green }}>✓</span>
      {tag ? <span style={{ color: C.ink, minWidth: 62 }}>[{tag}]</span> : null}
      <span style={{ color: tag ? C.ink2 : C.muted, minWidth: tag ? 190 : 82 }}>{label}</span>
      <span
        style={{
          flex: 1,
          borderBottom: `1px dotted ${rgba(C.ink, 0.13)}`,
          translate: "0 -4px",
          minWidth: 28,
        }}
      />
      {status ? (
        <span style={{ color, letterSpacing: 1.1, textTransform: "uppercase" }}>{status}</span>
      ) : null}
      {value ? <span style={{ color: C.ink2 }}>{value}</span> : null}
    </div>
  );
};

const HudTile: React.FC<{
  label: string;
  value: number;
  start: number;
  color?: string;
}> = ({ label, value, start, color = C.green }) => (
  <div
    style={{
      border: `1px solid ${rgba(C.green, 0.13)}`,
      backgroundColor: rgba(C.ink, 0.025),
      padding: "16px 18px",
    }}
  >
    <div style={{ fontFamily: FONT_MONO, fontSize: 10, letterSpacing: 2.2, color: C.muted }}>
      {label}
    </div>
    <div style={{ marginTop: 7, fontFamily: FONT_MONO, fontSize: 30, color }}>
      <Counter to={value} start={start} duration={26} />
    </div>
  </div>
);

const Gauge: React.FC<{ start: number }> = ({ start }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [start, start + 42], [0, 1], {
    ...clamp,
    easing: Easing.out(Easing.cubic),
  });
  const circumference = 2 * Math.PI * 58;
  const percent = Math.round(p * 100);

  return (
    <div style={{ position: "relative", width: 152, height: 152 }}>
      <svg width="152" height="152" viewBox="0 0 152 152">
        <circle cx="76" cy="76" r="58" fill="none" stroke={rgba(C.ink, 0.1)} strokeWidth="9" />
        <circle
          cx="76"
          cy="76"
          r="58"
          fill="none"
          stroke={C.green}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - p)}
          transform="rotate(-90 76 76)"
          style={{ filter: `drop-shadow(0 0 8px ${rgba(C.green, 0.55)})` }}
        />
      </svg>
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: FONT_MONO,
        }}
      >
        <div style={{ fontSize: 32, color: C.ink }}>{percent}%</div>
        <div style={{ fontSize: 9, letterSpacing: 2, color: C.muted, marginTop: 3 }}>
          GÜVEN
        </div>
      </div>
    </div>
  );
};

export const DomainScene: React.FC = () => {
  const frame = useCurrentFrame();
  const done = frame >= 196;
  const statusColor = done ? C.green : C.amber;

  return (
    <AbsoluteFill>
      <Backdrop glow="cyan" glowY={38}>
        <TopHud scene="DOMAIN / 02" right={done ? "COMPLETE" : "SCANNING"} />
        <CornerFrame />

        <Rise delay={4} distance={24} style={{ position: "absolute", left: 80, top: 126 }}>
          <Terminal title="argus@recon: ~/scan" width={1150} height={812}>
            <div style={{ padding: "26px 32px 22px" }}>
              <div
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 21,
                  lineHeight: 1.6,
                  color: C.ink,
                  whiteSpace: "nowrap",
                }}
              >
                <span style={{ color: C.green }}>argus@recon</span>
                <span style={{ color: C.faint }}>:</span>
                <span style={{ color: C.cyan }}>~</span>
                <span style={{ color: C.muted }}>$ </span>
                <Typing
                  text="argus --scan domain --target example.com --json"
                  start={8}
                  cps={90}
                />
              </div>

              <div style={{ height: 10 }} />

              <TermRow delay={28} tag="01" label="DNS" status="14 kayıt" />
              <TermRow delay={36} label="A" value="93.184.216.34" indent={34} size={17} />
              <TermRow
                delay={42}
                label="AAAA"
                value="2606:2800:220:1:248:1893:25c8:1946"
                indent={34}
                size={17}
              />
              <TermRow delay={48} label="MX" value="0 . (null MX)" indent={34} size={17} />
              <TermRow delay={54} label="NS" value="a.iana-servers.net" indent={34} size={17} />
              <TermRow delay={60} label="TXT" value="v=spf1 -all" indent={34} size={17} />

              <div style={{ height: 6 }} />

              <TermRow delay={72} tag="02" label="WHOIS / RDAP" status="ok" />
              <TermRow
                delay={80}
                label="registrar"
                value="IANA · reserved domain"
                indent={34}
                size={17}
              />

              <div style={{ height: 6 }} />

              <TermRow delay={92} tag="03" label="HTTP / TLS" status="200 OK" />
              <TermRow
                delay={100}
                label="server"
                value="Apache · TLS 1.3 · 214 gün"
                indent={34}
                size={17}
              />

              <div style={{ height: 6 }} />

              <TermRow delay={112} tag="04" label="CRT.SH" status="42 subdomain" />
              <TermRow delay={124} tag="05" label="WELL-KNOWN" status="6 yol" />

              <div style={{ height: 16 }} />

              <Rise delay={142} distance={12}>
                <div
                  style={{
                    border: `1px solid ${rgba(C.green, 0.2)}`,
                    backgroundColor: rgba(C.green, 0.045),
                    padding: "13px 18px",
                    fontFamily: FONT_MONO,
                    fontSize: 16,
                    lineHeight: 1.75,
                    color: C.ink2,
                  }}
                >
                  <span style={{ color: C.muted }}>{"{"} </span>
                  <span style={{ color: C.cyan }}>&quot;status&quot;</span>
                  <span style={{ color: C.muted }}>: </span>
                  <span style={{ color: C.green }}>&quot;ok&quot;</span>
                  <span style={{ color: C.muted }}>, </span>
                  <span style={{ color: C.cyan }}>&quot;modules&quot;</span>
                  <span style={{ color: C.muted }}>: </span>
                  <span style={{ color: C.violet }}>5</span>
                  <span style={{ color: C.muted }}>, </span>
                  <span style={{ color: C.cyan }}>&quot;findings&quot;</span>
                  <span style={{ color: C.muted }}>: </span>
                  <span style={{ color: C.violet }}>63</span>
                  <span style={{ color: C.muted }}> {"}"}</span>
                </div>
              </Rise>

              <Fade delay={198} duration={16}>
                <div
                  style={{
                    marginTop: 14,
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    fontFamily: FONT_MONO,
                    fontSize: 14,
                    letterSpacing: 0.8,
                    color: C.green,
                  }}
                >
                  <span
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: 4,
                      backgroundColor: C.green,
                      boxShadow: `0 0 12px ${C.greenGlow}`,
                    }}
                  />
                  RAPOR KAYDEDİLDİ · reports/20261211_142233_domain.json
                </div>
              </Fade>
            </div>
          </Terminal>
        </Rise>

        <Rise delay={10} distance={30} style={{ position: "absolute", left: 1270, top: 126 }}>
          <div
            style={{
              width: 570,
              height: 812,
              border: `1px solid ${rgba(C.green, 0.18)}`,
              backgroundColor: rgba(C.panel, 0.86),
              padding: "30px 30px 26px",
              boxShadow: `0 30px 90px ${rgba("#000", 0.4)}`,
            }}
          >
            <div style={{ fontFamily: FONT_MONO, fontSize: 10, letterSpacing: 2.6, color: C.muted }}>
              HEDEF / TARGET
            </div>
            <div style={{ marginTop: 8, fontSize: 38, fontWeight: 600, letterSpacing: -0.8 }}>
              example.com
            </div>
            <div style={{ marginTop: 14, display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Pill color={C.green} filled>
                domain
              </Pill>
              <Pill color={statusColor} filled>
                {done ? "tamamlandı" : "taranıyor"}
              </Pill>
            </div>

            <div
              style={{
                marginTop: 24,
                borderTop: `1px solid ${C.line}`,
                paddingTop: 18,
                fontFamily: FONT_MONO,
                fontSize: 13,
                color: C.muted,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span>IP</span>
                <span style={{ color: C.ink2 }}>93.184.216.34</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 9 }}>
                <span>THREAD</span>
                <span style={{ color: C.ink2 }}>24</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 9 }}>
                <span>SÜRE</span>
                <span style={{ color: C.ink2 }}>3.8 sn</span>
              </div>
            </div>

            <div
              style={{
                marginTop: 22,
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 10,
              }}
            >
              <HudTile label="DNS KAYIT" value={14} start={60} />
              <HudTile label="SUBDOMAIN" value={42} start={84} />
              <HudTile label="AÇIK PORT" value={3} start={108} />
              <HudTile label="HEADER" value={9} start={132} />
            </div>

            <div
              style={{
                marginTop: 26,
                display: "flex",
                alignItems: "center",
                gap: 24,
              }}
            >
              <Gauge start={150} />
              <div style={{ flex: 1 }}>
                <div
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 10,
                    letterSpacing: 2.4,
                    color: C.muted,
                  }}
                >
                  MODÜL DURUMU
                </div>
                {["DNS", "WHOIS", "HTTP / TLS", "CRT.SH", "WELL-KNOWN"].map((item, index) => (
                  <Fade key={item} delay={158 + index * 5} duration={10}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 9,
                        marginTop: 9,
                        fontFamily: FONT_MONO,
                        fontSize: 12,
                        color: C.ink2,
                      }}
                    >
                      <span style={{ color: C.green }}>✓</span>
                      {item}
                    </div>
                  </Fade>
                ))}
              </div>
            </div>

            <Fade delay={214} duration={16}>
              <div
                style={{
                  marginTop: 24,
                  border: `1px solid ${rgba(C.green, 0.22)}`,
                  backgroundColor: rgba(C.green, 0.06),
                  padding: "12px 14px",
                  fontFamily: FONT_MONO,
                  fontSize: 11,
                  letterSpacing: 1.4,
                  color: C.green,
                  textAlign: "center",
                }}
              >
                JSON + MARKDOWN · OTOMATİK KAYIT
              </div>
            </Fade>
          </div>
        </Rise>
      </Backdrop>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* 04 — Modüller                                                       */
/* ------------------------------------------------------------------ */

type ModuleItem = {
  id: string;
  name: string;
  desc: string;
  metric: string;
  icon: "osint" | "accounts" | "webscan" | "utils" | "proxies" | "sysrecon" | "settings" | "kali";
  accent: string;
};

const MODULES: ModuleItem[] = [
  {
    id: "01",
    name: "OSINT",
    desc: "Domain, IP, telefon, e-posta, kişi ve dork taramaları.",
    metric: "8 TARAMA",
    icon: "osint",
    accent: C.green,
  },
  {
    id: "02",
    name: "ACCOUNTS",
    desc: "107 yerleşik sitede hesap keşfi, toplu tarama, HIBP.",
    metric: "107 SİTE",
    icon: "accounts",
    accent: C.cyan,
  },
  {
    id: "03",
    name: "WEBSCAN",
    desc: "Fingerprint, header, TLS, path, port ve subdomain.",
    metric: "282 DİZİN",
    icon: "webscan",
    accent: C.amber,
  },
  {
    id: "04",
    name: "UTILS",
    desc: "Kodek, hash, JWT, IOC, EXIF, CIDR ve zincir işlemleri.",
    metric: "24+ ARAÇ",
    icon: "utils",
    accent: C.violet,
  },
  {
    id: "05",
    name: "PROXIES",
    desc: "HTTP, SOCKS4 ve SOCKS5 havuzu; sağlık testi ve rotasyon.",
    metric: "FAIL-CLOSED",
    icon: "proxies",
    accent: C.green,
  },
  {
    id: "06",
    name: "SYSRECON",
    desc: "Arayüz, rota, komşu, port, firewall ve süreç keşfi.",
    metric: "10 KOMUT",
    icon: "sysrecon",
    accent: C.cyan,
  },
  {
    id: "07",
    name: "SETTINGS",
    desc: "Dil, thread, timeout, API anahtarları ve arama geçmişi.",
    metric: "4 API",
    icon: "settings",
    accent: C.amber,
  },
  {
    id: "08",
    name: "KALI",
    desc: "Nmap, nuclei, ffuf, sqlmap ve 12 araç daha — tek menüde.",
    metric: "16 ARAÇ",
    icon: "kali",
    accent: C.violet,
  },
];

const ModuleCard: React.FC<{ item: ModuleItem; index: number }> = ({ item, index }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const delay = 14 + index * 6;
  const p = spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: { damping: 200, mass: 0.8, stiffness: 100 },
    durationInFrames: 34,
  });
  const sheen = interpolate(frame, [delay + 8, delay + 44], [-70, 150], clamp);

  return (
    <div
      style={{
        position: "relative",
        width: 398,
        height: 246,
        border: `1px solid ${rgba(C.green, 0.18)}`,
        background: `linear-gradient(150deg, ${rgba(C.panel2, 0.98)}, ${rgba(
          C.bg2,
          0.98,
        )})`,
        padding: "22px 24px",
        overflow: "hidden",
        opacity: p,
        translate: `0px ${(1 - p) * 34}px`,
        scale: `${0.96 + p * 0.04}`,
        boxShadow: `0 20px 54px ${rgba("#000", 0.28)}`,
      }}
    >
      <div
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          left: 0,
          width: 120,
          background: `linear-gradient(100deg, transparent, ${rgba(C.white, 0.055)}, transparent)`,
          translate: `${sheen}% 0`,
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: 58,
          height: 2,
          backgroundColor: item.accent,
          opacity: 0.8,
        }}
      />
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: 11,
            letterSpacing: 2,
            color: C.muted,
          }}
        >
          {item.id}
        </span>
        <ModuleIcon name={item.icon} size={30} color={item.accent} />
      </div>
      <div
        style={{
          marginTop: 18,
          fontFamily: FONT_DISPLAY,
          fontSize: 25,
          fontWeight: 600,
          letterSpacing: 1.5,
          color: C.ink,
        }}
      >
        {item.name}
      </div>
      <div
        style={{
          marginTop: 8,
          fontFamily: FONT_DISPLAY,
          fontSize: 15.5,
          lineHeight: 1.45,
          color: C.muted,
          maxWidth: 330,
        }}
      >
        {item.desc}
      </div>
      <div
        style={{
          position: "absolute",
          left: 24,
          right: 24,
          bottom: 18,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          fontFamily: FONT_MONO,
          fontSize: 10.5,
          letterSpacing: 1.8,
          color: item.accent,
        }}
      >
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span
            style={{
              width: 5,
              height: 5,
              borderRadius: 3,
              backgroundColor: item.accent,
            }}
          />
          {item.metric}
        </span>
        <span style={{ color: C.faint }}>→</span>
      </div>
    </div>
  );
};

const STRIP = [
  { value: 107, label: "HESAP SİTESİ" },
  { value: 89, label: "HASSAS YOL" },
  { value: 282, label: "DİZİN" },
  { value: 204, label: "SUBDOMAIN" },
  { value: 112, label: "PORT" },
  { value: 122, label: "ÜLKE KODU" },
];

export const ModulesScene: React.FC = () => {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill>
      <Backdrop glow="green" glowY={26}>
        <TopHud scene="MODULES / 03" right="8/8 ONLINE" />
        <CornerFrame />

        <div
          style={{
            position: "absolute",
            top: 92,
            left: 124,
          }}
        >
          <Kicker index="02" label="MODÜLLER" />
          <div
            style={{
              marginTop: 16,
              fontFamily: FONT_DISPLAY,
              fontSize: 56,
              fontWeight: 600,
              letterSpacing: -1.4,
              color: C.ink,
            }}
          >
            Sekiz modül. <span style={{ color: C.green }}>Tek konsol.</span>
          </div>
          <div
            style={{
              marginTop: 10,
              fontFamily: FONT_MONO,
              fontSize: 14,
              letterSpacing: 1.4,
              color: C.muted,
            }}
          >
            OSINT'ten Kali cephaneliğine — aynı terminal, aynı çıktı dili.
          </div>
        </div>

        <div
          style={{
            position: "absolute",
            right: 96,
            top: 40,
            fontFamily: FONT_DISPLAY,
            fontSize: 250,
            fontWeight: 700,
            lineHeight: 1,
            letterSpacing: -12,
            color: "transparent",
            WebkitTextStroke: `1px ${rgba(C.green, 0.13)}`,
            opacity: 0.8,
          }}
        >
          08
        </div>

        <div
          style={{
            position: "absolute",
            left: 124,
            top: 292,
            display: "grid",
            gridTemplateColumns: "repeat(4, 398px)",
            gap: 24,
          }}
        >
          {MODULES.map((item, index) => (
            <ModuleCard key={item.id} item={item} index={index} />
          ))}
        </div>

        <Rise delay={70} distance={18} style={{ position: "absolute", left: 124, top: 842 }}>
          <div
            style={{
              width: 1664,
              height: 86,
              borderTop: `1px solid ${C.line}`,
              borderBottom: `1px solid ${C.line}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "0 10px",
            }}
          >
            {STRIP.map((item, index) => (
              <div key={item.label} style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
                <span
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 32,
                    color: index % 2 === 0 ? C.green : C.ink,
                  }}
                >
                  <Counter to={item.value} start={74 + index * 3} duration={28} />
                </span>
                <span
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 9.5,
                    letterSpacing: 2,
                    color: C.muted,
                  }}
                >
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </Rise>

        <div style={{ position: "absolute", left: 0, right: 0, bottom: 34 }}>
          <div
            style={{
              margin: "0 auto",
              width: 220,
              height: 1,
              backgroundColor: rgba(C.green, 0.22),
              opacity: 0.5 + Math.sin(frame / 12) * 0.3,
            }}
          />
        </div>
      </Backdrop>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* 05 — Proxy / fail-closed                                            */
/* ------------------------------------------------------------------ */

const PROXY_NODES = [
  { x: 478, y: 80, label: "P1" },
  { x: 478, y: 220, label: "P2" },
  { x: 478, y: 360, label: "P3" },
  { x: 478, y: 500, label: "P4" },
  { x: 478, y: 640, label: "P5" },
];

export const ProxyScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const dead = frame >= 96;
  const live = dead ? 0 : frame >= 78 ? 1 : frame >= 60 ? 2 : 3;
  const stamp = spring({
    frame: Math.max(0, frame - 102),
    fps,
    config: { damping: 15, mass: 0.9, stiffness: 90 },
    durationInFrames: 26,
  });
  const cycle = Math.max(0, frame - 24) % 36;
  const phase = cycle / 36;
  const packetOn = frame > 24 && !dead;
  const activeProxy = Math.floor(Math.max(0, frame - 24) / 36) % PROXY_NODES.length;
  const node = PROXY_NODES[activeProxy];
  const client = { x: 86, y: 360 };
  const target = { x: 972, y: 360 };
  const packetX =
    phase < 0.5
      ? client.x + (node.x - client.x) * (phase * 2)
      : node.x + (target.x - node.x) * ((phase - 0.5) * 2);
  const packetY =
    phase < 0.5 ? client.y + (node.y - client.y) * (phase * 2) : node.y + (target.y - node.y) * ((phase - 0.5) * 2);

  return (
    <AbsoluteFill>
      <Backdrop glow={dead ? "red" : "green"} glowY={52}>
        <TopHud scene="PROXY / 04" right={dead ? "BLOCKED" : `${live}/5 LIVE`} />
        <CornerFrame />

        <div style={{ position: "absolute", left: 96, top: 118, width: 610 }}>
          <Kicker index="04" label="PROXY MANAGER" />
          <div
            style={{
              marginTop: 18,
              fontFamily: FONT_DISPLAY,
              fontSize: 72,
              fontWeight: 600,
              lineHeight: 1.02,
              letterSpacing: -2,
              color: C.ink,
            }}
          >
            Sessiz çıkış
            <br />
            <span style={{ color: C.green }}>yok.</span>
          </div>
          <div
            style={{
              marginTop: 22,
              fontFamily: FONT_DISPLAY,
              fontSize: 20,
              lineHeight: 1.5,
              color: C.muted,
              maxWidth: 560,
            }}
          >
            Proxy modu açıkken canlı proxy yoksa ARGUS isteği durdurur. Trafik sessizce
            doğrudan internete kaçmaz.
          </div>

          <div style={{ marginTop: 28, display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Pill color={C.green} filled>
              round-robin
            </Pill>
            <Pill color={C.cyan}>random</Pill>
            <Pill color={C.amber}>fastest</Pill>
          </div>

          <div
            style={{
              marginTop: 28,
              border: `1px solid ${rgba(C.green, 0.18)}`,
              backgroundColor: rgba(C.panel, 0.88),
              padding: "18px 20px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontFamily: FONT_MONO,
                fontSize: 10,
                letterSpacing: 2,
                color: C.muted,
              }}
            >
              <span>AKTİF PROXY</span>
              <span style={{ color: C.green }}>CREDENTIAL MASKED</span>
            </div>
            <div
              style={{
                marginTop: 10,
                fontFamily: FONT_MONO,
                fontSize: 17,
                color: C.ink,
                letterSpacing: 0.4,
              }}
            >
              socks5://user:<span style={{ color: C.amber }}>***</span>@10.0.0.7:1080
            </div>
          </div>

          <div style={{ marginTop: 24, display: "flex", flexDirection: "column", gap: 11 }}>
            {[
              "HTTP / HTTPS · CONNECT tünelleme",
              "Native SOCKS4 / SOCKS5 (PySocks gerekmez)",
              "Sağlık testi · otomatik rotasyon · ölü temizliği",
            ].map((line, index) => (
              <Fade key={line} delay={40 + index * 7} duration={16}>
                <div
                  style={{
                    display: "flex",
                    gap: 10,
                    alignItems: "center",
                    fontFamily: FONT_MONO,
                    fontSize: 13,
                    color: C.ink2,
                  }}
                >
                  <span style={{ color: C.green }}>✓</span>
                  {line}
                </div>
              </Fade>
            ))}
          </div>
        </div>

        <div
          style={{
            position: "absolute",
            left: 748,
            top: 118,
            width: 1076,
            height: 840,
            border: `1px solid ${rgba(C.green, 0.16)}`,
            backgroundColor: rgba(C.panel, 0.72),
            overflow: "hidden",
          }}
        >
          <div
            style={{
              padding: "20px 24px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderBottom: `1px solid ${C.line}`,
              fontFamily: FONT_MONO,
              fontSize: 11,
              letterSpacing: 2,
              color: C.muted,
            }}
          >
            <span>PROXY HAVUZU / TOPOLOJİ</span>
            <span style={{ color: dead ? C.red : C.green }}>
              {dead ? "0 CANLI · İSTEK DURDU" : `${live} CANLI · ROTASYON`}
            </span>
          </div>

          <svg width="1076" height="750" viewBox="0 0 1076 750" style={{ display: "block" }}>
            <rect width="1076" height="750" fill="transparent" />
            {Array.from({ length: 19 }, (_, index) => (
              <line
                key={`v-${index}`}
                x1={index * 60}
                y1="0"
                x2={index * 60}
                y2="750"
                stroke={rgba(C.ink, 0.035)}
                strokeWidth="1"
              />
            ))}
            {Array.from({ length: 13 }, (_, index) => (
              <line
                key={`h-${index}`}
                x1="0"
                y1={index * 60}
                x2="1076"
                y2={index * 60}
                stroke={rgba(C.ink, 0.035)}
                strokeWidth="1"
              />
            ))}

            {PROXY_NODES.map((proxy, index) => {
              const isDead = dead || index >= live;
              const lineColor = isDead ? rgba(C.red, 0.18) : rgba(C.green, 0.24);
              return (
                <g key={proxy.label}>
                  <line
                    x1={client.x}
                    y1={client.y}
                    x2={proxy.x}
                    y2={proxy.y}
                    stroke={lineColor}
                    strokeWidth="1.4"
                    strokeDasharray={isDead ? "3 7" : "6 6"}
                  />
                  <line
                    x1={proxy.x}
                    y1={proxy.y}
                    x2={target.x}
                    y2={target.y}
                    stroke={lineColor}
                    strokeWidth="1.4"
                    strokeDasharray={isDead ? "3 7" : "6 6"}
                  />
                </g>
              );
            })}

            <circle cx={client.x} cy={client.y} r="38" fill={rgba(C.green, 0.08)} stroke={C.green} strokeWidth="1.4" />
            <text
              x={client.x}
              y={client.y + 5}
              textAnchor="middle"
              fill={C.ink}
              fontFamily="IBM Plex Mono"
              fontSize="13"
              letterSpacing="1"
            >
              CLI
            </text>
            <text
              x={client.x}
              y={client.y + 62}
              textAnchor="middle"
              fill={C.muted}
              fontFamily="IBM Plex Mono"
              fontSize="10"
              letterSpacing="1.5"
            >
              İSTEK
            </text>

            <circle cx={target.x} cy={target.y} r="38" fill={rgba(C.cyan, 0.08)} stroke={C.cyan} strokeWidth="1.4" />
            <text
              x={target.x}
              y={target.y + 5}
              textAnchor="middle"
              fill={C.ink}
              fontFamily="IBM Plex Mono"
              fontSize="13"
              letterSpacing="1"
            >
              HEDEF
            </text>

            {PROXY_NODES.map((proxy, index) => {
              const isDead = dead || index >= live;
              const isActive = !dead && index === activeProxy;
              return (
                <g key={proxy.label}>
                  {isActive ? (
                    <circle
                      cx={proxy.x}
                      cy={proxy.y}
                      r="40"
                      fill="none"
                      stroke={rgba(C.green, 0.35)}
                      strokeWidth="1"
                    />
                  ) : null}
                  <circle
                    cx={proxy.x}
                    cy={proxy.y}
                    r="26"
                    fill={rgba(isDead ? C.red : C.panel3, isDead ? 0.12 : 0.95)}
                    stroke={isDead ? C.red : isActive ? C.green : rgba(C.green, 0.45)}
                    strokeWidth={isActive ? 2 : 1.3}
                  />
                  <text
                    x={proxy.x}
                    y={proxy.y + 4}
                    textAnchor="middle"
                    fill={isDead ? C.red : C.ink}
                    fontFamily="IBM Plex Mono"
                    fontSize="11"
                    letterSpacing="1"
                  >
                    {proxy.label}
                  </text>
                  {isDead ? (
                    <text
                      x={proxy.x}
                      y={proxy.y + 50}
                      textAnchor="middle"
                      fill={C.red}
                      fontFamily="IBM Plex Mono"
                      fontSize="10"
                    >
                      ×
                    </text>
                  ) : null}
                </g>
              );
            })}

            {packetOn ? (
              <>
                <circle cx={packetX} cy={packetY} r="16" fill={rgba(C.green, 0.12)} />
                <circle cx={packetX} cy={packetY} r="5" fill={C.green} />
                <circle cx={packetX} cy={packetY} r="9" fill="none" stroke={rgba(C.green, 0.5)} />
              </>
            ) : null}

            {dead ? (
              <g>
                <line
                  x1={client.x + 44}
                  y1={client.y - 22}
                  x2={client.x + 82}
                  y2={client.y + 16}
                  stroke={C.red}
                  strokeWidth="3"
                />
                <line
                  x1={client.x + 82}
                  y1={client.y - 22}
                  x2={client.x + 44}
                  y2={client.y + 16}
                  stroke={C.red}
                  strokeWidth="3"
                />
              </g>
            ) : null}
          </svg>

          <div
            style={{
              position: "absolute",
              left: 36,
              bottom: 32,
              display: "flex",
              gap: 10,
            }}
          >
            <Pill color={dead ? C.red : C.green} filled>
              {dead ? "bağlantı yok" : "sağlıklı"}
            </Pill>
            <Pill color={C.muted}>pool 12 kayıt</Pill>
          </div>

          <div
            style={{
              position: "absolute",
              right: 34,
              bottom: 26,
              textAlign: "right",
              fontFamily: FONT_MONO,
              fontSize: 10,
              letterSpacing: 1.8,
              color: C.muted,
              lineHeight: 1.8,
            }}
          >
            <div>POLICY · {dead ? "N/A" : "ROUND-ROBIN"}</div>
            <div style={{ color: dead ? C.red : C.green }}>
              {dead ? "DOĞRUDAN BAĞLANTI YOK" : "ROTASYON AKTİF"}
            </div>
          </div>
        </div>

        <div
          style={{
            position: "absolute",
            left: 104,
            top: 786,
            opacity: stamp,
            scale: `${0.8 + stamp * 0.2}`,
            rotate: "-4deg",
            border: `3px solid ${C.red}`,
            backgroundColor: rgba(C.bg, 0.88),
            padding: "18px 26px",
            boxShadow: `0 0 0 8px ${rgba(C.red, 0.06)}, 0 20px 60px ${rgba("#000", 0.4)}`,
          }}
        >
          <div
            style={{
              fontFamily: FONT_MONO,
              fontSize: 48,
              fontWeight: 600,
              letterSpacing: 2,
              color: C.red,
              lineHeight: 1,
            }}
          >
            FAIL-CLOSED
          </div>
          <div
            style={{
              marginTop: 9,
              fontFamily: FONT_MONO,
              fontSize: 11,
              letterSpacing: 2.4,
              color: C.red,
              textAlign: "center",
            }}
          >
            İSTEK DURDURULDU · SESSİZ ÇIKIŞ YOK
          </div>
        </div>

        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: 1920,
            height: 1080,
            pointerEvents: "none",
            background: dead
              ? `radial-gradient(700px 500px at 76% 52%, ${rgba(C.red, 0.07)}, transparent 70%)`
              : undefined,
          }}
        />
        <Scanlines opacity={0.18} band={false} />
      </Backdrop>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* 06 — Kanıt / raporlar                                               */
/* ------------------------------------------------------------------ */

const FILE_ROWS: Array<{ name: string; depth: number; kind: "dir" | "json" | "md" | "html" | "log" | "cfg"; tag?: string }> = [
  { name: "reports/", depth: 0, kind: "dir" },
  { name: "20261211_142233_domain.json", depth: 1, kind: "json", tag: "JSON" },
  { name: "20261211_142233_domain.md", depth: 1, kind: "md", tag: "MD" },
  { name: "20261210_091877_username.json", depth: 1, kind: "json" },
  { name: "workspaces/", depth: 0, kind: "dir" },
  { name: "example.com/", depth: 1, kind: "dir" },
  { name: "pipeline_report.json", depth: 2, kind: "json", tag: "JSON" },
  { name: "pipeline_report.md", depth: 2, kind: "md", tag: "MD" },
  { name: "pipeline_report.html", depth: 2, kind: "html", tag: "HTML" },
  { name: "sites.json", depth: 0, kind: "json" },
  { name: "proxies.json", depth: 0, kind: "json" },
  { name: "settings.json", depth: 0, kind: "cfg" },
  { name: "argus.log", depth: 0, kind: "log", tag: "ROTATE" },
];

const FILE_COLORS: Record<(typeof FILE_ROWS)[number]["kind"], string> = {
  dir: C.cyan,
  json: C.green,
  md: C.amber,
  html: C.violet,
  log: C.muted,
  cfg: C.ink2,
};

const PIPELINE = ["crt.sh", "DNS", "Wayback", "JS", "Secrets", "Params"];

export const EvidenceScene: React.FC = () => {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill>
      <Backdrop glow="amber" glowY={30}>
        <TopHud scene="EVIDENCE / 05" right="PERSISTED" />
        <CornerFrame />

        <div style={{ position: "absolute", left: 96, top: 106 }}>
          <Kicker index="05" label="KANIT" color={C.amber} />
          <div
            style={{
              marginTop: 16,
              fontFamily: FONT_DISPLAY,
              fontSize: 58,
              fontWeight: 600,
              letterSpacing: -1.4,
              color: C.ink,
            }}
          >
            Her iz <span style={{ color: C.amber }}>kayıt altında.</span>
          </div>
          <div
            style={{
              marginTop: 10,
              fontFamily: FONT_MONO,
              fontSize: 14,
              letterSpacing: 1.2,
              color: C.muted,
            }}
          >
            Raporlar, hedefe özel workspace'ler ve maskelenmiş loglar.
          </div>
        </div>

        <Rise delay={18} distance={22} style={{ position: "absolute", left: 96, top: 278 }}>
          <div
            style={{
              width: 690,
              height: 672,
              border: `1px solid ${rgba(C.green, 0.18)}`,
              backgroundColor: rgba(C.panel, 0.9),
              padding: "24px 26px",
              boxShadow: `0 26px 70px ${rgba("#000", 0.35)}`,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontFamily: FONT_MONO,
                fontSize: 11,
                letterSpacing: 2,
                color: C.muted,
                paddingBottom: 18,
                borderBottom: `1px solid ${C.line}`,
              }}
            >
              <span>~/.argus</span>
              <span style={{ color: C.green }}>PROFIL</span>
            </div>

            {FILE_ROWS.map((row, index) => {
              const p = interpolate(frame, [26 + index * 5, 40 + index * 5], [0, 1], clamp);
              const color = FILE_COLORS[row.kind];
              return (
                <div
                  key={row.name}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    paddingLeft: row.depth * 28,
                    height: 40,
                    opacity: p,
                    translate: `${(1 - p) * -16}px 0`,
                    fontFamily: FONT_MONO,
                    fontSize: 15,
                    color: row.kind === "dir" ? C.ink : C.ink2,
                  }}
                >
                  <span style={{ color, width: 14 }}>
                    {row.kind === "dir" ? "▸" : "·"}
                  </span>
                  <span>{row.name}</span>
                  {row.tag ? (
                    <span
                      style={{
                        marginLeft: "auto",
                        fontSize: 9,
                        letterSpacing: 1.4,
                        color,
                        border: `1px solid ${rgba(color, 0.35)}`,
                        padding: "2px 6px",
                      }}
                    >
                      {row.tag}
                    </span>
                  ) : null}
                </div>
              );
            })}

            <div
              style={{
                marginTop: 18,
                paddingTop: 16,
                borderTop: `1px solid ${C.line}`,
                display: "flex",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              {["atomic write", "chmod 600", "redaction", "html.escape"].map((chip) => (
                <Pill key={chip} color={C.green}>
                  {chip}
                </Pill>
              ))}
            </div>
          </div>
        </Rise>

        <Rise delay={26} distance={22} style={{ position: "absolute", left: 826, top: 278 }}>
          <div
            style={{
              width: 998,
              height: 344,
              border: `1px solid ${rgba(C.amber, 0.22)}`,
              backgroundColor: rgba(C.panel, 0.9),
              padding: "22px 26px",
              boxShadow: `0 26px 70px ${rgba("#000", 0.35)}`,
              display: "flex",
              flexDirection: "column",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontFamily: FONT_MONO,
                fontSize: 11,
                letterSpacing: 2,
                color: C.muted,
              }}
            >
              <span>reports / domain.json</span>
              <span style={{ display: "flex", gap: 8 }}>
                <span style={{ color: C.green }}>JSON</span>
                <span style={{ color: C.amber }}>MD</span>
                <span style={{ color: C.violet }}>HTML</span>
              </span>
            </div>
            <div
              style={{
                marginTop: 16,
                fontFamily: FONT_MONO,
                fontSize: 16.5,
                lineHeight: 1.72,
                color: C.ink2,
                whiteSpace: "pre-wrap",
              }}
            >
              <div>
                <span style={{ color: C.muted }}>{"{"}</span>
              </div>
              {[
                ['"status"', '"ok"', C.green],
                ['"target"', '"example.com"', C.amber],
                ['"subdomains"', "42", C.violet],
                ['"tls"', '{ "issuer": "DigiCert", "days_left": 214 }', C.cyan],
                ['"report"', '"reports/20261211_142233_domain.json"', C.amber],
              ].map(([key, value, valueColor], index) => (
                <Fade key={String(key)} delay={54 + index * 6} duration={14}>
                  <div style={{ paddingLeft: 24 }}>
                    <span style={{ color: C.cyan }}>{key}</span>
                    <span style={{ color: C.muted }}>: </span>
                    <span style={{ color: String(valueColor) }}>{value}</span>
                    {index < 4 ? <span style={{ color: C.muted }}>,</span> : null}
                  </div>
                </Fade>
              ))}
              <div style={{ color: C.muted }}>{"}"}</div>
            </div>
            <div
              style={{
                marginTop: "auto",
                paddingTop: 14,
                borderTop: `1px solid ${C.line}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontFamily: FONT_MONO,
                fontSize: 10,
                letterSpacing: 1.6,
                color: C.muted,
              }}
            >
              <span>SHA-256 · 8f3a91c4…d2b7</span>
              <span style={{ color: C.green }}>ATOMİK YAZIM · DOĞRULANDI</span>
            </div>
          </div>
        </Rise>

        <Rise delay={36} distance={22} style={{ position: "absolute", left: 826, top: 646 }}>
          <div
            style={{
              width: 998,
              height: 304,
              border: `1px solid ${rgba(C.cyan, 0.2)}`,
              backgroundColor: rgba(C.panel, 0.9),
              padding: "22px 26px",
              boxShadow: `0 26px 70px ${rgba("#000", 0.35)}`,
              display: "flex",
              flexDirection: "column",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontFamily: FONT_MONO,
                fontSize: 11,
                letterSpacing: 2,
                color: C.muted,
              }}
            >
              <span>RECON PIPELINE</span>
              <span style={{ color: C.cyan }}>WAYBACK + JAVASCRIPT</span>
            </div>

            <div
              style={{
                marginTop: 38,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              {PIPELINE.map((step, index) => (
                <div key={step} style={{ display: "flex", alignItems: "center", flex: 1 }}>
                  <div
                    style={{
                      flex: 1,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <div
                      style={{
                        width: 56,
                        height: 56,
                        borderRadius: 28,
                        border: `1px solid ${rgba(
                          index === PIPELINE.length - 1 ? C.amber : C.green,
                          0.5,
                        )}`,
                        backgroundColor: rgba(
                          index === PIPELINE.length - 1 ? C.amber : C.green,
                          0.07,
                        ),
                        display: "grid",
                        placeItems: "center",
                        fontFamily: FONT_MONO,
                        fontSize: 10,
                        color: index === PIPELINE.length - 1 ? C.amber : C.green,
                        opacity: interpolate(frame, [50 + index * 7, 64 + index * 7], [0, 1], clamp),
                      }}
                    >
                      0{index + 1}
                    </div>
                    <div
                      style={{
                        fontFamily: FONT_MONO,
                        fontSize: 11,
                        letterSpacing: 1,
                        color: C.ink2,
                      }}
                    >
                      {step}
                    </div>
                  </div>
                  {index < PIPELINE.length - 1 ? (
                    <div
                      style={{
                        height: 1,
                        flex: 1,
                        backgroundColor: rgba(C.green, 0.2),
                        marginTop: -24,
                      }}
                    />
                  ) : null}
                </div>
              ))}
            </div>

            <div
              style={{
                marginTop: 26,
                display: "flex",
                justifyContent: "space-between",
                fontFamily: FONT_MONO,
                fontSize: 10,
                letterSpacing: 1.5,
                color: C.muted,
              }}
            >
              <span>200 ARŞİV URL</span>
              <span>30 JS DOSYASI</span>
              <span>AWS · JWT · API KEY</span>
              <span style={{ color: C.amber }}>XSS · SQLI · SSRF</span>
            </div>
            <div
              style={{
                marginTop: "auto",
                paddingTop: 12,
                borderTop: `1px solid ${C.line}`,
                display: "flex",
                justifyContent: "space-between",
                fontFamily: FONT_MONO,
                fontSize: 10,
                letterSpacing: 1.6,
                color: C.muted,
              }}
            >
              <span>HEDEF WORKSPACE · example.com</span>
              <span style={{ color: C.cyan }}>6 ADIM · OTOMATİK ZİNCİR</span>
            </div>
          </div>
        </Rise>

      </Backdrop>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* 07 — Kalite                                                         */
/* ------------------------------------------------------------------ */

const QUALITY_STATS = [
  { value: "0", label: "runtime dependency", note: "saf standart kütüphane", color: C.green },
  { value: "176", label: "test + 15 subtest", note: "pytest · tümü yeşil", color: C.cyan },
  { value: "92%", label: "core coverage", note: "eşik %85", color: C.amber },
  { value: "3×4", label: "OS × Python", note: "Win · Linux · macOS", color: C.violet },
];

const GATES = ["ruff", "mypy", "bandit", "pip-audit", "compileall"];

export const QualityScene: React.FC = () => {
  const frame = useCurrentFrame();
  const marquee = Array.from({ length: 22 }, (_, index) => index);

  return (
    <AbsoluteFill>
      <Backdrop glow="green" glowY={40}>
        <TopHud scene="QUALITY / 06" right="ALL GREEN" />
        <CornerFrame />

        <AbsoluteFill
          style={{
            opacity: 0.032,
            overflow: "hidden",
            maskImage:
              "radial-gradient(ellipse 58% 54% at 50% 46%, transparent 18%, black 84%)",
          }}
        >
          {marquee.map((index) => (
            <div
              key={index}
              style={{
                position: "absolute",
                left: index % 2 === 0 ? 60 : 1090,
                top: ((index * 64 - frame * 0.55) % 1200) - 80,
                fontFamily: FONT_MONO,
                fontSize: 20,
                letterSpacing: 3,
                color: index % 3 === 0 ? C.green : C.ink2,
                whiteSpace: "nowrap",
              }}
            >
              {index % 3 === 0
                ? "✓ ruff  ✓ mypy  ✓ bandit  ✓ pip-audit"
                : "POSIX 600 · ATOMIC WRITE · ZERO DEPENDENCY"}
            </div>
          ))}
        </AbsoluteFill>

        <div style={{ position: "absolute", left: 124, top: 96 }}>
          <Kicker index="06" label="KALİTE" />
          <div
            style={{
              marginTop: 14,
              fontFamily: FONT_DISPLAY,
              fontSize: 64,
              fontWeight: 600,
              letterSpacing: -1.6,
              color: C.ink,
            }}
          >
            Kanıtlanmış.
          </div>
          <div
            style={{
              marginTop: 8,
              fontFamily: FONT_MONO,
              fontSize: 13,
              letterSpacing: 2,
              color: C.muted,
            }}
          >
            TESLİMAT ÖNCESİ ÇALIŞTIRILAN KALİTE KAPILARI
          </div>
        </div>

        <div
          style={{
            position: "absolute",
            left: 124,
            top: 322,
            display: "flex",
            gap: 24,
          }}
        >
          {QUALITY_STATS.map((stat, index) => (
            <Rise key={stat.label} delay={12 + index * 8} distance={30}>
              <div
                style={{
                  width: 398,
                  height: 238,
                  border: `1px solid ${rgba(stat.color, 0.25)}`,
                  backgroundColor: rgba(C.panel, 0.9),
                  padding: "26px 28px",
                  position: "relative",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: 70,
                    height: 2,
                    backgroundColor: stat.color,
                  }}
                />
                <div
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 88,
                    fontWeight: 500,
                    letterSpacing: -4,
                    lineHeight: 1,
                    color: stat.color,
                  }}
                >
                  {stat.value}
                </div>
                <div
                  style={{
                    marginTop: 20,
                    fontFamily: FONT_MONO,
                    fontSize: 13,
                    letterSpacing: 1.6,
                    textTransform: "uppercase",
                    color: C.ink,
                  }}
                >
                  {stat.label}
                </div>
                <div
                  style={{
                    marginTop: 8,
                    fontFamily: FONT_MONO,
                    fontSize: 11,
                    color: C.muted,
                  }}
                >
                  {stat.note}
                </div>
              </div>
            </Rise>
          ))}
        </div>

        <Rise delay={58} distance={20} style={{ position: "absolute", left: 124, top: 618 }}>
          <div
            style={{
              width: 1664,
              height: 104,
              border: `1px solid ${rgba(C.green, 0.28)}`,
              backgroundColor: rgba(C.green, 0.055),
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "0 30px",
            }}
          >
            <div
              style={{
                fontFamily: FONT_MONO,
                fontSize: 15,
                letterSpacing: 2,
                color: C.green,
              }}
            >
              TÜM KALİTE KAPILARI YEŞİL
            </div>
            <div style={{ display: "flex", gap: 26 }}>
              {GATES.map((gate, index) => (
                <Fade key={gate} delay={68 + index * 4} duration={12}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      fontFamily: FONT_MONO,
                      fontSize: 13,
                      color: C.ink2,
                    }}
                  >
                    <span style={{ color: C.green }}>✓</span>
                    {gate}
                  </div>
                </Fade>
              ))}
            </div>
          </div>
        </Rise>

        <Rise delay={78} distance={24} style={{ position: "absolute", left: 124, top: 776 }}>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 28 }}>
            <div
              style={{
                fontFamily: FONT_DISPLAY,
                fontSize: 82,
                fontWeight: 600,
                letterSpacing: -2.5,
                lineHeight: 1,
                color: C.ink,
              }}
            >
              Üretime <span style={{ color: C.green }}>hazır.</span>
            </div>
            <div
              style={{
                marginBottom: 10,
                fontFamily: FONT_MONO,
                fontSize: 12,
                letterSpacing: 2.2,
                color: C.muted,
              }}
            >
              PIP-AUDIT · BUILD · WHEEL SMOKE TEST
            </div>
          </div>
        </Rise>

        <Fade
          delay={96}
          duration={20}
          style={{ position: "absolute", right: 124, bottom: 140 }}
        >
          <div
            style={{
              fontFamily: FONT_MONO,
              fontSize: 11,
              letterSpacing: 2,
              color: C.faint,
              textAlign: "right",
            }}
          >
            CI · UBUNTU / WINDOWS / MACOS
            <br />
            PYTHON 3.10 → 3.13
          </div>
        </Fade>
      </Backdrop>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* 08 — Kapanış / iletişim                                             */
/* ------------------------------------------------------------------ */

const HandleCard: React.FC<{
  label: string;
  name: string;
  handle: string;
  qr: string;
  icon: ReactNode;
  color: string;
  delay: number;
}> = ({ label, name, handle, qr, icon, color, delay }) => (
  <Rise delay={delay} distance={34}>
    <div
      style={{
        width: 610,
        height: 244,
        border: `1px solid ${rgba(color, 0.3)}`,
        backgroundColor: rgba(C.panel, 0.92),
        padding: "24px 24px",
        display: "flex",
        alignItems: "center",
        gap: 22,
        boxShadow: `0 24px 70px ${rgba("#000", 0.4)}`,
      }}
    >
      <div style={{ flex: 1 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            fontFamily: FONT_MONO,
            fontSize: 10,
            letterSpacing: 2.4,
            color,
          }}
        >
          {icon}
          {label}
        </div>
        <div
          style={{
            marginTop: 16,
            fontFamily: FONT_DISPLAY,
            fontSize: 34,
            fontWeight: 600,
            letterSpacing: -0.6,
            color: C.ink,
          }}
        >
          {name}
        </div>
        <div
          style={{
            marginTop: 8,
            fontFamily: FONT_MONO,
            fontSize: 14,
            color: C.muted,
            letterSpacing: 0.2,
          }}
        >
          {handle}
        </div>
      </div>
      <div
        style={{
          width: 178,
          height: 178,
          backgroundColor: "#f2f7f4",
          padding: 14,
          borderRadius: 6,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <Img
          src={staticFile(qr)}
          style={{ width: 150, height: 150, display: "block", imageRendering: "pixelated" }}
        />
      </div>
    </div>
  </Rise>
);

export const OutroScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const openIn = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: { damping: 24, mass: 1.2, stiffness: 50 },
    durationInFrames: 44,
  });
  const close = interpolate(frame, [246, 282], [1, 0], clamp);
  const endFade = interpolate(frame, [286, 300], [0, 1], clamp);

  return (
    <AbsoluteFill>
      <Backdrop glow="green" glowY={30}>
        <TopHud scene="OUTRO / 07" right="TEŞEKKÜRLER" />
        <CornerFrame />

        <div
          style={{
            position: "absolute",
            top: 36,
            left: 0,
            right: 0,
            display: "flex",
            justifyContent: "center",
          }}
        >
          <Eye size={300} open={openIn * close} spin={0.22} glow={0.8} />
        </div>

        <div style={{ position: "absolute", top: 308, left: 0, right: 0, textAlign: "center" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              fontFamily: FONT_DISPLAY,
              fontSize: 124,
              fontWeight: 700,
              letterSpacing: 8,
              lineHeight: 1,
              color: C.white,
              textShadow: `0 0 50px ${rgba(C.green, 0.2)}`,
            }}
          >
            {"ARGUS".split("").map((letter, index) => (
              <Rise key={letter + index} delay={18 + index * 4} distance={36}>
                {letter}
              </Rise>
            ))}
          </div>
          <Fade delay={62} duration={26}>
            <div
              style={{
                marginTop: 12,
                fontFamily: FONT_MONO,
                fontSize: 17,
                letterSpacing: 4,
                textTransform: "uppercase",
                color: C.ink2,
              }}
            >
              Sahip olduğun sistemleri <span style={{ color: C.green }}>gör.</span>
            </div>
          </Fade>
          <Fade delay={78} duration={24}>
            <div
              style={{
                marginTop: 14,
                fontFamily: FONT_MONO,
                fontSize: 11,
                letterSpacing: 3,
                color: C.muted,
              }}
            >
              ARGUS · ALL-IN-ONE RECON & GATHERING UNIFIED SUITE
            </div>
          </Fade>
        </div>

        <div style={{ position: "absolute", left: 320, top: 590, display: "flex", gap: 60 }}>
          <HandleCard
            label="GITHUB"
            name="Memati8383"
            handle="github.com/Memati8383"
            qr="projects/argus/shots/qr-github.png"
            icon={<GithubIcon size={18} color={C.ink} />}
            color={C.green}
            delay={82}
          />
          <HandleCard
            label="INSTAGRAM"
            name="ferit22901"
            handle="instagram.com/ferit22901"
            qr="projects/argus/shots/qr-instagram.png"
            icon={<InstagramIcon size={18} color={C.amber} />}
            color={C.amber}
            delay={94}
          />
        </div>

        <Fade
          delay={112}
          duration={22}
          style={{ position: "absolute", left: 0, right: 0, top: 862, textAlign: "center" }}
        >
          <div
            style={{
              fontFamily: FONT_MONO,
              fontSize: 11,
              letterSpacing: 2.6,
              color: C.muted,
            }}
          >
            QR KODU OKUT · PROJEYİ İNCELE · TAKİP ET
          </div>
        </Fade>

        <Fade
          delay={124}
          duration={24}
          style={{ position: "absolute", left: 0, right: 0, bottom: 158, textAlign: "center" }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 18,
              fontFamily: FONT_MONO,
              fontSize: 10.5,
              letterSpacing: 1.8,
              color: C.faint,
            }}
          >
            <span>YALNIZCA YETKİLİ SİSTEMLERDE KULLANIN</span>
            <span style={{ color: C.green }}>·</span>
            <span>MIT LICENSE</span>
            <span style={{ color: C.green }}>·</span>
            <span>v1.0.0</span>
          </div>
        </Fade>
      </Backdrop>
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: endFade, pointerEvents: "none" }} />
    </AbsoluteFill>
  );
};
