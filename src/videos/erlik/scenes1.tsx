import {
  AbsoluteFill,
  Easing,
  Interactive,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { CSSProperties } from "react";
import { C, mono, sora } from "./theme";
import {
  ChapterCounter,
  Frame,
  Kicker,
  Mark,
  Pill,
  Shot,
  Wordmark,
} from "./ui";

const ease = Easing.bezier(0.16, 1, 0.3, 1);

const orbitLabels: { text: string; style: CSSProperties }[] = [
  { text: "ANDROID", style: { top: -6, left: "50%", translate: "-50% 0" } },
  { text: "FİLO", style: { bottom: 6, right: 30 } },
  { text: "KOMUTA", style: { top: 112, left: -34, rotate: "-90deg" } },
];

export const Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  return (
    <Frame accent={C.cyan} seed={0.4}>
      <ChapterCounter index={1} total={8} />

      <div
        style={{
          position: "absolute",
          left: 140,
          top: 0,
          height: 1080,
          width: 1200,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 26,
        }}
      >
        <Kicker index="01" label="AÇILIŞ" style={{ marginBottom: 18 }} />

        <div style={{ overflow: "hidden", paddingBottom: 8 }}>
          <Interactive.Div
            name="Hook line 1"
            style={{
              fontFamily: sora.fontFamily,
              fontWeight: 700,
              fontSize: 158,
              lineHeight: 1,
              letterSpacing: -5,
              color: C.white,
              translate: interpolate(
                frame,
                [6, 44],
                ["0px 190px", "0px 0px"],
                {
                  easing: ease,
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                },
              ),
            }}
          >
            HER CİHAZ.
          </Interactive.Div>
        </div>

        <div style={{ overflow: "hidden", paddingBottom: 10 }}>
          <Interactive.Div
            name="Hook line 2"
            style={{
              fontFamily: sora.fontFamily,
              fontWeight: 700,
              fontSize: 158,
              lineHeight: 1,
              letterSpacing: -5,
              backgroundImage: `linear-gradient(100deg, ${C.white} 4%, ${C.cyan} 48%, ${C.cyanSoft} 78%, ${C.white} 100%)`,
              backgroundClip: "text",
              color: "transparent",
              translate: interpolate(
                frame,
                [24, 62],
                ["0px 190px", "0px 0px"],
                {
                  easing: ease,
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                },
              ),
              textShadow: "0 0 70px rgba(76,243,224,0.18)",
            }}
          >
            TEK KOMUT.
          </Interactive.Div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 18,
            marginTop: 30,
            opacity: interpolate(frame, [50, 76], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            translate: interpolate(frame, [50, 80], ["0px 16px", "0px 0px"], {
              easing: ease,
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          <div style={{ width: 74, height: 1, backgroundColor: C.cyan }} />
          <div
            style={{
              fontFamily: mono.fontFamily,
              fontSize: 17,
              letterSpacing: 5,
              color: "rgba(225,248,246,0.72)",
            }}
          >
            ANDROID FİLO KOMUTA PANELİ
          </div>
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          right: 180,
          top: 300,
          width: 440,
          height: 440,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: -60,
            borderRadius: "50%",
            border: "1px solid rgba(90,235,225,0.18)",
            rotate: interpolate(frame, [0, durationInFrames], ["0deg", "40deg"], {
              extrapolateRight: "clamp",
            }),
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: -118,
            borderRadius: "50%",
            border: "1px dashed rgba(90,235,225,0.12)",
            rotate: interpolate(
              frame,
              [0, durationInFrames],
              ["0deg", "-26deg"],
              { extrapolateRight: "clamp" },
            ),
          }}
        />
        {orbitLabels.map((item) => (
          <div
            key={item.text}
            style={{
              position: "absolute",
              fontFamily: mono.fontFamily,
              fontSize: 12,
              letterSpacing: 4,
              color: "rgba(190,235,235,0.4)",
              ...item.style,
            }}
          >
            {item.text}
          </div>
        ))}
        <Mark
          size={370}
          opacity={interpolate(frame, [0, 20], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          })}
        />
      </div>

      <div
        style={{
          position: "absolute",
          left: 140,
          bottom: 130,
          display: "flex",
          alignItems: "center",
          gap: 18,
          opacity: interpolate(frame, [64, 88], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        <Mark size={54} />
        <Wordmark size={54} style={{ letterSpacing: 5 }} />
        <div
          style={{
            width: 1,
            height: 26,
            backgroundColor: "rgba(160,220,220,0.3)",
            marginLeft: 6,
          }}
        />
        <div
          style={{
            fontFamily: mono.fontFamily,
            fontSize: 13,
            letterSpacing: 3,
            color: "rgba(200,235,235,0.5)",
          }}
        >
          EST. 2026
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: interpolate(frame, [0, 8], [0.9, 0], {
            extrapolateRight: "clamp",
          }),
          backgroundColor: C.ink,
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: interpolate(
            frame,
            [durationInFrames - 16, durationInFrames],
            [0, 0.85],
            { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
          ),
          backgroundColor: C.ink,
          pointerEvents: "none",
        }}
      />
    </Frame>
  );
};

export const DashboardScene: React.FC = () => {
  const frame = useCurrentFrame();

  return (
    <Frame accent={C.blue} seed={1.7}>
      <ChapterCounter index={2} total={8} />

      <div
        style={{
          position: "absolute",
          left: 130,
          top: 300,
          width: 660,
          display: "flex",
          flexDirection: "column",
          gap: 30,
        }}
      >
        <Kicker index="02" label="KOMUTA PANOSU" />

        <Interactive.Div
          name="Dashboard headline"
          style={{
            fontFamily: sora.fontFamily,
            fontWeight: 700,
            fontSize: 92,
            lineHeight: 0.98,
            letterSpacing: -3,
            color: C.white,
            opacity: interpolate(frame, [8, 34], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            translate: interpolate(frame, [8, 42], ["0px 40px", "0px 0px"], {
              easing: ease,
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          FİLONUZ,
          <br />
          <span style={{ color: C.cyan }}>TEK BAKIŞTA.</span>
        </Interactive.Div>

        <div
          style={{
            fontFamily: mono.fontFamily,
            fontSize: 19,
            lineHeight: 1.9,
            color: "rgba(210,238,238,0.6)",
            opacity: interpolate(frame, [30, 54], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          Altı cihaz. Beşi çevrimiçi.
          <br />
          Tek panelde tam kontrol.
        </div>
      </div>

      <Shot
        src="02-dashboard.webp"
        width={1020}
        address="127.0.0.1:18445 / pano"
        style={{
          left: 840,
          top: 230,
          rotate: interpolate(frame, [4, 48], ["-4.5deg", "-1.8deg"], {
            easing: ease,
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          translate: interpolate(
            frame,
            [4, 48],
            ["140px 60px", "0px 0px"],
            {
              easing: ease,
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            },
          ),
          scale: interpolate(frame, [4, 48], [0.92, 1], {
            easing: ease,
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          opacity: interpolate(frame, [4, 30], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      />

      <div
        style={{
          position: "absolute",
          left: 130,
          top: 742,
          display: "flex",
          flexDirection: "row",
          gap: 14,
        }}
      >
        {[
          { label: "TOPLAM CİHAZ", value: "6", color: C.cyan, delay: 34 },
          { label: "ÇEVRİMİÇİ", value: "5", color: C.green, delay: 46 },
        ].map((item) => (
          <div
            key={item.label}
            style={{
              opacity: interpolate(
                frame,
                [item.delay, item.delay + 22],
                [0, 1],
                {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                },
              ),
              translate: interpolate(
                frame,
                [item.delay, item.delay + 26],
                ["0px 24px", "0px 0px"],
                {
                  easing: ease,
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                },
              ),
            }}
          >
            <Pill label={item.label} value={item.value} color={item.color} />
          </div>
        ))}
      </div>
    </Frame>
  );
};

export const DevicesScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  return (
    <Frame accent={C.cyan} seed={2.9}>
      <ChapterCounter index={3} total={8} />

      <Shot
        src="01-devices.webp"
        width={1360}
        address="127.0.0.1:18445 / cihazlar"
        style={{
          left: 300,
          top: 150,
          rotate: interpolate(frame, [0, 140], ["2.6deg", "1.2deg"], {
            extrapolateRight: "clamp",
            easing: ease,
          }),
          translate: interpolate(
            frame,
            [0, durationInFrames],
            ["30px 50px", "-10px -30px"],
            { extrapolateRight: "clamp" },
          ),
          scale: interpolate(frame, [0, 60], [0.94, 1], {
            easing: ease,
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          opacity: interpolate(frame, [0, 22], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: `${interpolate(frame, [20, 150], [8, 96], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })}%`,
            height: 110,
            background:
              "linear-gradient(180deg, transparent, rgba(76,243,224,0.16), transparent)",
            opacity: 0.55,
          }}
        />
      </Shot>

      <AbsoluteFill
        style={{
          background:
            "radial-gradient(900px 700px at 0% 100%, rgba(3,7,13,0.96) 0%, rgba(3,7,13,0.72) 38%, transparent 68%)",
        }}
      />

      <div
        style={{
          position: "absolute",
          left: 100,
          bottom: 140,
          width: 760,
          padding: "38px 40px 40px",
          borderRadius: 20,
          backgroundColor: "rgba(3,8,14,0.78)",
          border: "1px solid rgba(120,225,235,0.14)",
          backdropFilter: "blur(16px)",
          boxShadow: "0 40px 100px rgba(0,0,0,0.6)",
        }}
      >
        <Kicker index="03" label="CİHAZ LİSTESİ" />
        <Interactive.Div
          name="Devices headline"
          style={{
            marginTop: 22,
            fontFamily: sora.fontFamily,
            fontWeight: 700,
            fontSize: 88,
            lineHeight: 0.98,
            letterSpacing: -3,
            color: C.white,
            opacity: interpolate(frame, [18, 42], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            translate: interpolate(frame, [18, 50], ["0px 34px", "0px 0px"], {
              easing: ease,
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          ANLIK DURUM.
        </Interactive.Div>
        <div
          style={{
            marginTop: 18,
            fontFamily: mono.fontFamily,
            fontSize: 18,
            lineHeight: 1.9,
            color: "rgba(205,238,238,0.62)",
            opacity: interpolate(frame, [34, 56], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          Bağlantı, batarya ve son görülme.
          <br />
          Tek listede, canlı olarak.
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          right: 44,
          top: 596,
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        {[
          { label: "ÇEVRİMİÇİ", value: "5", color: C.green, delay: 28 },
          { label: "ÇEVRİMDIŞI", value: "1", color: "rgba(200,220,225,0.7)", delay: 38 },
          { label: "İPTAL", value: "0", color: C.red, delay: 48 },
        ].map((item) => (
          <div
            key={item.label}
            style={{
              opacity: interpolate(
                frame,
                [item.delay, item.delay + 20],
                [0, 1],
                { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
              ),
              translate: interpolate(
                frame,
                [item.delay, item.delay + 24],
                ["40px 0px", "0px 0px"],
                {
                  easing: ease,
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                },
              ),
            }}
          >
            <Pill label={item.label} value={item.value} color={item.color} />
          </div>
        ))}
      </div>
    </Frame>
  );
};
