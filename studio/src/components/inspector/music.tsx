/** Müzik paneli: parça seçimi, ses düzeyi ve ducking. */

import { useState } from "react";
import { Music2, Pause, Play, Plus, Trash2 } from "lucide-react";
import type { StudioSpec } from "../../../../src/videos/studio";
import { previewClock, trackExtension, trackFolder, trackName } from "../../lib/audio";
import { useAudioPreview } from "../../lib/useAudioPreview";
import { AudioPicker } from "../AudioPicker";
import { Button, Field, IconButton, Segmented, Slider } from "../ui";
import { clipName } from "./shared";

export const MusicInspector: React.FC<{
  spec: StudioSpec;
  onChange: (partial: Partial<StudioSpec>) => void;
}> = ({ spec, onChange }) => {
  const [picker, setPicker] = useState(false);
  const preview = useAudioPreview();
  const music = spec.music;
  const active = Boolean(music) && preview.path === music?.src;
  const muted = music ? trackName(clipName(music.src).replace(/\.[^.]+$/, "")) : "";

  const removeMusic = (): void => {
    preview.stop();
    onChange({ music: null });
  };

  return (
    <>
      <div className="inspector-section">
        <p className="section-note">
          Tüm video boyunca döngüde çalan tek parça. Ses seviyesini kısık tutmak konuşmayı
          öne çıkarır.
        </p>

        {music ? (
          <div className={active && preview.playing ? "music-card playing" : "music-card"}>
            <div className="music-head">
              <button
                type="button"
                className="music-play"
                aria-label={active && preview.playing ? "Müziği duraklat" : "Müziği dinle"}
                onClick={() => preview.toggle(music.src)}
              >
                {active && preview.playing ? <Pause size={14} /> : <Play size={14} />}
              </button>
              <div className="music-copy">
                <span className="music-title">{muted}</span>
                <span className="music-meta mono">
                  {trackExtension(music.src)} · {trackFolder(music.src)} · döngü
                </span>
              </div>
              <IconButton
                icon={Trash2}
                label="Müziği kaldır"
                tone="danger"
                onClick={removeMusic}
              />
            </div>

            <div className="music-strip">
              <span className="music-time mono">
                {active ? previewClock(preview.position) : "0:00"}
              </span>
              <span className="music-scrub">
                <span
                  className="music-scrub-fill"
                  style={{
                    width: `${active && preview.duration > 0 ? (preview.position / preview.duration) * 100 : 0}%`,
                  }}
                />
              </span>
              <span className="music-time mono">
                {active && preview.duration > 0 ? previewClock(preview.duration) : "—"}
              </span>
            </div>

            <div className="music-mix">
              <span className="eyebrow">Miks</span>
              <Field label="Ses seviyesi" hint={`${Math.round(music.volume * 100)}%`}>
                <Slider
                  value={music.volume}
                  min={0}
                  max={1}
                  onChange={(volume) => onChange({ music: { ...music, volume } })}
                  format={(value) => `${Math.round(value * 100)}%`}
                />
              </Field>
              <Field
                label="Giriş fade"
                hint={`${(music.fadeInSeconds ?? 0).toFixed(1)} sn`}
              >
                <Slider
                  value={music.fadeInSeconds ?? 0}
                  min={0}
                  max={5}
                  step={0.1}
                  onChange={(value) => onChange({ music: { ...music, fadeInSeconds: value } })}
                  format={(value) => `${value.toFixed(1)}s`}
                />
              </Field>
              <Field
                label="Çıkış fade"
                hint={`${(music.fadeOutSeconds ?? 0).toFixed(1)} sn`}
              >
                <Slider
                  value={music.fadeOutSeconds ?? 0}
                  min={0}
                  max={5}
                  step={0.1}
                  onChange={(value) => onChange({ music: { ...music, fadeOutSeconds: value } })}
                  format={(value) => `${value.toFixed(1)}s`}
                />
              </Field>
              <Field
                label="Konuşurken kıs"
                hint={music.ducking === false ? "kapalı" : `%${Math.round((music.duckAmount ?? 0.5) * 100)} seviye`}
              >
                <Segmented
                  value={music.ducking === false ? "off" : "on"}
                  options={[
                    { value: "on", label: "Otomatik" },
                    { value: "off", label: "Kapalı" },
                  ]}
                  onChange={(value) =>
                    onChange({ music: { ...music, ducking: value === "on" } })
                  }
                />
              </Field>
              {music.ducking !== false ? (
                <Field
                  label="Ducking seviyesi"
                  hint={`${Math.round((music.duckAmount ?? 0.5) * 100)}%`}
                >
                  <Slider
                    value={music.duckAmount ?? 0.5}
                    min={0.1}
                    max={0.9}
                    step={0.05}
                    onChange={(value) => onChange({ music: { ...music, duckAmount: value } })}
                    format={(value) => `${Math.round(value * 100)}%`}
                  />
                </Field>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="empty-card">
            <Music2 size={22} />
            <div className="empty-copy">
              <span className="eyebrow">Parça yok</span>
              <p>
                Kütüphaneyi aç, parçaları dinleyerek karşılaştır. Seçtiğin parça videonun
                tamamında döngüde çalar.
              </p>
            </div>
            <Button
              variant="primary"
              icon={Plus}
              onClick={() => {
                preview.stop();
                setPicker(true);
              }}
              full
            >
              Müzik seç
            </Button>
          </div>
        )}

        {music ? (
          <Button
            variant="quiet"
            icon={Music2}
            onClick={() => {
              preview.stop();
              setPicker(true);
            }}
            full
          >
            Parça değiştir
          </Button>
        ) : null}
      </div>

      {picker ? (
        <AudioPicker
          mode="music"
          projectId={spec.id}
          title="Müzik seç"
          onClose={() => setPicker(false)}
          onPick={(path) => {
            preview.stop();
            onChange({
              music: music
                ? { ...music, src: path }
                : { src: path, volume: 0.16, ducking: true, duckAmount: 0.5 },
            });
          }}
        />
      ) : null}
    </>
  );
};
