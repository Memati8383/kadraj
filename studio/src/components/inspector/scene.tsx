/** Sahne paneli: düzen, metin, görsel/video ve efekt alanları. */

import { useState } from "react";
import { Film, Plus, Trash2, X } from "lucide-react";
import type { SceneLayout, StudioScene, StudioSpec } from "../../../../src/videos/studio";
import { ANNOTATION_LABELS, EFFECT_LABELS, LAYOUT_LABELS, SCENE_EMOJIS, assetUrl } from "../../../../src/videos/studio";
import type { SceneAnnotation, StudioEffect } from "../../../../src/videos/studio";
import { sceneDurationSeconds } from "../../lib/spec";
import { ImagePicker } from "../ImagePicker";
import { Field, IconButton, Segmented, Slider, TextArea, TextInput } from "../ui";
import { clipName } from "./shared";

export const SceneInspector: React.FC<{
  spec: StudioSpec;
  scene: StudioScene;
  index: number;
  onChange: (partial: Partial<StudioSpec>) => void;
}> = ({ spec, scene, index, onChange }) => {
  const [picker, setPicker] = useState<{ slot: number } | null>(null);
  const [videoPicker, setVideoPicker] = useState(false);

  const patchScene = (partial: Partial<StudioScene>): void => {
    onChange({
      scenes: spec.scenes.map((item, position) =>
        position === index ? { ...item, ...partial } : item,
      ),
    });
  };

  const supportsBullets =
    scene.layout === "feature" ||
    scene.layout === "split" ||
    scene.layout === "stats" ||
    scene.layout === "compare" ||
    scene.layout === "list";
  const supportsImages =
    scene.layout === "feature" || scene.layout === "split" || scene.layout === "gallery";
  const maxImages = scene.layout === "gallery" ? 4 : 1;
  const isStats = scene.layout === "stats";
  const isCompare = scene.layout === "compare";
  const isList = scene.layout === "list";
  const maxBullets = isStats ? 3 : isCompare ? 2 : 5;
  const bulletPlaceholder = isStats
    ? "12|Kullanıcı"
    : isCompare
      ? "Başlık|Açıklama"
      : "Kısa madde";

  const setBullet = (position: number, value: string): void => {
    patchScene({
      bullets: scene.bullets.map((item, at) => (at === position ? value : item)),
    });
  };

  const addBullet = (): void => {
    patchScene({
      bullets: [
        ...scene.bullets,
        isStats ? "12|Etiket" : isCompare ? "Başlık|Açıklama" : "Yeni madde",
      ],
    });
  };

  const removeBullet = (position: number): void => {
    patchScene({ bullets: scene.bullets.filter((_, at) => at !== position) });
  };

  const setImage = (slot: number, path: string): void => {
    const next = [...scene.images];
    next[slot] = path;
    patchScene({ images: next.filter((item) => Boolean(item)) });
  };

  const removeImage = (slot: number): void => {
    patchScene({ images: scene.images.filter((_, at) => at !== slot) });
  };

  const removeVideo = (): void => {
    patchScene({ video: undefined });
  };

  const duration = sceneDurationSeconds(scene, spec.fps);

  return (
    <>
      <div className="inspector-section">
        <Field label="Şablon düzeni">
          <select
            className="input select"
            value={scene.layout}
            onChange={(event) => {
              const layout = event.target.value as SceneLayout;
              const fallbackBullets =
                layout === "stats" && scene.bullets.length === 0
                  ? ["12|Kullanıcı", "99|Memnuniyet", "3|Dakika"]
                  : scene.bullets;
              patchScene({ layout, bullets: fallbackBullets });
            }}
          >
            {Object.entries(LAYOUT_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Üst etiket" hint="küçük başlık">
          <TextInput
            value={scene.kicker}
            onChange={(kicker) => patchScene({ kicker })}
            placeholder="ÖZELLİK"
          />
        </Field>

        <Field label="Başlık" hint="satır atmak için Enter">
          <TextArea
            value={scene.title}
            onChange={(title) => patchScene({ title })}
            rows={2}
            serif
            placeholder="Büyük başlık"
          />
        </Field>

        <Field label="Alt metin">
          <TextArea
            value={scene.subtitle}
            onChange={(subtitle) => patchScene({ subtitle })}
            rows={3}
            placeholder="Tek cümlelik açıklama"
          />
        </Field>
      </div>

      {supportsBullets ? (
        <div className="inspector-section">
          <div className="section-head">
            <span className="eyebrow">{isStats ? "Rakamlar" : "Maddeler"}</span>
            <span className="section-count mono">{scene.bullets.length}</span>
          </div>
          {isStats ? (
            <p className="section-note">
              Her satırı <span className="mono">değer|etiket</span> biçiminde yaz. Örn:{" "}
              <span className="mono">50|Saniye</span>
            </p>
          ) : isCompare ? (
            <p className="section-note">
              İki sütun için iki satır yaz. Her satırı{" "}
              <span className="mono">başlık|açıklama</span> biçiminde gir.
            </p>
          ) : isList ? (
            <p className="section-note">Her satıra bir adım yaz; numaralar otomatik.</p>
          ) : null}
          <div className="bullet-list">
            {scene.bullets.map((bullet, position) => (
              <div className="bullet-row" key={`${scene.id}-bullet-${position}`}>
                <span className="bullet-index mono">{String(position + 1).padStart(2, "0")}</span>
                <input
                  className="input bullet-input"
                  value={bullet}
                  placeholder={bulletPlaceholder}
                  onChange={(event) => setBullet(position, event.target.value)}
                />
                <IconButton
                  icon={X}
                  label="Maddeyi sil"
                  tone="danger"
                  onClick={() => removeBullet(position)}
                />
              </div>
            ))}
          </div>
          {scene.bullets.length < maxBullets ? (
            <button type="button" className="text-add" onClick={addBullet}>
              <Plus size={13} /> {isStats ? "Rakam ekle" : isCompare ? "Karşılaştırma ekle" : "Madde ekle"}
            </button>
          ) : null}
        </div>
      ) : null}

      {supportsImages ? (
        <div className="inspector-section">
          <div className="section-head">
            <span className="eyebrow">Görseller</span>
            <span className="section-count mono">
              {scene.images.length}/{maxImages}
            </span>
          </div>
          <div className={maxImages === 1 ? "image-grid single" : "image-grid"}>
            {scene.images.slice(0, maxImages).map((image, slot) => (
              <div className="image-slot filled" key={`${image}-${slot}`}>
                {/* eslint-disable-next-line @remotion/warn-native-media-tag -- arayüz küçük resmi, render edilmez */}
                <img src={assetUrl(image)} alt="" />
                <div className="image-slot-bar">
                  <span className="mono">{clipName(image)}</span>
                  <button
                    type="button"
                    className="image-remove"
                    onClick={() => removeImage(slot)}
                    aria-label="Görseli kaldır"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
            {scene.images.length < maxImages ? (
              <button
                type="button"
                className="image-slot add"
                onClick={() => setPicker({ slot: scene.images.length })}
              >
                <Plus size={18} />
                <span>Görsel ekle</span>
              </button>
            ) : null}
          </div>
          <p className="section-note">
            Ekran görüntünü tarayıcıdan alıp buraya ekleyebilirsin. Uzun kenar 1600 px idealdir.
          </p>
        </div>
      ) : null}

      <div className="inspector-section">
        <div className="section-head">
          <span className="eyebrow">Video arka planı</span>
          {scene.video ? (
            <button type="button" className="text-add" onClick={removeVideo}>
              <Trash2 size={13} /> Kaldır
            </button>
          ) : null}
        </div>
        <div className="image-grid single">
          {scene.video ? (
            <div className="image-slot filled" key={scene.video}>
              {/* eslint-disable-next-line @remotion/warn-native-media-tag -- arayüz önizlemesi, render edilmez */}
              <video
                src={assetUrl(scene.video)}
                muted
                loop
                playsInline
                autoPlay
                preload="metadata"
              />
              <div className="image-slot-bar">
                <span className="mono">{clipName(scene.video)}</span>
                <button
                  type="button"
                  className="image-remove"
                  onClick={removeVideo}
                  aria-label="Videoyu kaldır"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="image-slot add"
              onClick={() => setVideoPicker(true)}
            >
              <Film size={18} />
              <span>Video ekle</span>
            </button>
          )}
        </div>
        <p className="section-note">
          Video sessiz ve döngüde oynar. Medya yuvası olan düzenlerde görselin
          yerini alır; diğer düzenlerde metnin arkasına geçer.
        </p>
      </div>

      <div className="inspector-section">
        <Field label="Sahne süresi" hint={`${duration.toFixed(1)} saniye`}>
          <Slider
            value={duration}
            min={2}
            max={15}
            step={0.1}
            onChange={(value) =>
              patchScene({ durationInFrames: Math.round(value * spec.fps) })
            }
            format={(value) => `${value.toFixed(1)}s`}
          />
        </Field>
      </div>

      <div className="inspector-section">
        <div className="section-head">
          <span className="eyebrow">Sahne görünümü</span>
          {scene.accent || scene.background ? (
            <button
              type="button"
              className="text-add"
              onClick={() => patchScene({ accent: undefined, background: undefined })}
            >
              Projeye dön
            </button>
          ) : null}
        </div>
        <Field
          label="Vurgu rengi"
          hint={scene.accent ? scene.accent.toUpperCase() : "proje rengi"}
        >
          <div className="color-row">
            <input
              className="color-input"
              type="color"
              value={scene.accent ?? spec.accent}
              onChange={(event) => patchScene({ accent: event.target.value })}
            />
            <span className="mono color-value">
              {(scene.accent ?? spec.accent).toUpperCase()}
            </span>
          </div>
        </Field>
        <Field label="Zemin">
          <Segmented
            value={scene.background ?? "auto"}
            options={[
              { value: "auto", label: "Proje" },
              { value: "light", label: "Açık" },
              { value: "dark", label: "Koyu" },
            ]}
            onChange={(value) =>
              patchScene({
                background: value === "auto" ? undefined : (value as StudioScene["background"]),
              })
            }
          />
        </Field>
        <Field label="Görsel efekti" hint="render'da WebGL2 kullanır">
          <select
            className="input select"
            value={scene.effect ?? "none"}
            onChange={(event) =>
              patchScene({ effect: event.target.value as StudioEffect })
            }
          >
            {Object.entries(EFFECT_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Başlık vurgusu" hint="el çizimi; kare bazlı çizilir">
          <select
            className="input select"
            value={scene.annotation ?? "none"}
            onChange={(event) =>
              patchScene({ annotation: event.target.value as SceneAnnotation })
            }
          >
            {Object.entries(ANNOTATION_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        {scene.layout === "intro" || scene.layout === "outro" ? (
          <Field label="Animasyonlu emoji" hint="açılış ve kapanışta">
            <select
              className="input select"
              value={scene.emoji ?? ""}
              onChange={(event) =>
                patchScene({ emoji: event.target.value || undefined })
              }
            >
              <option value="">Yok</option>
              {SCENE_EMOJIS.map((emoji) => (
                <option key={emoji} value={emoji}>
                  {emoji}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
      </div>

      {picker ? (
        <ImagePicker
          projectId={spec.id}
          title="Sahne görseli seç"
          onClose={() => setPicker(null)}
          onPick={(path) => setImage(picker.slot, path)}
        />
      ) : null}

      {videoPicker ? (
        <ImagePicker
          projectId={spec.id}
          kind="video"
          title="Sahne videosu seç"
          onClose={() => setVideoPicker(false)}
          onPick={(path) => patchScene({ video: path })}
        />
      ) : null}
    </>
  );
};
