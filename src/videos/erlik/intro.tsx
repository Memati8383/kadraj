import { loadFont as loadCaveat } from "@remotion/google-fonts/Caveat";
import { loadFont as loadGrotesk } from "@remotion/google-fonts/SpaceGrotesk";
import {
  AbsoluteFill,
  Easing,
  Img,
  Interactive,
  interpolate,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

const caveat = loadCaveat("normal", {
  weights: ["700"],
  subsets: ["latin", "latin-ext"],
});

const grotesk = loadGrotesk("normal", {
  weights: ["400", "500", "600", "700"],
  subsets: ["latin", "latin-ext"],
});

const CYAN = "#46EEDC";
const CYAN_SOFT = "#8CEBFF";
const INK = "#03080E";

const STARS = new Array(80).fill(null).map((_, i) => ({
  left: (i * 97 + 13) % 100,
  top: (i * 53 + 29) % 100,
  size: 1 + (i % 3) * 0.8,
}));

const Backdrop: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  return (
    <AbsoluteFill style={{ backgroundColor: INK }}>
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(1100px 700px at 50% 40%, rgba(30,120,140,0.30), transparent 62%), radial-gradient(850px 550px at 82% 92%, rgba(28,70,150,0.26), transparent 66%)",
          opacity: interpolate(
            frame,
            [0, durationInFrames * 0.5, durationInFrames],
            [0.5, 1, 0.75],
          ),
        }}
      />
      <AbsoluteFill
        style={{
          backgroundImage:
            "linear-gradient(rgba(130,225,255,0.055) 1px, transparent 1px), linear-gradient(90deg, rgba(130,225,255,0.055) 1px, transparent 1px)",
          backgroundSize: "64px 64px",
          maskImage:
            "radial-gradient(circle at 50% 48%, black 10%, transparent 72%)",
          translate: `${-frame * 0.18}px ${-frame * 0.12}px`,
        }}
      />
      {STARS.map((star, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: `${star.left}%`,
            top: `${star.top}%`,
            width: star.size,
            height: star.size,
            borderRadius: "50%",
            backgroundColor: "rgba(180,250,255,0.9)",
            opacity: 0.18 + 0.5 * Math.abs(Math.sin(frame / 16 + i * 1.7)),
          }}
        />
      ))}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(circle at 50% 50%, transparent 42%, rgba(0,0,0,0.72) 100%)",
        }}
      />
    </AbsoluteFill>
  );
};

const Emblem: React.FC<{ size: number }> = ({ size }) => {
  return (
    <div
      style={{
        width: size,
        height: size,
        position: "relative",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "50%",
          border: "1px solid rgba(90,235,220,0.7)",
          boxShadow:
            "0 0 46px rgba(70,238,220,0.32), inset 0 0 34px rgba(70,238,220,0.12)",
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: size * 0.065,
          borderRadius: "50%",
          border: "1px dashed rgba(130,240,230,0.4)",
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: size * 0.17,
          borderRadius: "50%",
          background:
            "radial-gradient(circle at 50% 32%, rgba(32,98,118,0.9), rgba(3,8,14,0.97) 70%)",
          border: "1px solid rgba(70,215,205,0.28)",
        }}
      />
      <div
        style={{
          position: "relative",
          zIndex: 1,
          fontFamily: grotesk.fontFamily,
          fontWeight: 700,
          fontSize: size * 0.4,
          lineHeight: 1,
          color: "#EAFFFB",
          textShadow: "0 0 30px rgba(90,245,225,0.55)",
        }}
      >
        E
      </div>
    </div>
  );
};

const BrandLockup: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 34,
        opacity: interpolate(frame, [96, 116], [1, 0]),
      }}
    >
      <div
        style={{
          opacity: interpolate(frame, [0, 26], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          scale: spring({
            frame: frame - 2,
            fps,
            config: { damping: 200, stiffness: 90 },
            durationInFrames: 46,
          }),
          rotate: interpolate(frame, [0, 116], ["0deg", "32deg"]),
        }}
      >
        <Emblem size={188} />
      </div>

      <Interactive.Div
        name="ERLİK wordmark"
        style={{
          fontFamily: caveat.fontFamily,
          fontWeight: 700,
          fontSize: 124,
          lineHeight: 0.9,
          color: "#F4FFFD",
          letterSpacing: interpolate(frame, [14, 54], ["38px", "16px"], {
            easing: Easing.bezier(0.16, 1, 0.3, 1),
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          paddingLeft: 16,
          textShadow: "0 0 48px rgba(120,255,240,0.35)",
          opacity: interpolate(frame, [14, 44], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          translate: interpolate(frame, [14, 54], ["0px 28px", "0px 0px"], {
            easing: Easing.bezier(0.16, 1, 0.3, 1),
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        ERLİK
      </Interactive.Div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 22,
          opacity: interpolate(frame, [40, 66], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        <div
          style={{
            width: 54,
            height: 1,
            background: `linear-gradient(90deg, transparent, ${CYAN})`,
          }}
        />
        <div
          style={{
            fontFamily: grotesk.fontFamily,
            fontWeight: 500,
            fontSize: 17,
            letterSpacing: 7,
            color: "rgba(220,248,246,0.78)",
          }}
        >
          ANDROID FİLO KOMUTA PANELİ
        </div>
        <div
          style={{
            width: 54,
            height: 1,
            background: `linear-gradient(90deg, ${CYAN}, transparent)`,
          }}
        />
      </div>
    </div>
  );
};

const ProductScene: React.FC = () => {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill
      style={{
        padding: "0 96px",
        opacity: interpolate(frame, [0, 16, 140, 158], [0, 1, 1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }),
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 96,
          top: 232,
          width: 430,
          display: "flex",
          flexDirection: "column",
          gap: 26,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            opacity: interpolate(frame, [4, 24], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            translate: interpolate(frame, [4, 24], ["0px 14px", "0px 0px"], {
              easing: Easing.bezier(0.16, 1, 0.3, 1),
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          <div style={{ width: 48, height: 2, backgroundColor: CYAN }} />
          <div
            style={{
              fontFamily: grotesk.fontFamily,
              fontWeight: 600,
              fontSize: 19,
              letterSpacing: 5,
              color: CYAN,
            }}
          >
            01 / KOMUTA PANOSU
          </div>
        </div>

        <Interactive.Div
          name="Product headline"
          style={{
            fontFamily: grotesk.fontFamily,
            fontWeight: 700,
            fontSize: 76,
            lineHeight: 1.02,
            letterSpacing: -1.5,
            color: "#F2FFFC",
            opacity: interpolate(frame, [10, 34], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            translate: interpolate(
              frame,
              [10, 38],
              ["0px 34px", "0px 0px"],
              {
                easing: Easing.bezier(0.16, 1, 0.3, 1),
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              },
            ),
          }}
        >
          SAHA, OFİS,
          <br />
          DEPO.
        </Interactive.Div>

        <Interactive.Div
          name="Product accent"
          style={{
            fontFamily: grotesk.fontFamily,
            fontWeight: 500,
            fontSize: 40,
            letterSpacing: 1,
            color: CYAN_SOFT,
            opacity: interpolate(frame, [22, 44], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            translate: interpolate(
              frame,
              [22, 48],
              ["0px 22px", "0px 0px"],
              {
                easing: Easing.bezier(0.16, 1, 0.3, 1),
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              },
            ),
          }}
        >
          Tek ekranda.
        </Interactive.Div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 566,
          top: 152,
          width: 632,
          borderRadius: 16,
          overflow: "hidden",
          border: "1px solid rgba(105,230,235,0.32)",
          boxShadow:
            "0 50px 130px rgba(0,0,0,0.75), 0 0 80px rgba(45,205,215,0.18)",
          opacity: interpolate(frame, [8, 40], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          translate: interpolate(
            frame,
            [8, 48],
            ["120px 40px", "0px 0px"],
            {
              easing: Easing.bezier(0.16, 1, 0.3, 1),
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            },
          ),
          rotate: interpolate(frame, [8, 48], ["-4deg", "-1.4deg"], {
            easing: Easing.bezier(0.16, 1, 0.3, 1),
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          scale: interpolate(frame, [8, 48], [0.9, 1], {
            easing: Easing.bezier(0.16, 1, 0.3, 1),
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        <Img
          name="Dashboard screenshot"
          src={staticFile("projects/erlik/shots/dashboard.jpg")}
          style={{ width: "100%", display: "block" }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(180deg, rgba(3,10,18,0.10), transparent 30%, transparent 70%, rgba(2,8,14,0.45))",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: 16,
            right: 18,
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "6px 12px",
            borderRadius: 999,
            backgroundColor: "rgba(4,20,24,0.82)",
            border: "1px solid rgba(90,235,215,0.4)",
          }}
        >
          <div
            style={{
              width: 7,
              height: 7,
              borderRadius: "50%",
              backgroundColor: "#54F0A8",
              boxShadow: "0 0 10px #54F0A8",
              opacity: 0.6 + 0.4 * Math.abs(Math.sin(frame / 8)),
            }}
          />
          <div
            style={{
              fontFamily: grotesk.fontFamily,
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: 2,
              color: "#D8FFF4",
            }}
          >
            CANLI
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const OutroScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const enter = (delay: number) =>
    interpolate(frame, [delay, delay + 24], [0, 1], {
      easing: Easing.bezier(0.16, 1, 0.3, 1),
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });

  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "column",
        gap: 16,
        opacity: interpolate(
          frame,
          [0, 16, durationInFrames - 18, durationInFrames],
          [0, 1, 1, 0],
          { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
        ),
      }}
    >
      <div
        style={{
          opacity: enter(4),
          scale: spring({
            frame: frame - 2,
            fps,
            config: { damping: 200, stiffness: 90 },
            durationInFrames: 40,
          }),
          marginBottom: 18,
        }}
      >
        <Emblem size={112} />
      </div>

      <Interactive.Div
        name="Outro headline"
        style={{
          fontFamily: grotesk.fontFamily,
          fontWeight: 700,
          fontSize: 70,
          letterSpacing: -1,
          color: "#F4FFFD",
          opacity: enter(12),
          translate: interpolate(frame, [12, 40], ["0px 26px", "0px 0px"], {
            easing: Easing.bezier(0.16, 1, 0.3, 1),
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        AJANI PAKETLE,
      </Interactive.Div>

      <Interactive.Div
        name="Outro accent"
        style={{
          fontFamily: grotesk.fontFamily,
          fontWeight: 700,
          fontSize: 70,
          letterSpacing: -1,
          color: CYAN,
          textShadow: "0 0 46px rgba(70,238,220,0.4)",
          opacity: enter(20),
          translate: interpolate(frame, [20, 48], ["0px 26px", "0px 0px"], {
            easing: Easing.bezier(0.16, 1, 0.3, 1),
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        SANİYELER İÇİNDE BAĞLAN.
      </Interactive.Div>

      <div
        style={{
          marginTop: 38,
          padding: "18px 46px",
          borderRadius: 999,
          backgroundColor: "rgba(70,238,220,0.12)",
          border: "1px solid rgba(90,245,225,0.75)",
          boxShadow: `0 0 ${28 + 16 * Math.sin(frame / 10)}px rgba(70,238,220,0.35)`,
          fontFamily: grotesk.fontFamily,
          fontWeight: 600,
          fontSize: 24,
          letterSpacing: 3,
          color: "#EAFFFB",
          opacity: enter(32),
          scale: spring({
            frame: frame - 32,
            fps,
            config: { damping: 200, stiffness: 80 },
            durationInFrames: 34,
          }),
        }}
      >
        ERLİK'İ BAŞLAT
      </div>

      <div
        style={{
          marginTop: 30,
          fontFamily: grotesk.fontFamily,
          fontWeight: 500,
          fontSize: 16,
          letterSpacing: 7,
          color: "rgba(200,238,235,0.55)",
          opacity: enter(44),
        }}
      >
        TEK PANEL. TEK KOMUTA.
      </div>
    </AbsoluteFill>
  );
};

const ProgressLine: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  return (
    <div
      style={{
        position: "absolute",
        bottom: 0,
        left: 0,
        height: 3,
        width: `${interpolate(
          frame,
          [0, durationInFrames],
          [0, 100],
        )}%`,
        background: `linear-gradient(90deg, rgba(70,238,220,0), ${CYAN}, ${CYAN_SOFT})`,
        boxShadow: "0 0 18px rgba(70,238,220,0.6)",
      }}
    />
  );
};

export const ErlikIntro: React.FC = () => {
  return (
    <AbsoluteFill
      style={{ backgroundColor: INK, fontFamily: grotesk.fontFamily }}
    >
      <Backdrop />
      <Sequence durationInFrames={126}>
        <BrandLockup />
      </Sequence>
      <Sequence from={112} durationInFrames={158}>
        <ProductScene />
      </Sequence>
      <Sequence from={258} durationInFrames={102}>
        <OutroScene />
      </Sequence>
      <ProgressLine />
    </AbsoluteFill>
  );
};
