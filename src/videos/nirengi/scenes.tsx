import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { CSSProperties, ReactNode } from "react";
import { C, FONT_DISPLAY, FONT_MONO, rgba } from "./theme";
import type { Camera } from "./ui";
import {
  BrandMark,
  Counter,
  Fade,
  FocusRect,
  FrameCorners,
  Glow,
  Grid,
  Kicker,
  PulseRing,
  Rise,
  Rule,
  ScanLine,
  Scrim,
  Topo,
} from "./ui";

const clamp = {
  extrapolateLeft: "clamp" as const,
  extrapolateRight: "clamp" as const,
};

/* ------------------------------------------------------------------ */
/* Ortak parçalar                                                      */
/* ------------------------------------------------------------------ */

const Backdrop: React.FC<{
  children?: ReactNode;
  accent?: string;
  glowX?: string;
  glowY?: string;
  topo?: number;
}> = ({ children, accent = C.accent, glowX = "32%", glowY = "44%", topo = 0.2 }) => {
  const frame = useCurrentFrame();
  const draw = interpolate(frame, [0, 90], [0, 1], clamp);

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(155deg, #060c18 0%, #081120 48%, #040810 100%)`,
      }}
    >
      <Topo progress={draw} opacity={topo} color={accent} />
      <Grid opacity={0.05} />
      <Glow x={glowX} y={glowY} size={1200} color={accent} opacity={0.14} />
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 90% 70% at 20% 0%, ${rgba(
            accent,
            0.05,
          )}, transparent 62%)`,
        }}
      />
      {children}
    </AbsoluteFill>
  );
};

const TopBar: React.FC<{ section: string; right?: string }> = ({ section, right }) => (
  <div
    style={{
      position: "absolute",
      top: 46,
      left: 88,
      right: 88,
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
    }}
  >
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <BrandMark size={38} />
      <div>
        <div
          style={{
            fontFamily: FONT_DISPLAY,
            fontSize: 18,
            fontWeight: 600,
            letterSpacing: 3.6,
            color: C.ink,
            lineHeight: 1.1,
          }}
        >
          NİRENGİ
        </div>
        <div
          style={{
            fontFamily: FONT_MONO,
            fontSize: 9,
            letterSpacing: 2.4,
            textTransform: "uppercase",
            color: C.muted,
          }}
        >
          açık veri panosu
        </div>
      </div>
    </div>
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        fontFamily: FONT_MONO,
        fontSize: 10,
        letterSpacing: 2.4,
        textTransform: "uppercase",
        color: C.muted,
      }}
    >
      <span style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.green }} />
      {section}
      {right ? (
        <>
          <span style={{ color: C.faint }}>/</span>
          <span style={{ color: C.accent }}>{right}</span>
        </>
      ) : null}
    </div>
  </div>
);

const MapShot: React.FC<{
  src: string;
  from: Camera;
  to: Camera;
  dim?: number;
  filter?: string;
  children?: ReactNode;
}> = ({ src, from, to, dim = 0, filter, children }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const p = interpolate(frame, [0, Math.max(1, durationInFrames - 1)], [0, 1], {
    ...clamp,
    easing: Easing.inOut(Easing.cubic),
  });
  const scale = interpolate(p, [0, 1], [from.scale, to.scale]);
  const x = interpolate(p, [0, 1], [from.x, to.x]);
  const y = interpolate(p, [0, 1], [from.y, to.y]);

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          transform: `translate(${x}px, ${y}px) scale(${scale})`,
          transformOrigin: "center center",
        }}
      >
        <Img
          src={staticFile(src)}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            filter,
          }}
        />
      </div>
      {dim > 0 ? (
        <AbsoluteFill style={{ backgroundColor: `rgba(4, 8, 16, ${dim})` }} />
      ) : null}
      {children}
    </AbsoluteFill>
  );
};

const Glass: React.FC<{
  side: "left" | "right";
  width: number;
}> = ({ side, width }) => (
  <div
    style={{
      position: "absolute",
      top: 0,
      bottom: 0,
      [side]: 0,
      width,
      background:
        side === "right"
          ? `linear-gradient(to right, ${rgba("#050a13", 0)} 0px, ${rgba(
              "#050a13",
              0.9,
            )} 64px, ${rgba("#050a13", 0.985)} 100%)`
          : `linear-gradient(to left, ${rgba("#050a13", 0)} 0px, ${rgba(
              "#050a13",
              0.9,
            )} 64px, ${rgba("#050a13", 0.985)} 100%)`,
      backdropFilter: "blur(3px)",
      pointerEvents: "none",
    }}
  />
);

const Chip: React.FC<{
  children: ReactNode;
  color?: string;
  delay?: number;
  solid?: boolean;
}> = ({ children, color = C.accent, delay = 0, solid = false }) => (
  <Fade delay={delay} duration={14}>
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        padding: "8px 14px",
        borderRadius: 999,
        border: `1px solid ${rgba(color, solid ? 0.55 : 0.28)}`,
        backgroundColor: rgba(color, solid ? 0.14 : 0.05),
        fontFamily: FONT_MONO,
        fontSize: 11,
        letterSpacing: 1.6,
        textTransform: "uppercase",
        color: solid ? color : C.ink2,
        whiteSpace: "nowrap",
      }}
    >
      <span style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: color }} />
      {children}
    </div>
  </Fade>
);

const BandStat: React.FC<{
  value: number;
  label: string;
  delay: number;
  color?: string;
  suffix?: string;
}> = ({ value, label, delay, color = C.ink, suffix }) => (
  <Rise delay={delay} distance={16}>
    <div>
      <div
        style={{
          fontFamily: FONT_MONO,
          fontSize: 34,
          fontWeight: 500,
          letterSpacing: -1,
          lineHeight: 1,
          color,
        }}
      >
        <Counter value={value} start={delay} duration={40} suffix={suffix} />
      </div>
      <div
        style={{
          marginTop: 9,
          fontFamily: FONT_MONO,
          fontSize: 9,
          letterSpacing: 2.2,
          textTransform: "uppercase",
          color: C.muted,
        }}
      >
        {label}
      </div>
    </div>
  </Rise>
);

const InfoRow: React.FC<{
  label: string;
  value: string;
  note?: string;
  delay: number;
  color?: string;
}> = ({ label, value, note, delay, color = C.ink }) => (
  <Fade delay={delay} duration={16}>
    <div
      style={{
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "space-between",
        gap: 20,
        padding: "14px 0",
        borderBottom: `1px solid ${rgba(C.accent, 0.13)}`,
      }}
    >
      <div>
        <div
          style={{
            fontFamily: FONT_MONO,
            fontSize: 9.5,
            letterSpacing: 2,
            textTransform: "uppercase",
            color: C.muted,
          }}
        >
          {label}
        </div>
        {note ? (
          <div style={{ marginTop: 4, fontFamily: FONT_MONO, fontSize: 10, color: C.faint }}>
            {note}
          </div>
        ) : null}
      </div>
      <div
        style={{
          fontFamily: FONT_DISPLAY,
          fontSize: 25,
          fontWeight: 600,
          letterSpacing: -0.4,
          color,
          whiteSpace: "nowrap",
        }}
      >
        {value}
      </div>
    </div>
  </Fade>
);

const BrowserFrame: React.FC<{
  children: ReactNode;
  label?: string;
  style?: CSSProperties;
}> = ({ children, label = "memati8383.github.io/nirengi", style }) => (
  <div
    style={{
      position: "absolute",
      borderRadius: 18,
      overflow: "hidden",
      border: `1px solid ${rgba(C.accent, 0.3)}`,
      backgroundColor: rgba(C.panel, 0.95),
      boxShadow: `0 46px 130px ${rgba("#000000", 0.6)}, 0 0 0 1px ${rgba("#000000", 0.45)}`,
      ...style,
    }}
  >
    <div
      style={{
        height: 38,
        display: "flex",
        alignItems: "center",
        gap: 7,
        padding: "0 16px",
        borderBottom: `1px solid ${rgba(C.accent, 0.16)}`,
        backgroundColor: rgba("#050b16", 0.94),
      }}
    >
      {["#ff6b6b", "#ffd166", "#48d18a"].map((dot) => (
        <span
          key={dot}
          style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: dot, opacity: 0.55 }}
        />
      ))}
      <div
        style={{
          marginLeft: 12,
          padding: "4px 12px",
          borderRadius: 6,
          backgroundColor: rgba("#0b1627", 0.9),
          fontFamily: FONT_MONO,
          fontSize: 10,
          letterSpacing: 1.1,
          color: C.muted,
        }}
      >
        {label}
      </div>
      <div
        style={{
          marginLeft: "auto",
          fontFamily: FONT_MONO,
          fontSize: 9,
          letterSpacing: 2,
          textTransform: "uppercase",
          color: C.faint,
        }}
      >
        canlı
      </div>
    </div>
    <div style={{ position: "relative", height: "calc(100% - 38px)", overflow: "hidden" }}>
      {children}
    </div>
  </div>
);

/* ------------------------------------------------------------------ */
/* 01 - Açılış                                                         */
/* ------------------------------------------------------------------ */

export const IntroScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const exit = interpolate(frame, [durationInFrames - 14, durationInFrames - 2], [1, 0], clamp);
  const drift = interpolate(frame, [0, durationInFrames], [1, 1.035], clamp);
  const letters = Array.from("NİRENGİ");

  return (
    <AbsoluteFill>
      <Backdrop accent={C.accent} glowX="50%" glowY="48%" topo={0.26}>
        <FrameCorners inset={54} />

        <div
          style={{
            position: "absolute",
            top: 58,
            left: 88,
            fontFamily: FONT_MONO,
            fontSize: 10,
            letterSpacing: 3.2,
            color: C.faint,
          }}
        >
          39.0°N / 35.0°E
        </div>
        <div
          style={{
            position: "absolute",
            top: 58,
            right: 88,
            fontFamily: FONT_MONO,
            fontSize: 10,
            letterSpacing: 3.2,
            color: C.faint,
          }}
        >
          TR / AÇIK VERİ
        </div>

        <AbsoluteFill
          style={{
            alignItems: "center",
            justifyContent: "center",
            opacity: exit,
            transform: `scale(${drift})`,
          }}
        >
          <Rise delay={2} distance={30} duration={26}>
            <BrandMark size={112} />
          </Rise>

          <div
            style={{
              display: "flex",
              justifyContent: "center",
              marginTop: 36,
              fontFamily: FONT_DISPLAY,
              fontSize: 142,
              fontWeight: 600,
              letterSpacing: 18,
              lineHeight: 1,
              color: C.white,
              textShadow: `0 0 70px ${rgba(C.accent, 0.25)}`,
            }}
          >
            {letters.map((letter, index) => (
              <Rise key={`${letter}-${index}`} delay={8 + index * 3} distance={44} duration={24}>
                <span style={{ display: "inline-block" }}>{letter}</span>
              </Rise>
            ))}
          </div>

          <div style={{ marginTop: 26 }}>
            <Rule width={560} delay={34} color={rgba(C.accent, 0.5)} />
          </div>

          <Rise delay={42} distance={18}>
            <div
              style={{
                marginTop: 30,
                fontFamily: FONT_DISPLAY,
                fontSize: 31,
                fontWeight: 400,
                letterSpacing: -0.3,
                color: C.ink2,
              }}
            >
              Türkiye'nin açık veri panosu
            </div>
          </Rise>

          <Fade delay={54} duration={22}>
            <div
              style={{
                marginTop: 18,
                fontFamily: FONT_MONO,
                fontSize: 12,
                letterSpacing: 3.4,
                textTransform: "uppercase",
                color: C.muted,
              }}
            >
              81 il · 973 ilçe · 19 katman · 18 açık kaynak
            </div>
          </Fade>

          <div style={{ display: "flex", gap: 12, marginTop: 40 }}>
            <Chip delay={64}>Anahtarsız</Chip>
            <Chip delay={68}>Sunucusuz</Chip>
            <Chip delay={72} color={C.green} solid>
              0 TL / ay
            </Chip>
          </div>
        </AbsoluteFill>

        <ScanLine start={20} travel={110} opacity={0.3} />
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 56,
            textAlign: "center",
            fontFamily: FONT_MONO,
            fontSize: 9.5,
            letterSpacing: 4,
            textTransform: "uppercase",
            color: C.faint,
          }}
        >
          harita · katman · arama
        </div>
      </Backdrop>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* 02 - Tek harita                                                     */
/* ------------------------------------------------------------------ */

const LIVE_CHIPS = ["Deprem", "Hava", "Uçak", "Uydu", "Trafik", "Radar", "Orman", "Deniz"];

export const MapHeroScene: React.FC = () => (
  <AbsoluteFill>
    <MapShot src="projects/nirengi/shots/hero-wide.png" from={{ scale: 1.01, x: 0, y: 0 }} to={{ scale: 1.08, x: -10, y: -8 }} filter="brightness(1.06)">
      <Scrim side="left" strength={0.94} size="47%" />
      <Scrim side="bottom" strength={0.8} size="36%" />

      <div style={{ position: "absolute", left: 96, top: 238 }}>
        <Kicker>Türkiye / Tek harita</Kicker>
        <Rise delay={10} distance={26}>
          <div
            style={{
              marginTop: 22,
              fontFamily: FONT_DISPLAY,
              fontSize: 94,
              fontWeight: 600,
              lineHeight: 0.98,
              letterSpacing: -3.4,
              color: C.white,
            }}
          >
            Hepsi tek
            <br />
            <span style={{ color: C.accent }}>haritada.</span>
          </div>
        </Rise>
        <Fade delay={24} duration={20}>
          <div
            style={{
              marginTop: 20,
              maxWidth: 520,
              fontFamily: FONT_DISPLAY,
              fontSize: 21,
              lineHeight: 1.5,
              color: C.ink2,
            }}
          >
            On dokuz katman, on sekiz açık kaynak. Hepsi aynı haritada, aynı arama kutusunda.
          </div>
        </Fade>

        <div
          style={{
            marginTop: 32,
            display: "flex",
            flexWrap: "wrap",
            gap: 10,
            maxWidth: 560,
          }}
        >
          {LIVE_CHIPS.map((chip, index) => (
            <Chip key={chip} delay={34 + index * 3} color={index % 2 === 0 ? C.accent : C.cyan}>
              {chip}
            </Chip>
          ))}
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 96,
          right: 760,
          bottom: 176,
          display: "flex",
          justifyContent: "space-between",
          paddingTop: 24,
          borderTop: `1px solid ${rgba(C.accent, 0.28)}`,
        }}
      >
        <BandStat value={19} label="katman" delay={18} color={C.white} />
        <BandStat value={18} label="açık kaynak" delay={23} color={C.accent} />
        <BandStat value={81} label="il" delay={28} color={C.white} />
        <BandStat value={973} label="ilçe" delay={33} color={C.white} />
        <BandStat value={51516} label="arama kaydı" delay={38} color={C.white} />
      </div>

      <div
        style={{
          position: "absolute",
          right: 92,
          bottom: 150,
          textAlign: "right",
          fontFamily: FONT_MONO,
          fontSize: 10,
          letterSpacing: 2.2,
          lineHeight: 2,
          color: rgba(C.ink2, 0.65),
        }}
      >
        <div>MAPLIBRE GL · OPENFREEMAP</div>
        <div style={{ color: C.accent }}>TEK HARİTA / 19 KATMAN</div>
      </div>
    </MapShot>
  </AbsoluteFill>
);

/* ------------------------------------------------------------------ */
/* 03 - Katmanlar                                                      */
/* ------------------------------------------------------------------ */

const SOURCES = [
  { name: "Depremler", source: "AFAD · USGS · EMSC", color: C.amber },
  { name: "Hava ve deniz", source: "Open-Meteo · RainViewer", color: C.cyan },
  { name: "Uçaklar", source: "adsb.lol · OpenSky", color: C.accent },
  { name: "Uydular", source: "CelesTrak · SGP4", color: C.violet },
  { name: "İstanbul trafiği", source: "İBB · İzmir açık veri", color: C.green },
  { name: "Harita ve noktalar", source: "OpenStreetMap · ODbL", color: C.ink2 },
];

export const LayersScene: React.FC = () => (
  <AbsoluteFill>
    <MapShot
      src="projects/nirengi/shots/layers-dark.png"
      from={{ scale: 1.0, x: 0, y: 0 }}
      to={{ scale: 1.1, x: 58, y: -8 }}
      dim={0.04}
      filter="brightness(1.26) contrast(1.02)"
    >
      <Glass side="right" width={740} />
      <Scrim side="bottom" strength={0.45} size="26%" />

      <div style={{ position: "absolute", right: 88, top: 200, width: 520 }}>
        <Kicker color={C.accent}>Katman paneli</Kicker>
        <Rise delay={8} distance={24}>
          <div
            style={{
              marginTop: 18,
              fontFamily: FONT_DISPLAY,
              fontSize: 82,
              fontWeight: 600,
              lineHeight: 1,
              letterSpacing: -2.6,
              color: C.white,
            }}
          >
            <Counter value={19} start={12} duration={40} />
            <span style={{ fontSize: 44, marginLeft: 12, color: C.muted }}>katman</span>
            <br />
            <Counter value={18} start={18} duration={40} />
            <span style={{ fontSize: 44, marginLeft: 12, color: C.accent }}>kaynak</span>
          </div>
        </Rise>
        <Fade delay={26} duration={20}>
          <div
            style={{
              marginTop: 16,
              fontFamily: FONT_DISPLAY,
              fontSize: 19,
              lineHeight: 1.5,
              color: C.ink2,
            }}
          >
            Her katman ayrı açılır, ayrı yenilenir. Tek bir kaynak dursa bile harita ayakta kalır.
          </div>
        </Fade>

        <div style={{ marginTop: 26 }}>
          {SOURCES.map((item, index) => (
            <Fade key={item.name} delay={34 + index * 5} duration={14}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "11px 0",
                  borderBottom: `1px solid ${rgba(C.accent, 0.14)}`,
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: item.color,
                    boxShadow: `0 0 10px ${rgba(item.color, 0.7)}`,
                  }}
                />
                <span
                  style={{
                    fontFamily: FONT_DISPLAY,
                    fontSize: 15.5,
                    fontWeight: 500,
                    color: C.ink,
                  }}
                >
                  {item.name}
                </span>
                <span
                  style={{
                    marginLeft: "auto",
                    fontFamily: FONT_MONO,
                    fontSize: 9.5,
                    letterSpacing: 1.1,
                    color: C.muted,
                  }}
                >
                  {item.source}
                </span>
              </div>
            </Fade>
          ))}
        </div>

        <div style={{ display: "flex", gap: 10, marginTop: 26 }}>
          <Chip delay={68} color={C.green}>
            Anahtar yok
          </Chip>
          <Chip delay={72} color={C.green}>
            Ücret yok
          </Chip>
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          right: 92,
          bottom: 156,
          textAlign: "right",
          fontFamily: FONT_MONO,
          fontSize: 9,
          letterSpacing: 2.2,
          textTransform: "uppercase",
          color: rgba(C.ink2, 0.4),
        }}
      >
        19 katman · 18 açık kaynak
      </div>
    </MapShot>
  </AbsoluteFill>
);

/* ------------------------------------------------------------------ */
/* 04 - Arama                                                          */
/* ------------------------------------------------------------------ */

const SEARCH_TYPES = [
  { label: "İl", count: "81 kayıt" },
  { label: "İlçe", count: "973 kayıt" },
  { label: "Mahalle / köy", count: "50.462 kayıt" },
];

export const SearchScene: React.FC = () => (
  <AbsoluteFill>
    <MapShot
      src="projects/nirengi/shots/search-dark.png"
      from={{ scale: 1.0, x: 0, y: 0 }}
      to={{ scale: 1.06, x: -14, y: 6 }}
      filter="brightness(1.08)"
    >
      <Glass side="right" width={660} />
      <Scrim side="bottom" strength={0.45} size="22%" />

      <FocusRect x={791} y={54} width={462} height={446} delay={12} color={C.accent} radius={14} />

      <div style={{ position: "absolute", right: 88, top: 214, width: 500 }}>
        <Kicker>Arama / tek kutu</Kicker>
        <Rise delay={8} distance={26}>
          <div
            style={{
              marginTop: 18,
              fontFamily: FONT_DISPLAY,
              fontSize: 76,
              fontWeight: 600,
              lineHeight: 1,
              letterSpacing: -2.6,
              color: C.white,
            }}
          >
            İl, ilçe,
            <br />
            mahalle,
            <br />
            <span style={{ color: C.accent }}>köy.</span>
          </div>
        </Rise>
        <Fade delay={22} duration={20}>
          <div
            style={{
              marginTop: 18,
              fontFamily: FONT_DISPLAY,
              fontSize: 18,
              lineHeight: 1.55,
              color: C.ink2,
            }}
          >
            Tek arama kutusu. Sonuç seçilince ilgili katman açılır, harita kayda uçar.
          </div>
        </Fade>

        <div style={{ marginTop: 26 }}>
          {SEARCH_TYPES.map((type, index) => (
            <Fade key={type.label} delay={34 + index * 6} duration={16}>
              <div
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  justifyContent: "space-between",
                  padding: "13px 0",
                  borderBottom: `1px solid ${rgba(C.accent, 0.14)}`,
                }}
              >
                <span
                  style={{
                    fontFamily: FONT_DISPLAY,
                    fontSize: 20,
                    fontWeight: 500,
                    color: C.ink,
                  }}
                >
                  {type.label}
                </span>
                <span
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 10.5,
                    letterSpacing: 1.4,
                    color: C.muted,
                  }}
                >
                  {type.count}
                </span>
              </div>
            </Fade>
          ))}
        </div>
      </div>
    </MapShot>
  </AbsoluteFill>
);

/* ------------------------------------------------------------------ */
/* 05 - Kadıköy                                                        */
/* ------------------------------------------------------------------ */

const DISTRICT_ROWS = [
  { label: "Nüfus", value: "458.573", note: "kişi" },
  { label: "Yüzölçümü", value: "25 km²", note: "alan" },
  { label: "Bağlı il", value: "İstanbul", note: "il" },
  { label: "Mahalle / köy", value: "21", note: "kayıt" },
];

export const DistrictScene: React.FC = () => (
  <AbsoluteFill>
    <MapShot
      src="projects/nirengi/shots/kadikoy-dark.png"
      from={{ scale: 1.03, x: 8, y: 0 }}
      to={{ scale: 1.1, x: -8, y: 6 }}
      filter="brightness(1.1)"
    >
      <Glass side="left" width={700} />
      <Scrim side="bottom" strength={0.45} size="24%" />

      <FocusRect x={853} y={338} width={222} height={196} delay={16} color={C.amber} radius={8} />
      <PulseRing x={965} y={531} size={70} color={C.amber} delay={18} />

      <div style={{ position: "absolute", left: 96, top: 206, width: 560 }}>
        <Kicker color={C.amber}>Kadıköy / İstanbul</Kicker>
        <Rise delay={8} distance={26}>
          <div
            style={{
              marginTop: 20,
              fontFamily: FONT_DISPLAY,
              fontSize: 86,
              fontWeight: 600,
              lineHeight: 0.98,
              letterSpacing: -3,
              color: C.white,
            }}
          >
            Tek tıkla
            <br />
            <span style={{ color: C.amber }}>ilçe künyesi.</span>
          </div>
        </Rise>
        <Fade delay={22} duration={20}>
          <div
            style={{
              marginTop: 18,
              maxWidth: 460,
              fontFamily: FONT_DISPLAY,
              fontSize: 19,
              lineHeight: 1.5,
              color: C.ink2,
            }}
          >
            Nüfus, yüzölçümü, bağlı il ve mahalle sayısı. Hepsi tek kartta, kaynağıyla birlikte.
          </div>
        </Fade>

        <div style={{ marginTop: 30, maxWidth: 430 }}>
          {DISTRICT_ROWS.map((row, index) => (
            <InfoRow
              key={row.label}
              label={row.label}
              value={row.value}
              note={row.note}
              delay={36 + index * 6}
              color={index === 0 ? C.amber : C.ink}
            />
          ))}
        </div>
      </div>
    </MapShot>
  </AbsoluteFill>
);

/* ------------------------------------------------------------------ */
/* 06 - Temalar / bağımsızlık                                          */
/* ------------------------------------------------------------------ */

const ThemeToggle: React.FC<{ mix: number }> = ({ mix }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
    <div
      style={{
        width: 108,
        height: 52,
        borderRadius: 30,
        border: `1px solid ${rgba(mix > 0.5 ? C.amber : C.accent, 0.42)}`,
        background: `linear-gradient(90deg, ${rgba(C.accent, 0.26)}, ${rgba(C.amber, 0.22)})`,
        display: "flex",
        alignItems: "center",
        padding: 5,
      }}
    >
      <div
        style={{
          width: 40,
          height: 40,
          borderRadius: "50%",
          marginLeft: mix * 56,
          backgroundColor: mix > 0.5 ? "#f6d488" : C.accent,
          boxShadow: `0 6px 20px ${rgba("#000000", 0.5)}`,
          display: "grid",
          placeItems: "center",
          color: "#0a1220",
        }}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2">
          {mix > 0.5 ? (
            <>
              <circle cx="12" cy="12" r="4.2" />
              <path d="M12 2v2.6M12 19.4V22M2 12h2.6M19.4 12H22M5 5l1.9 1.9M17.1 17.1L19 19M19 5l-1.9 1.9M6.9 17.1L5 19" />
            </>
          ) : (
            <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z" />
          )}
        </svg>
      </div>
    </div>
    <div>
      <div
        style={{
          fontFamily: FONT_MONO,
          fontSize: 8.5,
          letterSpacing: 2,
          textTransform: "uppercase",
          color: C.muted,
        }}
      >
        Tema
      </div>
      <div
        style={{
          marginTop: 3,
          fontFamily: FONT_MONO,
          fontSize: 13,
          letterSpacing: 2.2,
          color: mix > 0.5 ? C.amber : C.accent,
        }}
      >
        {mix > 0.5 ? "AÇIK" : "KOYU"}
      </div>
    </div>
  </div>
);

export const ThemeScene: React.FC = () => {
  const frame = useCurrentFrame();
  const wipe = interpolate(frame, [10, 46], [0, 1], {
    ...clamp,
    easing: Easing.inOut(Easing.cubic),
  });
  const flash = interpolate(frame, [12, 24, 52], [0, 0.45, 0], clamp);

  return (
    <AbsoluteFill>
      <Backdrop accent={C.accent} glowX="70%" glowY="40%" topo={0.14}>
        <TopBar section="Temalar" right="Koyu / Açık" />
        <FrameCorners inset={46} />

        <div style={{ position: "absolute", left: 88, top: 196, width: 470 }}>
          <Kicker>Görünüm</Kicker>
          <Rise delay={8} distance={24}>
            <div
              style={{
                marginTop: 18,
                fontFamily: FONT_DISPLAY,
                fontSize: 80,
                fontWeight: 600,
                lineHeight: 1,
                letterSpacing: -2.6,
                color: C.white,
              }}
            >
              Koyu tema,
              <br />
              <span style={{ color: C.amber }}>açık tema.</span>
            </div>
          </Rise>
          <Fade delay={22} duration={20}>
            <div
              style={{
                marginTop: 18,
                fontFamily: FONT_DISPLAY,
                fontSize: 18,
                lineHeight: 1.55,
                color: C.ink2,
              }}
            >
              Tema yalnızca görünümü değiştirir. Veri, katmanlar ve kaynaklar aynı kalır.
            </div>
          </Fade>

          <div style={{ marginTop: 34 }}>
            <ThemeToggle mix={wipe} />
          </div>

          <div style={{ marginTop: 36 }}>
            {[
              "Katmanlar bağımsız çalışır",
              "Bir kaynak düşse diğerleri sürer",
              "Son iyi veri korunur",
            ].map((line, index) => (
              <Fade key={line} delay={34 + index * 6} duration={16}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "9px 0",
                    fontFamily: FONT_MONO,
                    fontSize: 12.5,
                    letterSpacing: 0.6,
                    color: C.ink2,
                  }}
                >
                  <span
                    style={{
                      width: 18,
                      height: 18,
                      borderRadius: 9,
                      border: `1px solid ${rgba(C.green, 0.45)}`,
                      backgroundColor: rgba(C.green, 0.1),
                      display: "grid",
                      placeItems: "center",
                      color: C.green,
                      fontSize: 10,
                    }}
                  >
                    ✓
                  </span>
                  {line}
                </div>
              </Fade>
            ))}
          </div>
        </div>

        <BrowserFrame style={{ left: 626, top: 176, width: 1206, height: 716 }}>
          <Img
            src={staticFile("projects/nirengi/shots/kadikoy-light.png")}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
            }}
          />
          <AbsoluteFill
            style={{
              backgroundColor: "#e8f0ff",
              opacity: flash,
              pointerEvents: "none",
              mixBlendMode: "screen",
            }}
          />

          <Fade delay={48} duration={16} style={{ position: "absolute", right: 18, top: 16 }}>
            <div
              style={{
                padding: "6px 12px",
                borderRadius: 6,
                backgroundColor: rgba("#07101f", 0.82),
                border: `1px solid ${rgba(C.amber, 0.4)}`,
                fontFamily: FONT_MONO,
                fontSize: 9,
                letterSpacing: 1.8,
                color: C.amber,
              }}
            >
              AÇIK TEMA / AKTİF
            </div>
          </Fade>
        </BrowserFrame>

        <div
          style={{
            position: "absolute",
            right: 92,
            bottom: 54,
            fontFamily: FONT_MONO,
            fontSize: 9.5,
            letterSpacing: 2.2,
            color: C.faint,
          }}
        >
          TERCİH TARAYICIDA SAKLANIR
        </div>
        <ScanLine start={8} travel={44} opacity={0.18} color={C.amber} />
      </Backdrop>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* 07 - Maliyet                                                        */
/* ------------------------------------------------------------------ */

const COSTS = [
  { name: "GitHub Actions", note: "herkese açık depo", value: "0 TL" },
  { name: "GitHub Pages", note: "statik yayın", value: "0 TL" },
  { name: "OpenFreeMap", note: "harita stilleri", value: "0 TL" },
  { name: "MapLibre + satellite.js", note: "yerel paket", value: "0 TL" },
  { name: "AFAD · USGS · EMSC · NASA", note: "açık uç noktalar", value: "0 TL" },
  { name: "Open-Meteo · adsb.lol · RainViewer", note: "atıf koşuluyla", value: "0 TL" },
];

export const FreeScene: React.FC = () => (
  <AbsoluteFill>
    <Backdrop accent={C.green} glowX="24%" glowY="38%" topo={0.16}>
      <TopBar section="Maliyet" right="0 TL / ay" />
      <FrameCorners inset={46} />

      <div style={{ position: "absolute", left: 88, top: 168, width: 780 }}>
        <Kicker color={C.green}>Altyapı</Kicker>
        <Rise delay={6} distance={26}>
          <div
            style={{
              marginTop: 8,
              display: "flex",
              alignItems: "baseline",
              gap: 18,
              fontFamily: FONT_DISPLAY,
              fontWeight: 600,
              letterSpacing: -8,
              lineHeight: 0.92,
            }}
          >
            <span style={{ fontSize: 206, color: C.white }}>0</span>
            <span style={{ fontSize: 92, color: C.green, letterSpacing: -2 }}>TL</span>
            <span style={{ fontSize: 30, color: C.muted, letterSpacing: 4 }}>/ AY</span>
          </div>
        </Rise>
        <Fade delay={18} duration={20}>
          <div
            style={{
              marginTop: 10,
              fontFamily: FONT_DISPLAY,
              fontSize: 22,
              color: C.ink2,
            }}
          >
            Sunucusuz, anahtarsız, aboneliksiz.
          </div>
        </Fade>

        <div style={{ display: "flex", gap: 10, marginTop: 24 }}>
          <Chip delay={26} color={C.green} solid>
            API anahtarı yok
          </Chip>
          <Chip delay={30} color={C.green}>
            Sunucu yok
          </Chip>
          <Chip delay={34} color={C.green}>
            Abonelik yok
          </Chip>
        </div>

        <Rise delay={40} distance={22}>
          <div
            style={{
              marginTop: 40,
              width: 760,
              borderRadius: 12,
              border: `1px solid ${rgba(C.green, 0.22)}`,
              backgroundColor: rgba("#040a12", 0.92),
              overflow: "hidden",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "10px 18px",
                borderBottom: `1px solid ${rgba(C.green, 0.14)}`,
                fontFamily: FONT_MONO,
                fontSize: 9.5,
                letterSpacing: 2,
                textTransform: "uppercase",
                color: C.muted,
              }}
            >
              <span>manifest / doğrulama</span>
              <span style={{ color: C.green }}>statik · açık</span>
            </div>
            <div
              style={{
                padding: "16px 20px 18px",
                fontFamily: FONT_MONO,
                fontSize: 14,
                lineHeight: 1.85,
                color: C.ink2,
              }}
            >
              <div>
                <span style={{ color: C.green }}>$</span> curl -s .../data/manifest.json | jq
                '.sources | length'
              </div>
              <div style={{ color: C.green }}>18</div>
              <div style={{ marginTop: 6 }}>
                <span style={{ color: C.green }}>$</span> jq '[.sources[].active] | all'
                data/manifest.json
              </div>
              <div style={{ color: C.amber }}>true</div>
            </div>
          </div>
        </Rise>
      </div>

      <Rise delay={14} distance={26} style={{ position: "absolute", right: 88, top: 168 }}>
        <div
          style={{
            width: 880,
            borderRadius: 16,
            border: `1px solid ${rgba(C.green, 0.2)}`,
            backgroundColor: rgba(C.panel, 0.88),
            boxShadow: `0 34px 90px ${rgba("#000000", 0.45)}`,
            padding: "24px 30px 22px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              paddingBottom: 14,
              borderBottom: `1px solid ${rgba(C.accent, 0.16)}`,
              fontFamily: FONT_MONO,
              fontSize: 10,
              letterSpacing: 2.2,
              textTransform: "uppercase",
              color: C.muted,
            }}
          >
            <span>Aylık maliyet tablosu</span>
            <span style={{ color: C.green }}>0 TL</span>
          </div>

          {COSTS.map((item, index) => (
            <Fade key={item.name} delay={24 + index * 5} duration={14}>
              <div
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  gap: 16,
                  padding: "13px 0",
                  borderBottom: `1px solid ${rgba(C.accent, 0.1)}`,
                }}
              >
                <span
                  style={{
                    fontFamily: FONT_DISPLAY,
                    fontSize: 16.5,
                    fontWeight: 500,
                    color: C.ink,
                  }}
                >
                  {item.name}
                </span>
                <span
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 9.5,
                    letterSpacing: 1,
                    color: C.faint,
                  }}
                >
                  {item.note}
                </span>
                <span
                  style={{
                    marginLeft: "auto",
                    fontFamily: FONT_MONO,
                    fontSize: 17,
                    color: C.green,
                  }}
                >
                  {item.value}
                </span>
              </div>
            </Fade>
          ))}

          <div
            style={{
              marginTop: 18,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div
              style={{
                fontFamily: FONT_MONO,
                fontSize: 10,
                letterSpacing: 1.8,
                color: C.muted,
              }}
            >
              VERİ ANLIK GÖRÜNTÜ · KAYNAK BAŞINA SAKLAMA
            </div>
            <div
              style={{
                fontFamily: FONT_MONO,
                fontSize: 10,
                letterSpacing: 1.6,
                color: C.faint,
              }}
            >
              85 JSON · 5,8 MB
            </div>
          </div>
        </div>
      </Rise>

      <Fade delay={60} duration={18} style={{ position: "absolute", right: 92, bottom: 52 }}>
        <div
          style={{
            fontFamily: FONT_MONO,
            fontSize: 9.5,
            letterSpacing: 2.2,
            color: C.faint,
            textAlign: "right",
          }}
        >
          0 API ANAHTARI · 0 SUNUCU · 0 ABONELİK
        </div>
      </Fade>
    </Backdrop>
  </AbsoluteFill>
);

/* ------------------------------------------------------------------ */
/* 08 - Kapanış                                                        */
/* ------------------------------------------------------------------ */

const QrCard: React.FC<{
  label: string;
  name: string;
  handle: string;
  qr: string;
  color: string;
  delay: number;
  icon: ReactNode;
}> = ({ label, name, handle, qr, color, delay, icon }) => (
  <Rise delay={delay} distance={30} duration={26}>
    <div
      style={{
        width: 506,
        height: 208,
        borderRadius: 16,
        border: `1px solid ${rgba(color, 0.32)}`,
        backgroundColor: rgba(C.panel, 0.9),
        boxShadow: `0 26px 70px ${rgba("#000000", 0.42)}`,
        padding: "22px 24px",
        display: "flex",
        alignItems: "center",
        gap: 20,
      }}
    >
      <div style={{ flex: 1 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 9,
            fontFamily: FONT_MONO,
            fontSize: 9.5,
            letterSpacing: 2.4,
            textTransform: "uppercase",
            color,
          }}
        >
          {icon}
          {label}
        </div>
        <div
          style={{
            marginTop: 14,
            fontFamily: FONT_DISPLAY,
            fontSize: 30,
            fontWeight: 600,
            letterSpacing: -0.6,
            color: C.white,
          }}
        >
          {name}
        </div>
        <div
          style={{
            marginTop: 7,
            fontFamily: FONT_MONO,
            fontSize: 11.5,
            letterSpacing: 0.2,
            color: C.muted,
          }}
        >
          {handle}
        </div>
      </div>
      <div
        style={{
          width: 158,
          height: 158,
          borderRadius: 8,
          backgroundColor: "#f4f8ff",
          padding: 12,
          flexShrink: 0,
        }}
      >
        <Img
          src={staticFile(qr)}
          style={{ width: "100%", height: "100%", imageRendering: "pixelated", display: "block" }}
        />
      </div>
    </div>
  </Rise>
);

const GithubGlyph: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor">
    <path d="M12 .5A11.5 11.5 0 0 0 .5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.55v-1.94c-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.23-1.28-5.23-5.7 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11 11 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.43-2.69 5.4-5.25 5.69.41.35.78 1.05.78 2.12v3.14c0 .3.21.66.8.55A11.5 11.5 0 0 0 23.5 12 11.5 11.5 0 0 0 12 .5Z" />
  </svg>
);

const InstagramGlyph: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.9">
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="4.1" />
    <circle cx="17.6" cy="6.4" r="1.05" fill="currentColor" stroke="none" />
  </svg>
);

export const OutroScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const fade = interpolate(frame, [durationInFrames - 26, durationInFrames - 2], [0, 1], clamp);

  return (
    <AbsoluteFill>
      <Backdrop accent={C.accent} glowX="50%" glowY="30%" topo={0.24}>
        <FrameCorners inset={46} />

        <div style={{ position: "absolute", top: 116, left: 0, right: 0, textAlign: "center" }}>
          <Rise delay={0} distance={24}>
            <div style={{ display: "flex", justifyContent: "center" }}>
              <BrandMark size={84} />
            </div>
          </Rise>
          <div
            style={{
              marginTop: 22,
              display: "flex",
              justifyContent: "center",
              fontFamily: FONT_DISPLAY,
              fontSize: 92,
              fontWeight: 600,
              letterSpacing: 13,
              lineHeight: 1,
              color: C.white,
              textShadow: `0 0 60px ${rgba(C.accent, 0.24)}`,
            }}
          >
            {"NİRENGİ".split("").map((letter, index) => (
              <Rise key={`${letter}-${index}`} delay={3 + index * 3} distance={26}>
                <span style={{ display: "inline-block" }}>{letter}</span>
              </Rise>
            ))}
          </div>
          <Fade delay={18} duration={20}>
            <div
              style={{
                marginTop: 12,
                fontFamily: FONT_DISPLAY,
                fontSize: 25,
                color: C.ink2,
              }}
            >
              Türkiye'yi oku.
            </div>
          </Fade>
          <Fade delay={28} duration={20}>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 12,
                marginTop: 20,
                padding: "9px 18px",
                borderRadius: 999,
                border: `1px solid ${rgba(C.accent, 0.3)}`,
                backgroundColor: rgba(C.accent, 0.07),
                fontFamily: FONT_MONO,
                fontSize: 13,
                letterSpacing: 1.2,
                color: C.accent,
              }}
            >
              <span style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.green }} />
              memati8383.github.io/nirengi
            </div>
          </Fade>
        </div>

        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 486,
            display: "flex",
            justifyContent: "center",
            gap: 26,
          }}
        >
          <QrCard
            label="GitHub"
            name="Memati8383"
            handle="github.com/Memati8383"
            qr="projects/nirengi/shots/qr-github.png"
            color={C.accent}
            delay={40}
            icon={<GithubGlyph size={14} />}
          />
          <QrCard
            label="Instagram"
            name="ferit22901"
            handle="instagram.com/ferit22901"
            qr="projects/nirengi/shots/qr-instagram.png"
            color={C.amber}
            delay={50}
            icon={<InstagramGlyph size={14} />}
          />
        </div>

        <Fade
          delay={64}
          duration={20}
          style={{ position: "absolute", left: 0, right: 0, top: 736, textAlign: "center" }}
        >
          <div
            style={{
              fontFamily: FONT_MONO,
              fontSize: 10.5,
              letterSpacing: 3.2,
              textTransform: "uppercase",
              color: C.muted,
            }}
          >
            QR okut · projeyi incele · takip et
          </div>
        </Fade>

        <Fade
          delay={78}
          duration={22}
          style={{ position: "absolute", left: 0, right: 0, bottom: 196, textAlign: "center" }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 16,
              fontFamily: FONT_MONO,
              fontSize: 10,
              letterSpacing: 2,
              color: C.faint,
            }}
          >
            <span>AÇIK KAYNAK</span>
            <span style={{ color: C.accent }}>·</span>
            <span>MIT LİSANS</span>
            <span style={{ color: C.accent }}>·</span>
            <span>0 TL / AY</span>
            <span style={{ color: C.accent }}>·</span>
            <span>2026</span>
          </div>
        </Fade>
      </Backdrop>

      <AbsoluteFill style={{ backgroundColor: "#000", opacity: fade, pointerEvents: "none" }} />
    </AbsoluteFill>
  );
};
