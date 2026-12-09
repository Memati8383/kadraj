import {
  AbsoluteFill,
  Easing,
  Interactive,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { C, mono, rgba, sora } from "./theme";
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

export const RemoteScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const move = interpolate(frame, [36, 68], [0, 1], {
    easing: Easing.bezier(0.33, 0, 0.2, 1),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <Frame accent={C.blue} seed={4.2}>
      <ChapterCounter index={4} total={8} />

      <div
        style={{
          position: "absolute",
          left: 130,
          top: 96,
          width: 1100,
        }}
      >
        <Kicker index="04" label="UZAKTAN KOMUTA" />
        <Interactive.Div
          name="Remote headline"
          style={{
            marginTop: 20,
            fontFamily: sora.fontFamily,
            fontWeight: 700,
            fontSize: 86,
            lineHeight: 1,
            letterSpacing: -3,
            color: C.white,
            opacity: interpolate(frame, [6, 30], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            translate: interpolate(frame, [6, 36], ["0px 30px", "0px 0px"], {
              easing: ease,
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          UZAKTAN <span style={{ color: C.cyan }}>TAM KONTROL.</span>
        </Interactive.Div>
      </div>

      <Shot
        src="05-remote.webp"
        width={1280}
        address="127.0.0.1:18445 / cihaz / #11"
        style={{
          left: 330,
          top: 330,
          rotate: interpolate(frame, [0, 68], ["-2.8deg", "-1.1deg"], {
            easing: ease,
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          translate: interpolate(
            frame,
            [0, 68],
            ["80px 90px", "0px 0px"],
            {
              easing: ease,
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            },
          ),
          scale: interpolate(frame, [0, 68], [0.93, 1], {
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
            left: 572,
            top: 293,
            width: 40,
            height: 40,
            borderRadius: "50%",
            border: `2px solid ${C.cyan}`,
            opacity: interpolate(
              frame,
              [66, 74, 92],
              [0, 0.9, 0],
              { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
            ),
            scale: interpolate(frame, [66, 92], [0.3, 2.4], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            boxShadow: `0 0 26px ${rgba(C.cyan, 0.6)}`,
          }}
        />
      </Shot>

      <div
        style={{
          position: "absolute",
          left: 900,
          top: 620,
          translate: `${240 * (1 - move)}px ${220 * (1 - move)}px`,
          opacity: interpolate(frame, [34, 44], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          rotate: "-12deg",
        }}
      >
        <svg width="40" height="48" viewBox="0 0 24 30">
          <path
            d="M2 1.5 L2 23.5 L8.2 17.6 L12.2 27.8 L16.4 26 L12.5 16 L21 16 Z"
            fill="#F4FFFD"
            stroke="#03070D"
            strokeWidth="1.4"
          />
        </svg>
      </div>

      <div
        style={{
          position: "absolute",
          left: 108,
          top: 690,
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        {["DOKUN", "KAYDIR", "YAZ"].map((label, i) => (
          <div
            key={label}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              padding: "12px 18px",
              borderRadius: 10,
              backgroundColor: "rgba(5,14,20,0.7)",
              border: "1px solid rgba(120,220,235,0.2)",
              opacity: interpolate(
                frame,
                [24 + i * 7, 40 + i * 7],
                [0, 1],
                { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
              ),
              translate: interpolate(
                frame,
                [24 + i * 7, 46 + i * 7],
                ["-30px 0px", "0px 0px"],
                {
                  easing: ease,
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                },
              ),
            }}
          >
            <div
              style={{
                width: 26,
                height: 26,
                borderRadius: 7,
                border: `1px solid ${rgba(C.cyan, 0.5)}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: mono.fontFamily,
                fontSize: 13,
                color: C.cyan,
              }}
            >
              {i + 1}
            </div>
            <span
              style={{
                fontFamily: mono.fontFamily,
                fontSize: 15,
                letterSpacing: 3.5,
                color: "rgba(225,248,246,0.8)",
              }}
            >
              {label}
            </span>
          </div>
        ))}
      </div>

      <div
        style={{
          position: "absolute",
          right: 130,
          top: 96,
          display: "flex",
          alignItems: "center",
          gap: 12,
          fontFamily: mono.fontFamily,
          fontSize: 15,
          letterSpacing: 3,
          color: "rgba(225,248,246,0.6)",
          opacity: interpolate(frame, [40, 60], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        <div
          style={{
            width: 8,
            height: 8,
            borderRadius: "50%",
            backgroundColor: C.green,
            boxShadow: `0 0 12px ${C.green}`,
          }}
        />
        CANLI EKRAN
      </div>

      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: interpolate(
            frame,
            [durationInFrames - 14, durationInFrames],
            [0, 0.9],
            { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
          ),
          backgroundColor: C.ink,
          pointerEvents: "none",
        }}
      />
    </Frame>
  );
};

export const FilesScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  return (
    <Frame accent={C.cyan} seed={5.3}>
      <ChapterCounter index={5} total={8} />

      <div
        style={{
          position: "absolute",
          top: 92,
          left: 0,
          right: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 18,
        }}
      >
        <Kicker index="05" label="DOSYA VE KONUM" />
        <Interactive.Div
          name="Files headline"
          style={{
            fontFamily: sora.fontFamily,
            fontWeight: 700,
            fontSize: 76,
            letterSpacing: -2.5,
            color: C.white,
            opacity: interpolate(frame, [10, 34], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            translate: interpolate(frame, [10, 40], ["0px 26px", "0px 0px"], {
              easing: ease,
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          HER ŞEY <span style={{ color: C.cyan }}>TEK EKRANDA.</span>
        </Interactive.Div>
      </div>

      <Shot
        src="06-files.webp"
        width={730}
        address="… / dosya"
        style={{
          left: 120,
          top: 340,
          rotate: interpolate(frame, [0, durationInFrames], ["-5deg", "-3deg"], {
            extrapolateRight: "clamp",
            easing: ease,
          }),
          translate: interpolate(
            frame,
            [0, 42],
            ["-90px 50px", "0px 0px"],
            {
              easing: ease,
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            },
          ),
          opacity: interpolate(frame, [0, 24], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          scale: interpolate(frame, [0, 42], [0.94, 1], {
            easing: ease,
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      />

      <Shot
        src="07-location.webp"
        width={730}
        address="… / konum"
        style={{
          left: 1070,
          top: 340,
          rotate: interpolate(frame, [0, durationInFrames], ["5deg", "3deg"], {
            extrapolateRight: "clamp",
            easing: ease,
          }),
          translate: interpolate(
            frame,
            [0, 42],
            ["90px 50px", "0px 0px"],
            {
              easing: ease,
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            },
          ),
          opacity: interpolate(frame, [4, 28], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          scale: interpolate(frame, [4, 46], [0.94, 1], {
            easing: ease,
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      />

      <div
        style={{
          position: "absolute",
          left: 850,
          top: 560,
          width: 220,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            width: "100%",
            height: 1,
            backgroundImage: `repeating-linear-gradient(90deg, ${rgba(C.cyan, 0.5)} 0 8px, transparent 8px 16px)`,
          }}
        />
        <div
          style={{
            position: "absolute",
            left: interpolate(frame, [20, 80], ["0%", "100%"], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            width: 8,
            height: 8,
            borderRadius: "50%",
            backgroundColor: C.cyan,
            boxShadow: `0 0 14px ${C.cyan}`,
            translate: "-50% 0",
          }}
        />
      </div>

      {[
        { left: 120, label: "DOSYA YÖNETİMİ", delay: 28 },
        { left: 1070, label: "CANLI KONUM", delay: 34 },
      ].map((item) => (
        <div
          key={item.label}
          style={{
            position: "absolute",
            left: item.left,
            top: 900,
            width: 730,
            textAlign: "center",
            fontFamily: mono.fontFamily,
            fontSize: 16,
            letterSpacing: 4,
            color: "rgba(205,240,238,0.62)",
            opacity: interpolate(
              frame,
              [item.delay, item.delay + 20],
              [0, 1],
              { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
            ),
          }}
        >
          {item.label}
        </div>
      ))}

      <div
        style={{
          position: "absolute",
          left: 850,
          top: 600,
          width: 220,
          textAlign: "center",
          fontFamily: mono.fontFamily,
          fontSize: 12,
          letterSpacing: 3,
          color: rgba(C.cyan, 0.7),
          opacity: interpolate(frame, [46, 66], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        TEK TIKLA
      </div>

      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: interpolate(
            frame,
            [durationInFrames - 14, durationInFrames],
            [0, 0.9],
            { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
          ),
          backgroundColor: C.ink,
          pointerEvents: "none",
        }}
      />
    </Frame>
  );
};

const TERMINAL_LINES = [
  { text: "$ erlik agent build", color: "rgba(220,245,244,0.85)", start: 24 },
  { text: "✓ bağımlılıklar hazır", color: C.green, start: 46 },
  { text: "✓ paket oluşturuldu", color: C.green, start: 66 },
  { text: "✓ imza doğrulandı", color: C.green, start: 86 },
  { text: "→ erlik-agent.apk", color: C.cyan, start: 106 },
];

export const ApkScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const progress = interpolate(frame, [40, 148], [0, 100], {
    easing: Easing.bezier(0.2, 0.8, 0.2, 1),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <Frame accent={C.green} seed={6.1}>
      <ChapterCounter index={6} total={8} />

      <div
        style={{
          position: "absolute",
          left: 120,
          top: 96,
          width: 900,
        }}
      >
        <Kicker index="06" label="AJAN ÜRETİMİ" accent={C.green} />
        <Interactive.Div
          name="APK headline"
          style={{
            marginTop: 20,
            fontFamily: sora.fontFamily,
            fontWeight: 700,
            fontSize: 88,
            letterSpacing: -3,
            lineHeight: 1,
            color: C.white,
            opacity: interpolate(frame, [6, 30], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            translate: interpolate(frame, [6, 36], ["0px 30px", "0px 0px"], {
              easing: ease,
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          AJANI <span style={{ color: C.green }}>PAKETLE.</span>
        </Interactive.Div>
      </div>

      <Shot
        src="12-apk.webp"
        width={940}
        address="127.0.0.1:18445 / apk"
        style={{
          left: 100,
          top: 290,
          rotate: interpolate(frame, [0, durationInFrames], ["-2.6deg", "-1.2deg"], {
            easing: ease,
            extrapolateRight: "clamp",
          }),
          translate: interpolate(
            frame,
            [0, 44],
            ["-60px 60px", "0px 0px"],
            {
              easing: ease,
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            },
          ),
          opacity: interpolate(frame, [0, 24], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      />

      <div
        style={{
          position: "absolute",
          left: 1090,
          top: 300,
          width: 720,
          borderRadius: 16,
          border: "1px solid rgba(120,225,220,0.22)",
          backgroundColor: "rgba(3,10,16,0.9)",
          boxShadow:
            "0 50px 120px rgba(0,0,0,0.7), 0 0 70px rgba(86,240,169,0.08)",
          overflow: "hidden",
          opacity: interpolate(frame, [10, 32], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          translate: interpolate(frame, [10, 44], ["60px 0px", "0px 0px"], {
            easing: ease,
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        <div
          style={{
            height: 46,
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "0 18px",
            borderBottom: "1px solid rgba(120,225,220,0.12)",
            backgroundColor: "rgba(255,255,255,0.02)",
          }}
        >
          {[C.red, C.amber, C.green].map((color, i) => (
            <div
              key={i}
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                backgroundColor: color,
                opacity: 0.5,
              }}
            />
          ))}
          <div
            style={{
              marginLeft: 12,
              fontFamily: mono.fontFamily,
              fontSize: 12,
              letterSpacing: 2,
              color: "rgba(200,238,236,0.55)",
            }}
          >
            erlik build — canlı çıktı
          </div>
          <div
            style={{
              marginLeft: "auto",
              fontFamily: mono.fontFamily,
              fontSize: 11,
              letterSpacing: 1.5,
              color: rgba(C.green, 0.8),
            }}
          >
            OK
          </div>
        </div>

        <div
          style={{
            padding: "26px 26px 0",
            display: "flex",
            flexDirection: "column",
            gap: 15,
            minHeight: 258,
          }}
        >
          {TERMINAL_LINES.map((line) => {
            const typed = Math.max(
              0,
              Math.floor((frame - line.start) * 1.7),
            );
            return (
              <div
                key={line.text}
                style={{
                  fontFamily: mono.fontFamily,
                  fontSize: 20,
                  letterSpacing: 0.4,
                  color: line.color,
                  opacity: interpolate(
                    frame,
                    [line.start - 2, line.start + 6],
                    [0, 1],
                    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
                  ),
                }}
              >
                {line.text.slice(0, typed)}
                {typed < line.text.length ? (
                  <span style={{ color: C.cyan }}>▌</span>
                ) : null}
              </div>
            );
          })}
        </div>

        <div style={{ padding: "22px 26px 26px" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontFamily: mono.fontFamily,
              fontSize: 13,
              letterSpacing: 2,
              color: "rgba(210,240,238,0.55)",
              marginBottom: 10,
            }}
          >
            <span>DERLEME</span>
            <span style={{ color: progress >= 100 ? C.green : C.cyan }}>
              {Math.round(progress)}%
            </span>
          </div>
          <div
            style={{
              height: 6,
              borderRadius: 999,
              backgroundColor: "rgba(160,225,220,0.12)",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${progress}%`,
                height: "100%",
                background: `linear-gradient(90deg, ${C.cyan}, ${C.green})`,
                boxShadow: `0 0 16px ${C.green}`,
              }}
            />
          </div>
          <div
            style={{
              marginTop: 18,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <span
              style={{
                fontFamily: mono.fontFamily,
                fontSize: 13,
                letterSpacing: 1.5,
                color: "rgba(200,238,236,0.4)",
              }}
            >
              erlik-agent.apk
            </span>
            <div
              style={{
                padding: "7px 16px",
                borderRadius: 999,
                backgroundColor: rgba(C.green, 0.12),
                border: `1px solid ${rgba(C.green, 0.5)}`,
                fontFamily: mono.fontFamily,
                fontSize: 12,
                letterSpacing: 2.5,
                color: C.green,
                opacity:
                  progress >= 99
                    ? interpolate(frame, [146, 158], [0, 1], {
                        extrapolateLeft: "clamp",
                        extrapolateRight: "clamp",
                      })
                    : 0,
                scale: spring({
                  frame: frame - 148,
                  fps,
                  config: { damping: 200, stiffness: 90 },
                  durationInFrames: 24,
                }),
              }}
            >
              HAZIR
            </div>
          </div>
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 1090,
          top: 830,
          width: 720,
          display: "flex",
          gap: 12,
        }}
      >
        {["PAKET", "İMZA", "DAĞITIM"].map((label, i) => (
          <div
            key={label}
            style={{
              flex: 1,
              padding: "13px 0",
              textAlign: "center",
              borderRadius: 10,
              border: "1px solid rgba(120,225,220,0.18)",
              backgroundColor: "rgba(5,14,20,0.6)",
              fontFamily: mono.fontFamily,
              fontSize: 13,
              letterSpacing: 3,
              color: "rgba(210,240,238,0.6)",
              opacity: interpolate(
                frame,
                [70 + i * 10, 88 + i * 10],
                [0, 1],
                { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
              ),
            }}
          >
            {label}
          </div>
        ))}
      </div>

      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: interpolate(
            frame,
            [durationInFrames - 14, durationInFrames],
            [0, 0.9],
            { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
          ),
          backgroundColor: C.ink,
          pointerEvents: "none",
        }}
      />
    </Frame>
  );
};

export const SecurityScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const logs = [
    { time: "16:52:56", text: "tünel • bağlantı doğrulandı", color: C.green, delay: 60 },
    { time: "16:52:57", text: "komut • cihaz #11 → tamamlandı", color: C.cyan, delay: 74 },
    { time: "16:52:58", text: "denetim • kayıt zinciri güncel", color: C.cyan, delay: 88 },
  ];

  return (
    <Frame accent={C.cyan} seed={7.4}>
      <ChapterCounter index={7} total={8} />

      <Shot
        src="13-tunnel.webp"
        width={1700}
        address="127.0.0.1:18445 / genel erişim"
        style={{
          left: 110,
          top: 250,
          opacity: 0.18,
          scale: 1.04,
          filter: "blur(7px) saturate(0.7) brightness(0.75)",
        }}
      >
        <AbsoluteFill style={{ backgroundColor: "rgba(3,7,13,0.35)" }} />
      </Shot>

      <div
        style={{
          position: "absolute",
          left: 130,
          top: 96,
        }}
      >
        <Kicker index="07" label="GÜVENLİK VE DENETİM" />
        <Interactive.Div
          name="Security headline"
          style={{
            marginTop: 20,
            fontFamily: sora.fontFamily,
            fontWeight: 700,
            fontSize: 94,
            letterSpacing: -3.5,
            lineHeight: 1,
            color: C.white,
            opacity: interpolate(frame, [6, 30], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            translate: interpolate(frame, [6, 36], ["0px 30px", "0px 0px"], {
              easing: ease,
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          TAM DENETİM.
        </Interactive.Div>
        <div
          style={{
            marginTop: 16,
            fontFamily: mono.fontFamily,
            fontSize: 18,
            letterSpacing: 1,
            color: "rgba(205,238,238,0.6)",
            opacity: interpolate(frame, [26, 48], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          Şifreli tünel. Ayrıntılı kayıtlar. Sizde kalır.
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 500,
          height: 300,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 780,
            top: 128,
            width: 360,
            height: 2,
            backgroundImage: `repeating-linear-gradient(90deg, ${rgba(C.cyan, 0.45)} 0 12px, transparent 12px 24px)`,
            translate: `0px 0px`,
            opacity: interpolate(frame, [30, 50], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        />
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 780 + ((frame * 5 + i * 120) % 350),
              top: 123,
              width: 9,
              height: 9,
              borderRadius: "50%",
              backgroundColor: C.cyan,
              boxShadow: `0 0 16px ${C.cyan}`,
              opacity: interpolate(frame, [40, 56], [0, 0.9], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
            }}
          />
        ))}

        <div
          style={{
            position: "absolute",
            left: 500,
            top: 56,
            width: 280,
            padding: "26px 24px",
            borderRadius: 16,
            border: "1px solid rgba(120,225,235,0.25)",
            backgroundColor: "rgba(4,12,19,0.85)",
            boxShadow: "0 30px 70px rgba(0,0,0,0.55)",
            opacity: interpolate(frame, [18, 40], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            translate: interpolate(frame, [18, 44], ["-40px 0px", "0px 0px"], {
              easing: ease,
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          <div
            style={{
              fontFamily: mono.fontFamily,
              fontSize: 12,
              letterSpacing: 3,
              color: rgba(C.cyan, 0.7),
            }}
          >
            KOMUTA
          </div>
          <div
            style={{
              marginTop: 10,
              fontFamily: sora.fontFamily,
              fontWeight: 600,
              fontSize: 30,
              color: C.white,
            }}
          >
            PANEL
          </div>
          <div
            style={{
              marginTop: 6,
              fontFamily: mono.fontFamily,
              fontSize: 13,
              color: "rgba(205,238,238,0.5)",
            }}
          >
            şifreli oturum
          </div>
        </div>

        <div
          style={{
            position: "absolute",
            left: 1140,
            top: 56,
            width: 280,
            padding: "26px 24px",
            borderRadius: 16,
            border: "1px solid rgba(120,225,235,0.25)",
            backgroundColor: "rgba(4,12,19,0.85)",
            boxShadow: "0 30px 70px rgba(0,0,0,0.55)",
            opacity: interpolate(frame, [26, 48], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            translate: interpolate(frame, [26, 52], ["40px 0px", "0px 0px"], {
              easing: ease,
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          <div
            style={{
              fontFamily: mono.fontFamily,
              fontSize: 12,
              letterSpacing: 3,
              color: rgba(C.green, 0.75),
            }}
          >
            AJAN
          </div>
          <div
            style={{
              marginTop: 10,
              fontFamily: sora.fontFamily,
              fontWeight: 600,
              fontSize: 30,
              color: C.white,
            }}
          >
            CİHAZ #11
          </div>
          <div
            style={{
              marginTop: 6,
              fontFamily: mono.fontFamily,
              fontSize: 13,
              color: "rgba(205,238,238,0.5)",
            }}
          >
            doğrulanmış uç
          </div>
        </div>

        <div
          style={{
            position: "absolute",
            left: 910,
            top: 84,
            width: 100,
            height: 100,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              position: "absolute",
              inset: -3,
              borderRadius: "50%",
              border: `1px solid ${rgba(C.cyan, 0.4)}`,
              scale: 1 + 0.08 * Math.sin(frame / 10),
              boxShadow: `0 0 40px ${rgba(C.cyan, 0.35)}`,
            }}
          />
          <svg width="62" height="72" viewBox="0 0 62 72">
            <path
              d="M31 4 L56 13 V35 C56 52 45 63 31 68 C17 63 6 52 6 35 V13 Z"
              fill="rgba(76,243,224,0.08)"
              stroke={C.cyan}
              strokeWidth="2"
            />
            <path
              d="M31 24 a8 8 0 0 1 8 8 v4 h3 v13 H20 V36 h3 v-4 a8 8 0 0 1 8 -8 z m0 5 a3 3 0 0 0 -3 3 v4 h6 v-4 a3 3 0 0 0 -3 -3 z"
              fill={C.cyan}
            />
          </svg>
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 130,
          top: 840,
          width: 620,
          padding: "22px 26px",
          borderRadius: 14,
          border: "1px solid rgba(120,225,235,0.18)",
          backgroundColor: "rgba(4,12,19,0.82)",
          boxShadow: "0 30px 80px rgba(0,0,0,0.6)",
          opacity: interpolate(frame, [50, 70], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        <div
          style={{
            fontFamily: mono.fontFamily,
            fontSize: 12,
            letterSpacing: 3,
            color: rgba(C.cyan, 0.7),
            marginBottom: 16,
          }}
        >
          DENETİM AKIŞI
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {logs.map((log) => (
            <div
              key={log.time}
              style={{
                display: "flex",
                gap: 18,
                fontFamily: mono.fontFamily,
                fontSize: 14,
                opacity: interpolate(
                  frame,
                  [log.delay, log.delay + 14],
                  [0, 1],
                  { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
                ),
                translate: interpolate(
                  frame,
                  [log.delay, log.delay + 18],
                  ["-20px 0px", "0px 0px"],
                  {
                    easing: ease,
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                  },
                ),
              }}
            >
              <span style={{ color: "rgba(200,235,235,0.35)" }}>
                {log.time}
              </span>
              <span style={{ color: log.color }}>{log.text}</span>
            </div>
          ))}
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          right: 130,
          top: 840,
          display: "flex",
          gap: 14,
        }}
      >
        <Pill label="ŞİFRELİ TÜNEL" color={C.green} />
        <Pill label="TAM KAYIT" color={C.cyan} />
      </div>

      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: interpolate(
            frame,
            [durationInFrames - 14, durationInFrames],
            [0, 0.9],
            { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
          ),
          backgroundColor: C.ink,
          pointerEvents: "none",
        }}
      />
    </Frame>
  );
};

export const OutroScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  return (
    <Frame accent={C.cyan} seed={8.3}>
      <ChapterCounter index={8} total={8} />
      <AbsoluteFill
        style={{
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "column",
          opacity: interpolate(
            frame,
            [durationInFrames - 26, durationInFrames],
            [1, 0],
            { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
          ),
        }}
      >
        <div
          style={{
            opacity: interpolate(frame, [0, 22], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            scale: spring({
              frame: frame - 2,
              fps,
              config: { damping: 200, stiffness: 80 },
              durationInFrames: 46,
            }),
          }}
        >
          <Mark size={290} />
        </div>

        <Wordmark
          size={150}
          style={{
            marginTop: 26,
            letterSpacing: 18,
            paddingLeft: 18,
            opacity: interpolate(frame, [10, 34], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            translate: interpolate(frame, [10, 40], ["0px 24px", "0px 0px"], {
              easing: ease,
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        />

        <div
          style={{
            marginTop: 4,
            fontFamily: mono.fontFamily,
            fontSize: 17,
            letterSpacing: 7,
            color: "rgba(220,248,246,0.65)",
            opacity: interpolate(frame, [24, 46], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          ANDROID FİLO KOMUTA PANELİ
        </div>

        <div
          style={{
            marginTop: 42,
            fontFamily: sora.fontFamily,
            fontWeight: 700,
            fontSize: 54,
            letterSpacing: 1,
            color: C.white,
            opacity: interpolate(frame, [46, 70], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            translate: interpolate(frame, [46, 76], ["0px 20px", "0px 0px"], {
              easing: ease,
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          TEK PANEL. <span style={{ color: C.cyan }}>TEK KOMUTA.</span>
        </div>

        <div
          style={{
            marginTop: 40,
            padding: "19px 52px",
            borderRadius: 999,
            border: `1px solid ${rgba(C.cyan, 0.75)}`,
            backgroundColor: rgba(C.cyan, 0.1),
            boxShadow: `0 0 ${30 + 14 * Math.sin(frame / 9)}px ${rgba(C.cyan, 0.4)}`,
            fontFamily: mono.fontFamily,
            fontSize: 19,
            letterSpacing: 5,
            color: "#EAFFFB",
            opacity: interpolate(frame, [66, 88], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            scale: spring({
              frame: frame - 66,
              fps,
              config: { damping: 200, stiffness: 80 },
              durationInFrames: 36,
            }),
          }}
        >
          FİLONU DEVRAL
        </div>
      </AbsoluteFill>
    </Frame>
  );
};
