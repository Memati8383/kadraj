import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { CSSProperties } from "react";
import { C, FONT_MONO, FONT_UI, rgba } from "./theme";
import {
  Annotation,
  BrowserFrame,
  Grain,
  Kicker,
  LineReveal,
  Monogram,
  PageMark,
  Paper,
  PhoneFrame,
  Rise,
  Rule,
  SceneCurtain,
  Stamp,
  TopMark,
} from "./ui";

const useFrameIn = (
  delay: number,
  axis: "x" | "y" = "y",
  distance = 46,
): CSSProperties => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: { damping: 200, mass: 0.9, stiffness: 90 },
    durationInFrames: 42,
  });

  return {
    opacity: p,
    translate:
      axis === "y"
        ? `0px ${(1 - p) * distance}px`
        : `${(1 - p) * distance}px 0px`,
  };
};

const IndexRow: React.FC<{
  index: string;
  label: string;
  detail?: string;
  delay: number;
  dark?: boolean;
  width?: number;
}> = ({ index, label, detail, delay, dark = false, width = 440 }) => (
  <Rise delay={delay} distance={18}>
    <div
      style={{
        width,
        display: "grid",
        gridTemplateColumns: "48px 1fr auto",
        alignItems: "baseline",
        gap: 14,
        padding: "15px 0 13px",
        borderTop: `1px solid ${
          dark ? C.darkLine : rgba(C.ink, 0.14)
        }`,
      }}
    >
      <span
        style={{
          fontFamily: FONT_MONO,
          fontSize: 11,
          letterSpacing: 1.8,
          color: dark ? C.darkMuted : C.muted,
        }}
      >
        {index}
      </span>
      <span
        style={{
          fontFamily: FONT_UI,
          fontSize: 20,
          fontWeight: 500,
          color: dark ? C.darkInk : C.ink,
          letterSpacing: -0.2,
        }}
      >
        {label}
      </span>
      {detail ? (
        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: 11,
            letterSpacing: 1.2,
            color: dark ? C.darkMuted : C.muted,
          }}
        >
          {detail}
        </span>
      ) : null}
    </div>
  </Rise>
);

const PencilUnderline: React.FC<{
  delay: number;
  width?: number;
  color?: string;
  style?: CSSProperties;
}> = ({ delay, width = 420, color = C.red, style }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [delay, delay + 32], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <svg
      width={width}
      height={22}
      viewBox="0 0 420 22"
      fill="none"
      style={style}
    >
      <path
        d="M5 15C92 7 214 6 414 11"
        stroke={color}
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeDasharray={420}
        strokeDashoffset={420 * (1 - p)}
        opacity={0.9}
      />
    </svg>
  );
};

export const IntroScene: React.FC = () => {
  return (
    <Paper>
      <div
        style={{
          position: "absolute",
          right: -40,
          top: 40,
          fontFamily: FONT_UI,
          fontWeight: 800,
          fontSize: 980,
          lineHeight: 1,
          letterSpacing: -40,
          color: rgba(C.ink, 0.032),
          userSelect: "none",
        }}
      >
        N
      </div>

      <TopMark style={{ position: "absolute", left: 96, top: 62 }} />
      <Stamp
        rotate={3.2}
        style={{ position: "absolute", right: 96, top: 82, opacity: 0.9 }}
      >
        İlk
        <br />
        baskı
      </Stamp>

      <div style={{ position: "absolute", left: 92, top: 252 }}>
        <LineReveal delay={8} duration={30}>
          <div
            style={{
              fontFamily: FONT_UI,
              fontSize: 194,
              fontWeight: 800,
              lineHeight: 0.94,
              letterSpacing: -8,
              color: C.ink,
            }}
          >
            Niko AI
          </div>
        </LineReveal>
        <LineReveal delay={22} duration={30} style={{ marginTop: 10 }}>
          <div
            style={{
              fontFamily: "'Newsreader', Georgia, serif",
              fontStyle: "italic",
              fontWeight: 500,
              fontSize: 118,
              lineHeight: 1,
              letterSpacing: -3,
              color: C.cobalt,
              paddingRight: 24,
            }}
          >
            Mürekkep &amp; Kâğıt
          </div>
        </LineReveal>
      </div>

      <Rise delay={50} style={{ position: "absolute", left: 100, top: 706 }}>
        <Rule width={760} delay={54} color={C.ink} thickness={1.5} />
      </Rise>

      <Rise
        delay={58}
        distance={18}
        style={{ position: "absolute", left: 100, top: 748, width: 700 }}
      >
        <p
          style={{
            margin: 0,
            fontFamily: FONT_UI,
            fontSize: 25,
            lineHeight: 1.5,
            color: C.ink2,
            letterSpacing: -0.2,
          }}
        >
          Yeni bir yapay zekâ asistanı. Sohbet, giriş ve yönetim; tek bir
          sakin, okunabilir arayüzde.
        </p>
      </Rise>

      <div
        style={{
          position: "absolute",
          left: 96,
          right: 96,
          top: 926,
          height: 1,
          backgroundColor: C.line,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 96,
          top: 956,
          fontFamily: FONT_MONO,
          fontSize: 12,
          letterSpacing: 2.6,
          color: C.muted,
          textTransform: "uppercase",
        }}
      >
        Sohbet · Giriş · Yönetim
      </div>
      <PageMark page="01" total="06" style={{ position: "absolute", right: 96, top: 956 }} />
    </Paper>
  );
};

export const ChatScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const drift = interpolate(frame, [0, durationInFrames], [1.028, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <Paper>
      <TopMark style={{ position: "absolute", left: 96, top: 62 }} />
      <PageMark page="02" total="06" style={{ position: "absolute", right: 96, top: 68 }} />

      <div style={{ position: "absolute", left: 96, top: 172, width: 470 }}>
        <Kicker index="01" label="Sohbet" />
        <div style={{ marginTop: 30 }}>
          <LineReveal delay={12} duration={28}>
            <div
              style={{
                fontFamily: FONT_UI,
                fontSize: 78,
                fontWeight: 700,
                lineHeight: 1.0,
                letterSpacing: -3.4,
                color: C.ink,
              }}
            >
              Yazışma,
            </div>
          </LineReveal>
          <LineReveal delay={19} duration={28}>
            <div
              style={{
                fontFamily: FONT_UI,
                fontSize: 78,
                fontWeight: 700,
                lineHeight: 1.0,
                letterSpacing: -3.4,
                color: C.ink,
              }}
            >
              kâğıda
            </div>
          </LineReveal>
          <LineReveal delay={26} duration={28}>
            <div
              style={{
                fontFamily: "'Newsreader', Georgia, serif",
                fontStyle: "italic",
                fontSize: 78,
                fontWeight: 500,
                lineHeight: 1.06,
                letterSpacing: -2.4,
                color: C.cobalt,
              }}
            >
              dökülmüş gibi.
            </div>
          </LineReveal>
        </div>

        <Rise delay={44} distance={18} style={{ marginTop: 34, width: 412 }}>
          <p
            style={{
              margin: 0,
              fontFamily: FONT_UI,
              fontSize: 20,
              lineHeight: 1.55,
              color: C.ink2,
            }}
          >
            Uzun yanıtlar Newsreader ile okunur, kod blokları IBM Plex Mono ile
            hizalanır. Aynı sayfa, iki tema.
          </p>
        </Rise>

        <div style={{ marginTop: 38 }}>
          <IndexRow index="01" label="Okunaklı yanıtlar" detail="Newsreader" delay={56} />
          <IndexRow index="02" label="Kopyalanabilir kod" detail="Plex Mono" delay={64} />
          <IndexRow index="03" label="Açık ve koyu tema" detail="Token" delay={72} width={420} />
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 600,
          top: 138,
          ...useFrameIn(16, "x", 80),
        }}
      >
        <div style={{ scale: `${drift}` }}>
          <BrowserFrame src="projects/niko/shots/chat-thread-light.png" width={1180} />
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 604,
          top: 952,
          right: 100,
          display: "flex",
          justifyContent: "space-between",
          fontFamily: FONT_MONO,
          fontSize: 11,
          letterSpacing: 2,
          color: C.muted,
          textTransform: "uppercase",
        }}
      >
        <span>Gerçek ekran · 1440 × 900</span>
        <span>Sohbet ekranı</span>
      </div>

      <SceneCurtain color={C.paper} />
    </Paper>
  );
};

export const ThemeScene: React.FC = () => {
  return (
    <Paper dark>
      <div
        style={{
          position: "absolute",
          left: 660,
          top: 148,
          bottom: 120,
          width: 1,
          backgroundColor: C.darkLine,
        }}
      />
      <TopMark dark label="Niko AI · İki tema" style={{ position: "absolute", left: 96, top: 62 }} />
      <PageMark dark page="03" total="06" style={{ position: "absolute", right: 96, top: 68 }} />

      <div style={{ position: "absolute", left: 96, top: 185, width: 470 }}>
        <Kicker index="02" label="Tema" dark accent={C.cobaltLight} />
        <div style={{ marginTop: 30 }}>
          <LineReveal delay={10} duration={28}>
            <div
              style={{
                fontFamily: FONT_UI,
                fontSize: 84,
                fontWeight: 700,
                lineHeight: 1.0,
                letterSpacing: -3.6,
                color: C.darkInk,
              }}
            >
              Aynı sayfa,
            </div>
          </LineReveal>
          <LineReveal delay={18} duration={28}>
            <div
              style={{
                fontFamily: "'Newsreader', Georgia, serif",
                fontStyle: "italic",
                fontSize: 84,
                fontWeight: 500,
                lineHeight: 1.08,
                letterSpacing: -2.4,
                color: C.cobaltLight,
              }}
            >
              iki ışık.
            </div>
          </LineReveal>
        </div>

        <Rise delay={38} distance={18} style={{ marginTop: 32, width: 420 }}>
          <p
            style={{
              margin: 0,
              fontFamily: FONT_UI,
              fontSize: 20,
              lineHeight: 1.55,
              color: C.darkMuted,
            }}
          >
            Açık tema kâğıt, koyu tema mürekkep. Kontrast oranları iki temada da
            aynı ölçüyle korunur.
          </p>
        </Rise>

        <div style={{ marginTop: 42 }}>
          <IndexRow index="AÇIK" label="Kâğıt zemin" detail="7.2:1" delay={52} dark width={356} />
          <IndexRow index="KOYU" label="Mürekkep zemin" detail="7.2:1" delay={60} dark width={356} />
        </div>
      </div>

      <div style={{ position: "absolute", left: 730, top: 118 }}>
        <Rise delay={18} distance={26}>
          <div
            style={{
              fontFamily: FONT_MONO,
              fontSize: 11,
              letterSpacing: 2.2,
              color: C.cobaltLight,
              textTransform: "uppercase",
              marginBottom: 10,
            }}
          >
            Koyu tema · Mürekkep
          </div>
        </Rise>
      </div>

      <div
        style={{
          position: "absolute",
          left: 730,
          top: 158,
          ...useFrameIn(18, "x", 70),
        }}
      >
        <BrowserFrame src="projects/niko/shots/chat-thread-dark.png" width={1060} dark />
      </div>

      <div
        style={{
          position: "absolute",
          left: 512,
          top: 560,
          ...useFrameIn(42, "x", -70),
        }}
      >
        <div style={{ rotate: "-2.4deg" }}>
          <div
            style={{
              fontFamily: FONT_MONO,
              fontSize: 11,
              letterSpacing: 2.2,
              color: C.darkInk,
              textTransform: "uppercase",
              marginBottom: 10,
            }}
          >
            Açık tema · Kâğıt
          </div>
          <BrowserFrame src="projects/niko/shots/chat-thread-light.png" width={640} />
        </div>
      </div>

      <SceneCurtain color={C.paper} />
    </Paper>
  );
};

export const AuthScene: React.FC = () => {
  return (
    <Paper>
      <TopMark style={{ position: "absolute", left: 96, top: 62 }} />
      <PageMark page="04" total="06" style={{ position: "absolute", right: 96, top: 68 }} />

      <div style={{ position: "absolute", left: 96, top: 174, width: 520 }}>
        <Kicker index="03" label="Giriş" />
        <div style={{ marginTop: 30 }}>
          <LineReveal delay={12} duration={28}>
            <div
              style={{
                fontFamily: FONT_UI,
                fontSize: 80,
                fontWeight: 700,
                lineHeight: 1.0,
                letterSpacing: -3.4,
                color: C.ink,
              }}
            >
              Kapıda da
            </div>
          </LineReveal>
          <LineReveal delay={20} duration={28}>
            <div
              style={{
                fontFamily: "'Newsreader', Georgia, serif",
                fontStyle: "italic",
                fontSize: 80,
                fontWeight: 500,
                lineHeight: 1.08,
                letterSpacing: -2.6,
                color: C.cobalt,
              }}
            >
              aynı dil.
            </div>
          </LineReveal>
        </div>

        <Rise delay={40} distance={18} style={{ marginTop: 32, width: 420 }}>
          <p
            style={{
              margin: 0,
              fontFamily: FONT_UI,
              fontSize: 20,
              lineHeight: 1.55,
              color: C.ink2,
            }}
          >
            Giriş, kayıt ve doğrulama; aynı tipografi, aynı kâğıt, aynı sakinlik.
          </p>
        </Rise>

        <div style={{ marginTop: 40 }}>
          <IndexRow index="01" label="Giriş" detail="Hesap" delay={54} width={440} />
          <IndexRow index="02" label="Kayıt" detail="Yeni hesap" delay={62} width={440} />
          <IndexRow index="03" label="Doğrulama" detail="6 hane" delay={70} width={440} />
        </div>
      </div>

      <div style={{ position: "absolute", left: 760, top: 56 }}>
        <div
          style={{
            fontFamily: FONT_MONO,
            fontSize: 11,
            letterSpacing: 2.2,
            color: C.muted,
            textTransform: "uppercase",
            marginBottom: 10,
          }}
        >
          Giriş · 1440 × 900
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 760,
          top: 92,
          ...useFrameIn(16, "x", 70),
        }}
      >
        <BrowserFrame src="projects/niko/shots/login-light.png" width={1010} />
      </div>

      <div
        style={{
          position: "absolute",
          left: 700,
          top: 535,
          ...useFrameIn(40, "y", 60),
        }}
      >
        <div style={{ rotate: "-3deg", filter: "drop-shadow(0 20px 30px rgba(22,24,28,0.16))" }}>
          <PhoneFrame src="projects/niko/shots/verify-mobile.png" width={240} />
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 1010,
          top: 786,
          ...useFrameIn(54, "y", 24),
        }}
      >
        <div
          style={{
            fontFamily: FONT_MONO,
            fontSize: 11,
            letterSpacing: 2.2,
            color: C.muted,
            textTransform: "uppercase",
            marginBottom: 8,
          }}
        >
          Kayıt · 1440 × 900
        </div>
        <div style={{ rotate: "1.4deg" }}>
          <BrowserFrame src="projects/niko/shots/signup-light.png" width={390} chrome={false} />
        </div>
      </div>

      <SceneCurtain color={C.paper} />
    </Paper>
  );
};

export const AdminScene: React.FC = () => {
  const frame = useCurrentFrame();
  const darkMix = interpolate(frame, [152, 176], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const darkLabel = interpolate(frame, [168, 186], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <Paper>
      <TopMark style={{ position: "absolute", left: 96, top: 62 }} />
      <PageMark page="05" total="06" style={{ position: "absolute", right: 96, top: 68 }} />

      <div style={{ position: "absolute", left: 96, top: 170, width: 450 }}>
        <Kicker index="04" label="Yönetim" />
        <div style={{ marginTop: 30 }}>
          <LineReveal delay={12} duration={28}>
            <div
              style={{
                fontFamily: FONT_UI,
                fontSize: 76,
                fontWeight: 700,
                lineHeight: 1.0,
                letterSpacing: -3.2,
                color: C.ink,
              }}
            >
              Kontrol,
            </div>
          </LineReveal>
          <LineReveal delay={19} duration={28}>
            <div
              style={{
                fontFamily: FONT_UI,
                fontSize: 76,
                fontWeight: 700,
                lineHeight: 1.0,
                letterSpacing: -3.2,
                color: C.ink,
              }}
            >
              sakin bir
            </div>
          </LineReveal>
          <LineReveal delay={26} duration={28}>
            <div
              style={{
                fontFamily: "'Newsreader', Georgia, serif",
                fontStyle: "italic",
                fontSize: 76,
                fontWeight: 500,
                lineHeight: 1.08,
                letterSpacing: -2.4,
                color: C.cobalt,
              }}
            >
              masa gibi.
            </div>
          </LineReveal>
        </div>

        <Rise delay={44} distance={18} style={{ marginTop: 30, width: 404 }}>
          <p
            style={{
              margin: 0,
              fontFamily: FONT_UI,
              fontSize: 20,
              lineHeight: 1.55,
              color: C.ink2,
            }}
          >
            Kullanıcılar, roller ve şifreler tek ekranda. Mobilde tablo, okunaklı
            kartlara dönüşür.
          </p>
        </Rise>

        <div style={{ marginTop: 44 }}>
          <IndexRow index="01" label="Rol ve şifre yönetimi" delay={58} width={440} />
          <IndexRow index="02" label="5 sn otomatik yenileme" delay={66} width={440} />
          <IndexRow index="03" label="Mobilde kart düzeni" delay={74} width={440} />
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 600,
          top: 104,
          ...useFrameIn(14, "x", 80),
        }}
      >
        <div style={{ position: "relative", width: 1220, height: 798.5 }}>
          <div
            style={{
              position: "absolute",
              inset: 0,
              opacity: 1 - darkMix,
            }}
          >
            <BrowserFrame src="projects/niko/shots/admin-light.png" width={1220} />
          </div>
          <div
            style={{
              position: "absolute",
              inset: 0,
              opacity: darkMix,
            }}
          >
            <BrowserFrame src="projects/niko/shots/admin-dark.png" width={1220} dark />
          </div>
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 1008,
          top: 930,
          right: 100,
          display: "flex",
          justifyContent: "space-between",
          fontFamily: FONT_MONO,
          fontSize: 11,
          letterSpacing: 2,
          color: C.muted,
          textTransform: "uppercase",
        }}
      >
        <span>Yönetici paneli · 1440 × 900</span>
        <span style={{ opacity: darkLabel, color: C.cobalt, fontWeight: 500 }}>
          Koyu tema
        </span>
      </div>

      <Annotation
        label="Rol yönetimi"
        note="Şifreler maskeli; göster/gizle durumu yenilemede korunur."
        width={90}
        style={{ position: "absolute", left: 96, top: 924, maxWidth: 280 }}
      />

      <SceneCurtain color={C.paper} />
    </Paper>
  );
};

export const MobileScene: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: C.cobalt, color: "#ffffff", fontFamily: FONT_UI }}>
      <div
        style={{
          position: "absolute",
          right: 10,
          bottom: 6,
          fontFamily: FONT_UI,
          fontWeight: 800,
          fontSize: 700,
          lineHeight: 0.84,
          letterSpacing: -34,
          color: "transparent",
          WebkitTextStroke: `1.5px ${rgba("#ffffff", 0.13)}`,
          userSelect: "none",
        }}
      >
        N
      </div>
      <Grain dark opacity={0.06} />

      <div
        style={{
          position: "absolute",
          left: 96,
          top: 62,
          display: "flex",
          alignItems: "center",
          gap: 14,
          fontFamily: FONT_MONO,
          fontSize: 13,
          letterSpacing: 2.6,
          textTransform: "uppercase",
          color: rgba("#ffffff", 0.72),
        }}
      >
        <div
          style={{
            width: 34,
            height: 34,
            border: `1px solid ${rgba("#ffffff", 0.42)}`,
            borderRadius: 6,
            display: "grid",
            placeItems: "center",
            color: "#ffffff",
            fontFamily: FONT_UI,
            fontWeight: 700,
            fontSize: 19,
            letterSpacing: 0,
          }}
        >
          N
        </div>
        <span>Niko AI · Mobil</span>
      </div>
      <PageMark
        page="06"
        total="06"
        dark
        style={{ position: "absolute", right: 96, top: 68, color: rgba("#ffffff", 0.7) }}
      />

      <div style={{ position: "absolute", left: 96, top: 196, width: 620 }}>
        <Kicker index="05" label="Mobil" dark accent="#ffffff" />
        <div style={{ marginTop: 30 }}>
          <LineReveal delay={12} duration={28}>
            <div
              style={{
                fontFamily: FONT_UI,
                fontSize: 84,
                fontWeight: 700,
                lineHeight: 1.0,
                letterSpacing: -3.6,
                color: "#ffffff",
              }}
            >
              Cep boyutunda
            </div>
          </LineReveal>
          <LineReveal delay={20} duration={28}>
            <div
              style={{
                fontFamily: "'Newsreader', Georgia, serif",
                fontStyle: "italic",
                fontSize: 84,
                fontWeight: 500,
                lineHeight: 1.08,
                letterSpacing: -2.4,
                color: "#ffffff",
              }}
            >
              da aynı düzen.
            </div>
          </LineReveal>
        </div>

        <Rise delay={40} distance={18} style={{ marginTop: 32, width: 398 }}>
          <p
            style={{
              margin: 0,
              fontFamily: FONT_UI,
              fontSize: 20,
              lineHeight: 1.55,
              color: rgba("#ffffff", 0.8),
            }}
          >
            390 pikselde de hiyerarşi korunur; yönetici tablosu kartlara dönüşür,
            filtreler görünür kalır.
          </p>
        </Rise>

        <Rise delay={54} distance={14} style={{ marginTop: 44 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 16,
              fontFamily: FONT_MONO,
              fontSize: 12,
              letterSpacing: 2.2,
              color: rgba("#ffffff", 0.7),
            }}
          >
            <span style={{ width: 54, height: 1, backgroundColor: rgba("#ffffff", 0.5) }} />
            <span>390 × 844</span>
            <span style={{ opacity: 0.5 }}>/</span>
            <span>İki ekran</span>
          </div>
        </Rise>
      </div>

      <div
        style={{
          position: "absolute",
          left: 1004,
          top: 58,
          ...useFrameIn(18, "y", 60),
        }}
      >
        <div
          style={{
            fontFamily: FONT_MONO,
            fontSize: 11,
            letterSpacing: 2.2,
            color: rgba("#ffffff", 0.75),
            textTransform: "uppercase",
            marginBottom: 10,
          }}
        >
          Sohbet
        </div>
        <div style={{ rotate: "-4deg" }}>
          <PhoneFrame src="projects/niko/shots/chat-thread-mobile.png" width={332} />
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 1368,
          top: 156,
          ...useFrameIn(38, "y", 70),
        }}
      >
        <div
          style={{
            fontFamily: FONT_MONO,
            fontSize: 11,
            letterSpacing: 2.2,
            color: rgba("#ffffff", 0.75),
            textTransform: "uppercase",
            marginBottom: 10,
          }}
        >
          Yönetim
        </div>
        <div style={{ rotate: "4deg" }}>
          <PhoneFrame src="projects/niko/shots/admin-mobile-light.png" width={332} />
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 96,
          right: 96,
          bottom: 44,
          height: 1,
          backgroundColor: rgba("#ffffff", 0.28),
        }}
      />
      <SceneCurtain color={C.paper} />
    </AbsoluteFill>
  );
};

export const OutroScene: React.FC = () => {
  return (
    <Paper>
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          translate: "-50% -50%",
          width: 1100,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
        }}
      >
        <Rise delay={8} distance={18}>
          <Monogram size={82} />
        </Rise>

        <Rise delay={20} distance={22} style={{ marginTop: 28 }}>
          <div
            style={{
              fontFamily: FONT_UI,
              fontSize: 112,
              fontWeight: 700,
              lineHeight: 1,
              letterSpacing: -5.5,
              color: C.ink,
            }}
          >
            Niko AI
          </div>
        </Rise>

        <Rise delay={32} distance={16} style={{ marginTop: 6 }}>
          <div
            style={{
              fontFamily: "'Newsreader', Georgia, serif",
              fontStyle: "italic",
              fontSize: 48,
              fontWeight: 500,
              lineHeight: 1.1,
              letterSpacing: -1,
              color: C.cobalt,
            }}
          >
            Mürekkep &amp; Kâğıt.
          </div>
        </Rise>

        <PencilUnderline delay={52} width={300} style={{ marginTop: 4 }} />

        <Rise delay={62} distance={12} style={{ marginTop: 46 }}>
          <div
            style={{
              fontFamily: FONT_MONO,
              fontSize: 17,
              letterSpacing: 1.4,
              color: C.ink2,
              borderBottom: `1.5px solid ${C.cobalt}`,
              paddingBottom: 7,
            }}
          >
            niko-with-gemini.vercel.app
          </div>
        </Rise>

        <Rise delay={72} distance={10} style={{ marginTop: 26 }}>
          <div
            style={{
              fontFamily: FONT_MONO,
              fontSize: 12,
              letterSpacing: 2.8,
              textTransform: "uppercase",
              color: C.muted,
            }}
          >
            Sohbet · Giriş · Yönetim
          </div>
        </Rise>
      </div>

      <div
        style={{
          position: "absolute",
          left: 96,
          top: 62,
          fontFamily: FONT_MONO,
          fontSize: 12,
          letterSpacing: 2.6,
          textTransform: "uppercase",
          color: C.muted,
        }}
      >
        Niko AI · 2026
      </div>
      <div
        style={{
          position: "absolute",
          right: 96,
          top: 62,
          fontFamily: FONT_MONO,
          fontSize: 12,
          letterSpacing: 2.6,
          textTransform: "uppercase",
          color: C.muted,
        }}
      >
        Şimdi yayında
      </div>
      <div
        style={{
          position: "absolute",
          left: 96,
          right: 96,
          bottom: 54,
          height: 1,
          backgroundColor: C.line,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 96,
          bottom: 26,
          fontFamily: FONT_MONO,
          fontSize: 11,
          letterSpacing: 2.2,
          color: C.muted,
          textTransform: "uppercase",
        }}
      >
        Mürekkep &amp; Kâğıt
      </div>
      <div
        style={{
          position: "absolute",
          right: 96,
          bottom: 26,
          fontFamily: FONT_MONO,
          fontSize: 11,
          letterSpacing: 2.2,
          color: C.muted,
        }}
      >
        2026
      </div>
      <SceneCurtain color={C.cobalt} line={C.ink} />
    </Paper>
  );
};
