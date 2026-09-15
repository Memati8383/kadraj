import { AbsoluteFill } from "remotion";
import { Circle } from "@remotion/shapes";
import type { StudioEffect, StudioScene } from "./types";
import type { StudioTheme } from "./theme";
import { alpha } from "./theme";
import {
  BrowserFrame,
  EffectImg,
  EffectVideo,
  Glow,
  Grain,
  Kicker,
  MorphLine,
  Placeholder,
  Reveal,
  Rule,
  SceneEmoji,
  SceneNumber,
  SceneTitle,
} from "./ui";

const SceneCanvas: React.FC<{
  theme: StudioTheme;
  index: number;
  total: number;
  children: React.ReactNode;
  glow?: boolean;
  /** Medya yuvası olmayan düzenlerde metnin arkasında döngüde oynar. */
  video?: string;
  videoEffect?: StudioEffect;
}> = ({ theme, index, total, children, glow = false, video, videoEffect }) => (
  <AbsoluteFill
    style={{
      backgroundColor: theme.paper,
      padding: "82px 140px",
      overflow: "hidden",
      overflowWrap: "anywhere",
    }}
  >
    {video ? (
      <>
        <AbsoluteFill style={{ zIndex: 0 }}>
          <EffectVideo src={video} theme={theme} effect={videoEffect} />
        </AbsoluteFill>
        <AbsoluteFill
          style={{
            zIndex: 1,
            backgroundColor: alpha(theme.paper, theme.dark ? 0.72 : 0.8),
          }}
        />
      </>
    ) : null}
    {glow ? (
      <div style={{ position: "absolute", inset: 0, zIndex: 1 }}>
        <Glow theme={theme} />
      </div>
    ) : null}
    <div style={{ position: "absolute", inset: 0, zIndex: 3, pointerEvents: "none" }}>
      <Grain dark={theme.dark} />
    </div>
    <div style={{ position: "absolute", top: 82, right: 140, zIndex: 4 }}>
      <SceneNumber index={index} total={total} theme={theme} />
    </div>
    <div style={{ position: "relative", zIndex: 2, height: "100%" }}>{children}</div>
  </AbsoluteFill>
);

const Bullets: React.FC<{ items: string[]; theme: StudioTheme }> = ({
  items,
  theme,
}) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
    {items
      .filter((item) => item.trim().length > 0)
      .slice(0, 5)
      .map((item) => (
        <div
          key={item}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 14,
            fontFamily: theme.font.body,
            fontSize: 24,
            color: theme.ink,
            opacity: 0.86,
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: 999,
              backgroundColor: theme.accent,
              flexShrink: 0,
            }}
          />
          {item}
        </div>
      ))}
  </div>
);

const IntroScene: React.FC<{
  scene: StudioScene;
  theme: StudioTheme;
  index: number;
  total: number;
}> = ({ scene, theme, index, total }) => (
  <SceneCanvas
    theme={theme}
    index={index}
    total={total}
    glow
    video={scene.video}
    videoEffect={scene.effect}
  >
    <div
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        maxWidth: 1220,
      }}
    >
      <Reveal>
        <Kicker theme={theme}>{scene.kicker || "TANITIM"}</Kicker>
      </Reveal>
      <Reveal delay={7} y={36}>
        <SceneTitle
          as="h1"
          annotation={scene.annotation}
          text={scene.title}
          theme={theme}
          maxSize={148}
          withinWidth={1220}
          weight={600}
          lineHeight={1.01}
          letterSpacing="-0.03em"
          style={{ marginTop: 30 }}
        />
      </Reveal>
      <Reveal delay={16} style={{ marginTop: 36 }}>
        <MorphLine theme={theme} width={330} delay={18} />
      </Reveal>
      <Reveal delay={22}>
        <p
          style={{
            margin: "30px 0 0",
            maxWidth: 820,
            fontFamily: theme.font.body,
            fontSize: 30,
            lineHeight: 1.5,
            color: theme.muted,
          }}
        >
          {scene.subtitle}
        </p>
      </Reveal>
      <SceneEmoji emoji={scene.emoji} scale="0.5" style={{ right: 120, bottom: 110 }} />
    </div>
  </SceneCanvas>
);

const FeatureScene: React.FC<{
  scene: StudioScene;
  theme: StudioTheme;
  index: number;
  total: number;
}> = ({ scene, theme, index, total }) => (
  <SceneCanvas theme={theme} index={index} total={total} glow>
    <div
      style={{
        height: "100%",
        display: "grid",
        gridTemplateColumns: "0.86fr 1.14fr",
        gap: 84,
        alignItems: "center",
      }}
    >
      <div>
        <Reveal>
          <Kicker theme={theme}>{scene.kicker || "ÖZELLİK"}</Kicker>
        </Reveal>
        <Reveal delay={7} y={30}>
          <SceneTitle
            annotation={scene.annotation}
            text={scene.title}
            theme={theme}
            maxSize={72}
            withinWidth={640}
            lineHeight={1.06}
            style={{ marginTop: 26 }}
          />
        </Reveal>
        <Reveal delay={14}>
          <p
            style={{
              margin: "26px 0 0",
              fontFamily: theme.font.body,
              fontSize: 26,
              lineHeight: 1.52,
              color: theme.muted,
            }}
          >
            {scene.subtitle}
          </p>
        </Reveal>
        {scene.bullets.length > 0 ? (
          <Reveal delay={22} style={{ marginTop: 34 }}>
            <Bullets items={scene.bullets} theme={theme} />
          </Reveal>
        ) : null}
      </div>
      <Reveal delay={10} y={44}>
        <BrowserFrame
          src={scene.images[0]}
          video={scene.video}
          theme={theme}
          label={scene.kicker || "studio.local"}
          effect={scene.effect}
        />
      </Reveal>
    </div>
  </SceneCanvas>
);

const SplitScene: React.FC<{
  scene: StudioScene;
  theme: StudioTheme;
  index: number;
  total: number;
}> = ({ scene, theme, index, total }) => (
  <SceneCanvas theme={theme} index={index} total={total} glow>
    <div
      style={{
        height: "100%",
        display: "grid",
        gridTemplateColumns: "1.14fr 0.86fr",
        gap: 84,
        alignItems: "center",
      }}
    >
      <Reveal delay={10} y={44}>
        <BrowserFrame
          src={scene.images[0]}
          video={scene.video}
          theme={theme}
          label={scene.kicker || "studio.local"}
          effect={scene.effect}
        />
      </Reveal>
      <div>
        <Reveal>
          <Kicker theme={theme}>{scene.kicker || "DETAY"}</Kicker>
        </Reveal>
        <Reveal delay={7} y={30}>
          <SceneTitle
            annotation={scene.annotation}
            text={scene.title}
            theme={theme}
            maxSize={72}
            withinWidth={640}
            lineHeight={1.06}
            style={{ marginTop: 26 }}
          />
        </Reveal>
        <Reveal delay={14}>
          <p
            style={{
              margin: "26px 0 0",
              fontFamily: theme.font.body,
              fontSize: 26,
              lineHeight: 1.52,
              color: theme.muted,
            }}
          >
            {scene.subtitle}
          </p>
        </Reveal>
        {scene.bullets.length > 0 ? (
          <Reveal delay={22} style={{ marginTop: 34 }}>
            <Bullets items={scene.bullets} theme={theme} />
          </Reveal>
        ) : null}
      </div>
    </div>
  </SceneCanvas>
);

const parseStat = (value: string): { value: string; label: string } => {
  const [head, ...tail] = value.split("|");
  return {
    value: head.trim(),
    label: tail.join("|").trim() || "Değer",
  };
};

const StatsScene: React.FC<{
  scene: StudioScene;
  theme: StudioTheme;
  index: number;
  total: number;
}> = ({ scene, theme, index, total }) => {
  const stats = scene.bullets.map(parseStat).slice(0, 3);

  return (
    <SceneCanvas
    theme={theme}
    index={index}
    total={total}
    glow
    video={scene.video}
    videoEffect={scene.effect}
  >
      <div
        style={{
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
        }}
      >
        <Reveal>
          <Kicker theme={theme} style={{ justifyContent: "center" }}>
            {scene.kicker || "RAKAMLAR"}
          </Kicker>
        </Reveal>
        <Reveal delay={7} y={30}>
          <SceneTitle
            annotation={scene.annotation}
            text={scene.title}
            theme={theme}
            maxSize={92}
            withinWidth={1220}
            lineHeight={1.02}
            letterSpacing="-0.03em"
            style={{ marginTop: 26 }}
          />
        </Reveal>
        <div style={{ display: "flex", gap: 28, marginTop: 62, position: "relative" }}>
          <Circle
            radius={210}
            fill="none"
            stroke={alpha(theme.accent, theme.dark ? 0.18 : 0.12)}
            strokeWidth={1}
            style={{
              position: "absolute",
              left: "50%",
              top: "50%",
              transform: "translate(-50%, -50%)",
              pointerEvents: "none",
            }}
          />
          {stats.map((stat, statIndex) => (
            <Reveal key={`${stat.value}-${stat.label}`} delay={16 + statIndex * 6}>
              <div
                style={{
                  minWidth: 260,
                  padding: "34px 42px",
                  borderRadius: 18,
                  border: `1px solid ${theme.line}`,
                  backgroundColor: alpha(theme.ink, theme.dark ? 0.04 : 0.025),
                }}
              >
                <div
                  style={{
                    fontFamily: theme.font.display,
                    fontSize: 66,
                    lineHeight: 1,
                    color: theme.accent,
                    letterSpacing: "-0.04em",
                  }}
                >
                  {stat.value}
                </div>
                <div
                  style={{
                    marginTop: 12,
                    fontFamily: theme.font.mono,
                    fontSize: 16,
                    letterSpacing: 2,
                    textTransform: "uppercase",
                    color: theme.muted,
                  }}
                >
                  {stat.label}
                </div>
              </div>
            </Reveal>
          ))}
        </div>
        {scene.subtitle ? (
          <Reveal delay={30}>
            <p
              style={{
                margin: "34px 0 0",
                fontFamily: theme.font.body,
                fontSize: 25,
                color: theme.muted,
              }}
            >
              {scene.subtitle}
            </p>
          </Reveal>
        ) : null}
      </div>
    </SceneCanvas>
  );
};

const QuoteScene: React.FC<{
  scene: StudioScene;
  theme: StudioTheme;
  index: number;
  total: number;
}> = ({ scene, theme, index, total }) => (
  <SceneCanvas
    theme={theme}
    index={index}
    total={total}
    glow
    video={scene.video}
    videoEffect={scene.effect}
  >
    <div
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        textAlign: "center",
        padding: "0 120px",
      }}
    >
      <Reveal>
        <Kicker theme={theme} style={{ justifyContent: "center" }}>
          {scene.kicker || "ALINTI"}
        </Kicker>
      </Reveal>
      <Reveal delay={8} y={32}>
        <SceneTitle
          annotation={scene.annotation}
          text={scene.title}
          theme={theme}
          maxSize={104}
          withinWidth={1120}
          italic
          weight={500}
          lineHeight={1.12}
          style={{ marginTop: 34 }}
        />
      </Reveal>
      <Reveal delay={18} style={{ marginTop: 38 }}>
        <Rule theme={theme} width={180} height={3} />
      </Reveal>
      {scene.subtitle ? (
        <Reveal delay={24}>
          <p
            style={{
              margin: "30px 0 0",
              fontFamily: theme.font.mono,
              fontSize: 20,
              letterSpacing: 2,
              color: theme.muted,
            }}
          >
            {scene.subtitle}
          </p>
        </Reveal>
      ) : null}
    </div>
  </SceneCanvas>
);

const parsePair = (value: string): { head: string; tail: string } => {
  const [head, ...tail] = value.split("|");
  return { head: head.trim() || "Başlık", tail: tail.join("|").trim() };
};

const CompareScene: React.FC<{
  scene: StudioScene;
  theme: StudioTheme;
  index: number;
  total: number;
}> = ({ scene, theme, index, total }) => {
  const pairs = scene.bullets.map(parsePair).slice(0, 2);
  return (
    <SceneCanvas
    theme={theme}
    index={index}
    total={total}
    glow
    video={scene.video}
    videoEffect={scene.effect}
  >
      <div style={{ height: "100%", display: "flex", flexDirection: "column", paddingTop: 20 }}>
        <Reveal>
          <Kicker theme={theme}>{scene.kicker || "KARŞILAŞTIRMA"}</Kicker>
        </Reveal>
        <Reveal delay={7}>
          <SceneTitle
            annotation={scene.annotation}
            text={scene.title}
            theme={theme}
            maxSize={74}
            withinWidth={1500}
            lineHeight={1.05}
            style={{ marginTop: 22 }}
          />
        </Reveal>
        <div
          style={{
            flex: 1,
            marginTop: 44,
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 28,
            alignItems: "stretch",
          }}
        >
          {pairs.map((pair, pairIndex) => (
            <Reveal key={`${pair.head}-${pairIndex}`} delay={14 + pairIndex * 7} y={34}>
              <div
                style={{
                  height: "100%",
                  padding: "44px 46px",
                  borderRadius: 20,
                  border: `1px solid ${
                    pairIndex === 1 ? alpha(theme.accent, 0.55) : theme.line
                  }`,
                  backgroundColor:
                    pairIndex === 1
                      ? alpha(theme.accent, theme.dark ? 0.12 : 0.06)
                      : alpha(theme.ink, theme.dark ? 0.04 : 0.025),
                }}
              >
                <div
                  style={{
                    fontFamily: theme.font.mono,
                    fontSize: 15,
                    letterSpacing: 3,
                    textTransform: "uppercase",
                    color: pairIndex === 1 ? theme.accent : theme.muted,
                  }}
                >
                  {String(pairIndex + 1).padStart(2, "0")}
                </div>
                <div
                  style={{
                    marginTop: 20,
                    fontFamily: theme.font.display,
                    fontSize: 46,
                    lineHeight: 1.1,
                    letterSpacing: "-0.02em",
                    fontWeight: 600,
                    color: theme.ink,
                  }}
                >
                  {pair.head}
                </div>
                {pair.tail ? (
                  <p
                    style={{
                      margin: "20px 0 0",
                      fontFamily: theme.font.body,
                      fontSize: 24,
                      lineHeight: 1.5,
                      color: theme.muted,
                    }}
                  >
                    {pair.tail}
                  </p>
                ) : null}
              </div>
            </Reveal>
          ))}
        </div>
        {scene.subtitle ? (
          <Reveal delay={30}>
            <p
              style={{
                margin: "32px 0 0",
                fontFamily: theme.font.body,
                fontSize: 24,
                color: theme.muted,
              }}
            >
              {scene.subtitle}
            </p>
          </Reveal>
        ) : null}
      </div>
    </SceneCanvas>
  );
};

const ListScene: React.FC<{
  scene: StudioScene;
  theme: StudioTheme;
  index: number;
  total: number;
}> = ({ scene, theme, index, total }) => {
  const items = scene.bullets.filter((item) => item.trim().length > 0).slice(0, 5);
  return (
    <SceneCanvas
    theme={theme}
    index={index}
    total={total}
    glow
    video={scene.video}
    videoEffect={scene.effect}
  >
      <div style={{ height: "100%", display: "flex", flexDirection: "column", paddingTop: 20 }}>
        <Reveal>
          <Kicker theme={theme}>{scene.kicker || "ADIMLAR"}</Kicker>
        </Reveal>
        <Reveal delay={7}>
          <SceneTitle
            annotation={scene.annotation}
            text={scene.title}
            theme={theme}
            maxSize={76}
            withinWidth={1500}
            lineHeight={1.05}
            style={{ marginTop: 22 }}
          />
        </Reveal>
        <div style={{ flex: 1, marginTop: 40, display: "flex", flexDirection: "column" }}>
          {items.map((item, itemIndex) => (
            <Reveal key={`${item}-${itemIndex}`} delay={12 + itemIndex * 6} y={24}>
              <div
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  gap: 30,
                  padding: "24px 0",
                  borderTop: `1px solid ${theme.line}`,
                }}
              >
                <span
                  style={{
                    fontFamily: theme.font.mono,
                    fontSize: 20,
                    letterSpacing: 2,
                    color: theme.accent,
                    minWidth: 48,
                  }}
                >
                  {String(itemIndex + 1).padStart(2, "0")}
                </span>
                <span
                  style={{
                    fontFamily: theme.font.body,
                    fontSize: 34,
                    lineHeight: 1.35,
                    color: theme.ink,
                  }}
                >
                  {item}
                </span>
              </div>
            </Reveal>
          ))}
        </div>
        {scene.subtitle ? (
          <Reveal delay={30}>
            <p
              style={{
                margin: "24px 0 0",
                fontFamily: theme.font.body,
                fontSize: 24,
                color: theme.muted,
              }}
            >
              {scene.subtitle}
            </p>
          </Reveal>
        ) : null}
      </div>
    </SceneCanvas>
  );
};

const GalleryScene: React.FC<{
  scene: StudioScene;
  theme: StudioTheme;
  index: number;
  total: number;
}> = ({ scene, theme, index, total }) => {
  const media = [
    ...(scene.video ? [{ src: scene.video, video: true }] : []),
    ...scene.images.map((src) => ({ src, video: false })),
  ].slice(0, 4);
  const single = media.length <= 1;

  return (
    <SceneCanvas theme={theme} index={index} total={total} glow>
      <div
        style={{
          height: "100%",
          display: "flex",
          flexDirection: "column",
          paddingTop: 16,
        }}
      >
        <Reveal>
          <Kicker theme={theme}>{scene.kicker || "GALERİ"}</Kicker>
        </Reveal>
        <Reveal delay={7}>
          <SceneTitle
            annotation={scene.annotation}
            text={scene.title}
            theme={theme}
            maxSize={68}
            withinWidth={1500}
            lineHeight={1.04}
            style={{ marginTop: 22 }}
          />
        </Reveal>
        <div
          style={{
            flex: 1,
            marginTop: 34,
            display: "grid",
            gridTemplateColumns: single ? "1fr" : "1fr 1fr",
            gridTemplateRows:
              media.length > 2 ? "minmax(0, 1fr) minmax(0, 1fr)" : "minmax(0, 1fr)",
            gap: 22,
            minHeight: 0,
          }}
        >
          {media.length === 0 ? (
            <>
              <Placeholder theme={theme} height={0} />
              <Placeholder theme={theme} height={0} />
            </>
          ) : (
            media.map((item, mediaIndex) => (
              <Reveal
                key={`${item.src}-${mediaIndex}`}
                delay={14 + mediaIndex * 5}
                y={34}
                style={{
                  minHeight: 0,
                  height: "100%",
                  gridColumn:
                    media.length === 3 && mediaIndex === 2 ? "span 2" : undefined,
                }}
              >
                <div
                  style={{
                    position: "relative",
                    height: "100%",
                    minHeight: 0,
                    borderRadius: 18,
                    overflow: "hidden",
                    border: `1px solid ${theme.line}`,
                    backgroundColor: theme.panel,
                  }}
                >
                  <div style={{ position: "absolute", inset: 0 }}>
                    {item.video ? (
                      <EffectVideo src={item.src} theme={theme} effect={scene.effect} />
                    ) : (
                      <EffectImg
                        name="Studio gallery image"
                        src={item.src}
                        theme={theme}
                        effect={scene.effect}
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                          display: "block",
                        }}
                      />
                    )}
                  </div>
                </div>
              </Reveal>
            ))
          )}
        </div>
      </div>
    </SceneCanvas>
  );
};

const OutroScene: React.FC<{
  scene: StudioScene;
  theme: StudioTheme;
  index: number;
  total: number;
}> = ({ scene, theme, index, total }) => (
  <SceneCanvas
    theme={theme}
    index={index}
    total={total}
    glow
    video={scene.video}
    videoEffect={scene.effect}
  >
    <div
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
      }}
    >
      <Reveal>
        <Kicker theme={theme} style={{ justifyContent: "center" }}>
          {scene.kicker || "KAPANIŞ"}
        </Kicker>
      </Reveal>
      <Reveal delay={7} y={34}>
        <h2
          style={{
            margin: "28px 0 0",
            fontFamily: theme.font.display,
            fontSize: scene.title.length > 22 ? 104 : 126,
            lineHeight: 1.02,
            letterSpacing: "-0.03em",
            fontWeight: 600,
            color: theme.ink,
            whiteSpace: "pre-line",
          }}
        >
          {scene.title}
        </h2>
      </Reveal>
      <Reveal delay={15} style={{ marginTop: 32 }}>
        <Rule theme={theme} width={250} height={4} />
      </Reveal>
      <Reveal delay={21}>
        <p
          style={{
            margin: "30px 0 0",
            fontFamily: theme.font.body,
            fontSize: 30,
            color: theme.muted,
          }}
        >
          {scene.subtitle}
        </p>
      </Reveal>
    </div>
  </SceneCanvas>
);

export const SceneRenderer: React.FC<{
  scene: StudioScene;
  theme: StudioTheme;
  index: number;
  total: number;
}> = ({ scene, theme, index, total }) => {
  switch (scene.layout) {
    case "intro":
      return (
        <IntroScene
          scene={scene}
          theme={theme}
          index={index}
          total={total}
        />
      );
    case "feature":
      return (
        <FeatureScene
          scene={scene}
          theme={theme}
          index={index}
          total={total}
        />
      );
    case "split":
      return (
        <SplitScene
          scene={scene}
          theme={theme}
          index={index}
          total={total}
        />
      );
    case "stats":
      return (
        <StatsScene
          scene={scene}
          theme={theme}
          index={index}
          total={total}
        />
      );
    case "gallery":
      return (
        <GalleryScene
          scene={scene}
          theme={theme}
          index={index}
          total={total}
        />
      );
    case "quote":
      return (
        <QuoteScene
          scene={scene}
          theme={theme}
          index={index}
          total={total}
        />
      );
    case "compare":
      return (
        <CompareScene
          scene={scene}
          theme={theme}
          index={index}
          total={total}
        />
      );
    case "list":
      return (
        <ListScene
          scene={scene}
          theme={theme}
          index={index}
          total={total}
        />
      );
    case "outro":
      return (
        <OutroScene
          scene={scene}
          theme={theme}
          index={index}
          total={total}
        />
      );
    default:
      return null;
  }
};
