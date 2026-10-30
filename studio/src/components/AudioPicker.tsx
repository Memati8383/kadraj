import { useEffect, useMemo, useState } from "react";
import { toMessage } from "../lib/errors";
import {
  Check,
  HardDriveUpload,
  Loader2,
  Pause,
  Play,
  Plus,
  Search,
} from "lucide-react";
import type { AssetItem } from "../lib/api";
import { api } from "../lib/api";
import {
  ROLE_LABELS,
  classifyAudio,
  previewClock,
  trackExtension,
  trackName,
  type AudioRole,
} from "../lib/audio";
import { useAudioPreview } from "../lib/useAudioPreview";
import { STUDIO_SFX } from "../../../src/videos/studio";
import { Button, Modal } from "./ui";

type Mode = "music" | "voice" | "sfx";
type SfxCategory = "all" | "click" | "transition" | "accent";

const SFX_CATEGORY_LABELS: Record<SfxCategory, string> = {
  all: "Tüm efektler",
  click: "Tıklama",
  transition: "Geçiş",
  accent: "Vurgu",
};

const sfxCategory = (item: AssetItem): Exclude<SfxCategory, "all"> => {
  const name = `${item.label} ${item.path}`.toLowerCase();
  if (/click|tap|tick|ui|buton|button/.test(name)) {
    return "click";
  }
  if (/riser|whoosh|swoosh|transition|swipe|whip|gecis|geçiş/.test(name)) {
    return "transition";
  }
  return "accent";
};

type Props = {
  projectId: string;
  mode: Mode;
  title?: string;
  onClose: () => void;
  onPick: (path: string) => void;
};

const MODE_COPY: Record<
  Mode,
  { title: string; subtitle: string; apply: string }
> = {
  music: {
    title: "Müzik kütüphanesi",
    subtitle:
      "Dinle, karşılaştır, seç. Seçilen parça tüm video boyunca döngüde çalar.",
    apply: "Müzik olarak kullan",
  },
  voice: {
    title: "Hazır sesler",
    subtitle: "Kayıtlı seslendirmeleri önizleyip oynatma imlecine ekle.",
    apply: "Seslendirme ekle",
  },
  sfx: {
    title: "Efekt kütüphanesi",
    subtitle: "Geçiş ve vurgu seslerini önizleyip oynatma imlecine ekle.",
    apply: "Efekt ekle",
  },
};

const ROLE_ORDER: Record<Mode, AudioRole[]> = {
  music: ["music", "sfx", "voice"],
  voice: ["voice", "sfx", "music"],
  sfx: ["sfx", "music", "voice"],
};

const groupOf = (path: string): string => path.split("/")[0] || "Diğer";

export const AudioPicker: React.FC<Props> = ({
  projectId,
  mode,
  title,
  onClose,
  onPick,
}) => {
  const [library, setLibrary] = useState<AssetItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("all");
  const [role, setRole] = useState<"all" | AudioRole>(mode);
  const [category, setCategory] = useState<SfxCategory>("all");
  const [selected, setSelected] = useState<string | null>(null);
  const preview = useAudioPreview();
  const copy = MODE_COPY[mode];

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .listAssets()
      .then((assets) => {
        if (cancelled) {
          return;
        }
        /*
         * Paketle gelen efektler (`public/sfx/`) kütüphanenin başına eklenir;
         * böylece çevrimdışıyken de seçilebilir ve projeye kopyalanmaz.
         */
        const bundled: AssetItem[] =
          mode === "sfx"
            ? STUDIO_SFX.map((preset) => ({
                path: preset.src,
                label: preset.label,
                group: "Kadraj efektleri",
              }))
            : [];
        setLibrary([...bundled, ...assets.audio]);
        if (
          assets.audio.filter((item) => classifyAudio(item) === mode).length ===
          0
        ) {
          setRole("all");
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(toMessage(reason));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [mode]);

  const roleCounts = useMemo(() => {
    const counts: Record<"all" | AudioRole, number> = {
      all: library.length,
      music: 0,
      sfx: 0,
      voice: 0,
    };
    for (const item of library) {
      counts[classifyAudio(item)] += 1;
    }
    return counts;
  }, [library]);

  const groups = useMemo(
    () =>
      Array.from(new Set(library.map((item) => item.group || "Diğer"))).sort(),
    [library],
  );

  const visible = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("tr-TR");
    const order = ROLE_ORDER[mode];
    return library
      .filter((item) => {
        if (group !== "all" && (item.group || "Diğer") !== group) {
          return false;
        }
        if (role !== "all" && classifyAudio(item) !== role) {
          return false;
        }
        if (
          mode === "sfx" &&
          category !== "all" &&
          classifyAudio(item) === "sfx" &&
          sfxCategory(item) !== category
        ) {
          return false;
        }
        if (!term) {
          return true;
        }
        return (
          item.label.toLocaleLowerCase("tr-TR").includes(term) ||
          item.path.toLocaleLowerCase("tr-TR").includes(term)
        );
      })
      .sort((left, right) => {
        const byRole =
          order.indexOf(classifyAudio(left)) -
          order.indexOf(classifyAudio(right));
        if (byRole !== 0) {
          return byRole;
        }
        const byGroup = left.group.localeCompare(right.group);
        return byGroup !== 0 ? byGroup : left.label.localeCompare(right.label);
      });
  }, [library, group, role, query, mode, category]);

  const selectedItem = library.find((item) => item.path === selected) ?? null;
  const previewing = (path: string): boolean =>
    preview.path === path && preview.playing;

  const choose = (item: AssetItem): void => {
    setError(null);
    setSelected(item.path);
    if (preview.path !== item.path || !preview.playing) {
      preview.toggle(item.path);
    }
  };

  const resolve = async (path: string): Promise<string | null> => {
    if (!path.startsWith("studio/") || path.startsWith(`studio/${projectId}/`)) {
      return path;
    }
    // Başka projeden seçilen sesi bu projeye kopyala; sahiplik devralınır.
    setError(null);
    setImporting(true);
    try {
      return await api.importAsset(projectId, path, "audio");
    } catch (reason) {
      setError(toMessage(reason));
      return null;
    } finally {
      setImporting(false);
    }
  };

  const apply = async (): Promise<void> => {
    if (!selected) {
      return;
    }
    const path = await resolve(selected);
    if (!path) {
      return;
    }
    preview.stop();
    onPick(path);
    onClose();
  };

  const addDirect = async (path: string): Promise<void> => {
    const resolved = await resolve(path);
    if (!resolved) {
      return;
    }
    preview.stop();
    onPick(resolved);
    onClose();
  };

  const upload = async (): Promise<void> => {
    setError(null);
    try {
      const file = await api.pickFile("audio");
      if (!file) {
        return;
      }
      setImporting(true);
      const relative = await api.importAsset(projectId, file, "audio");
      const label = (relative.split("/").pop() ?? relative).replace(
        /\.[^.]+$/,
        "",
      );
      const item: AssetItem = {
        path: relative,
        label,
        group: groupOf(relative),
      };
      setLibrary((current) => [
        ...current.filter((entry) => entry.path !== relative),
        item,
      ]);
      setQuery("");
      setGroup("all");
      setRole("all");
      setCategory("all");
      setSelected(relative);
      preview.toggle(relative);
    } catch (reason) {
      setError(toMessage(reason));
    } finally {
      setImporting(false);
    }
  };

  const selectChip = role === "all" ? "Tümü" : ROLE_LABELS[role];

  return (
    <Modal
      title={title ?? copy.title}
      subtitle={copy.subtitle}
      onClose={onClose}
      width={720}
      footer={
        <div className="audio-foot">
          {selectedItem ? (
            <div className="audio-player">
              <button
                type="button"
                className="player-toggle"
                aria-label={
                  previewing(selectedItem.path) ? "Duraklat" : "Önizle"
                }
                onClick={() => preview.toggle(selectedItem.path)}
              >
                {previewing(selectedItem.path) ? (
                  <Pause size={14} />
                ) : (
                  <Play size={14} />
                )}
              </button>
              <div className="player-body">
                <div className="player-line">
                  <span className="player-name">
                    {trackName(selectedItem.label)}
                  </span>
                  <span className="player-time mono">
                    {previewClock(
                      preview.path === selectedItem.path ? preview.position : 0,
                    )}{" "}
                    /{" "}
                    {previewClock(
                      preview.path === selectedItem.path ? preview.duration : 0,
                    )}
                  </span>
                </div>
                <input
                  className="slider player-scrub"
                  type="range"
                  min={0}
                  max={Math.max(
                    0.1,
                    preview.path === selectedItem.path ? preview.duration : 0.1,
                  )}
                  step={0.05}
                  disabled={
                    preview.path !== selectedItem.path || preview.duration === 0
                  }
                  value={
                    preview.path === selectedItem.path
                      ? Math.min(preview.position, preview.duration || 0)
                      : 0
                  }
                  aria-label="Önizleme konumu"
                  onChange={(event) => preview.seek(Number(event.target.value))}
                  style={
                    {
                      "--fill": `${
                        (preview.path === selectedItem.path &&
                        preview.duration > 0
                          ? preview.position / preview.duration
                          : 0) * 100
                      }%`,
                    } as React.CSSProperties
                  }
                />
              </div>
            </div>
          ) : (
            <p className="player-empty">Önizlemek için bir parçaya tıkla.</p>
          )}

          <div className="audio-foot-actions">
            <span className="audio-foot-note mono">
              {visible.length} parça · {selectChip.toLocaleLowerCase("tr-TR")}
            </span>
            <div className="audio-foot-buttons">
              <Button
                variant="quiet"
                icon={HardDriveUpload}
                onClick={upload}
                disabled={importing}
              >
                {importing ? "Kopyalanıyor…" : "Dosya yükle"}
              </Button>
              <Button
                variant="primary"
                icon={Check}
                onClick={() => {
                  void apply();
                }}
                disabled={!selected}
              >
                {copy.apply}
              </Button>
            </div>
          </div>
        </div>
      }
    >
      {error ? <div className="alert">{error}</div> : null}
      {preview.error ? <div className="alert">{preview.error}</div> : null}

      <div className="audio-browser">
        <div className="audio-toolbar">
          <label className="audio-search">
            <Search size={13} />
            <input
              className="input"
              value={query}
              placeholder="Parça ya da dosya ara…"
              spellCheck={false}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <div className="chip-row" role="group" aria-label="Tür">
            {(["all", "music", "voice", "sfx"] as const).map((key) => (
              <button
                key={key}
                type="button"
                className={role === key ? "chip active" : "chip"}
                onClick={() => setRole(key)}
              >
                {key === "all" ? "Tümü" : ROLE_LABELS[key]}
                <span className="chip-count mono">{roleCounts[key]}</span>
              </button>
            ))}
          </div>
        </div>

        {mode === "sfx" ? (
          <div className="chip-row categories" role="group" aria-label="Efekt türü">
            {(Object.keys(SFX_CATEGORY_LABELS) as SfxCategory[]).map((key) => (
              <button
                key={key}
                type="button"
                className={category === key ? "chip ghost active" : "chip ghost"}
                onClick={() => setCategory(key)}
              >
                {SFX_CATEGORY_LABELS[key]}
              </button>
            ))}
          </div>
        ) : null}

        {groups.length > 1 ? (
          <div className="chip-row groups" role="group" aria-label="Klasör">
            <button
              type="button"
              className={group === "all" ? "chip ghost active" : "chip ghost"}
              onClick={() => setGroup("all")}
            >
              Bütün klasörler
            </button>
            {groups.map((name) => (
              <button
                key={name}
                type="button"
                className={group === name ? "chip ghost active" : "chip ghost"}
                onClick={() => setGroup(name)}
              >
                {name}
              </button>
            ))}
          </div>
        ) : null}

        {loading ? (
          <div className="loading-row">
            <Loader2 size={16} className="spin" /> Kütüphane taranıyor…
          </div>
        ) : visible.length === 0 ? (
          <div className="track-empty">
            <p>Bu filtreye uyan ses yok.</p>
            <button
              type="button"
              className="text-add"
              onClick={() => {
                setQuery("");
                setRole("all");
                setGroup("all");
                setCategory("all");
              }}
            >
              Filtreyi temizle
            </button>
          </div>
        ) : (
          <div className="track-list" role="listbox" aria-label="Ses parçaları">
            {visible.map((item, index) => {
              const itemRole = classifyAudio(item);
              const isSelected = selected === item.path;
              return (
                <div
                  key={item.path}
                  role="option"
                  aria-selected={isSelected}
                  tabIndex={0}
                  className={`track-row${isSelected ? " selected" : ""}${
                    previewing(item.path) ? " playing" : ""
                  }`}
                  onClick={() => choose(item)}
                  onDoubleClick={() => {
                    void addDirect(item.path);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      choose(item);
                    } else if (event.key === " ") {
                      event.preventDefault();
                      setSelected(item.path);
                      preview.toggle(item.path);
                    }
                  }}
                  title={item.path}
                >
                  <span className="track-no mono">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <button
                    type="button"
                    className="track-play"
                    aria-label={previewing(item.path) ? "Duraklat" : "Önizle"}
                    onClick={(event) => {
                      event.stopPropagation();
                      setSelected(item.path);
                      preview.toggle(item.path);
                    }}
                  >
                    {previewing(item.path) ? (
                      <Pause size={11} />
                    ) : (
                      <Play size={11} />
                    )}
                  </button>
                  <span className="track-copy">
                    <span className="track-name">{trackName(item.label)}</span>
                    <span className="track-meta mono">
                      {trackExtension(item.path)} · {item.group || "Diğer"}
                    </span>
                  </span>
                  {previewing(item.path) ? (
                    <span className="track-eq" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                      <i />
                    </span>
                  ) : null}
                  <span className={`track-tag ${itemRole}`}>
                    {ROLE_LABELS[itemRole]}
                  </span>
                  <button
                    type="button"
                    className="track-add"
                    aria-label="Doğrudan ekle"
                    title="Doğrudan ekle"
                    onClick={(event) => {
                      event.stopPropagation();
                      void addDirect(item.path);
                    }}
                  >
                    <Plus size={12} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
};
