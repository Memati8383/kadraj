/**
 * Klavye kısayolu bağlamı.
 *
 * Editör kısayolları yalnızca metin alanları dışında, açık bir modal yokken ve
 * başka bir bileşen olayı tüketmemişken çalışır.
 */
export type ShortcutContext = {
  tag: string;
  role: string | null;
  modalOpen: boolean;
  defaultPrevented: boolean;
  contentEditable?: boolean;
};

const TEXT_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);

const ACTIVATION_TAGS = new Set(["BUTTON", "A", "SUMMARY"]);

const ACTIVATION_ROLES = new Set([
  "button",
  "tab",
  "link",
  "menuitem",
  "checkbox",
  "radio",
  "switch",
  "option",
]);

export const shouldHandleShortcut = ({
  tag,
  modalOpen,
  defaultPrevented,
  contentEditable = false,
}: ShortcutContext): boolean => {
  if (defaultPrevented || modalOpen) {
    return false;
  }
  if (contentEditable || TEXT_TAGS.has(tag)) {
    return false;
  }
  return true;
};

/**
 * Space tuşu, odaklanmış bir düğme/sekme/bağlantı üzerindeyken tarayıcının
 * kendi etkinleştirme davranışına bırakılır; oynatma yalnızca tuval/boş alanda
 * çalışır (V-04).
 */
export const isSpaceActivationTarget = ({
  tag,
  role,
}: Pick<ShortcutContext, "tag" | "role">): boolean => {
  if (ACTIVATION_TAGS.has(tag)) {
    return true;
  }
  return role !== null && ACTIVATION_ROLES.has(role);
};

/** Sayfada açık bir modal/dialog var mı? */
export const isModalOpen = (doc: Document | null = typeof document === "undefined" ? null : document): boolean =>
  doc !== null && doc.querySelector('[role="dialog"], [aria-modal="true"]') !== null;

/**
 * Kullanıcıya gösterilen kısayol tablosu.
 *
 * `hint` alanı düğmelerin gerçekten bağlandığı yeri gösterir; tablo ile
 * tuş işleyicisi birbirinden kopmasın diye `shortcuts.test.mts` her `hint`
 * metninin `Editor.tsx` içinde geçtiğini doğrular.
 */
export type ShortcutEntry = {
  keys: string[];
  description: string;
  hint: string;
};

export type ShortcutGroup = {
  id: string;
  title: string;
  entries: ShortcutEntry[];
};

export const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    id: "oynatma",
    title: "Oynatma",
    entries: [
      { keys: ["Boşluk"], description: "Oynat / duraklat", hint: 'event.code === "Space"' },
      { keys: ["←"], description: "Bir kare geri", hint: 'event.key === "ArrowLeft"' },
      { keys: ["→"], description: "Bir kare ileri", hint: 'event.key === "ArrowRight"' },
      {
        keys: ["Shift", "←/→"],
        description: "Bir saniye geri / ileri",
        hint: "event.shiftKey",
      },
      { keys: ["Home"], description: "Başa dön", hint: 'event.key === "Home"' },
      { keys: ["End"], description: "Sona git", hint: 'event.key === "End"' },
      { keys: ["M"], description: "Sesi aç / kıs", hint: 'event.key.toLowerCase() === "m"' },
    ],
  },
  {
    id: "duzenleme",
    title: "Düzenleme",
    entries: [
      { keys: ["Ctrl", "Z"], description: "Geri al", hint: 'event.key.toLowerCase() === "z"' },
      { keys: ["Ctrl", "Y"], description: "Yinele", hint: 'event.key.toLowerCase() === "y"' },
      {
        keys: ["Ctrl", "C"],
        description: "Seçili sahneyi kopyala",
        hint: 'event.key.toLowerCase() === "c"',
      },
      {
        keys: ["Ctrl", "V"],
        description: "Kopyalanan sahneyi yapıştır",
        hint: 'event.key.toLowerCase() === "v"',
      },
      { keys: ["Delete"], description: "Seçili sahneyi sil", hint: 'event.key === "Delete"' },
    ],
  },
  {
    id: "yardim",
    title: "Yardım",
    entries: [
      {
        keys: ["?"],
        description: "Kısayol listesini açar",
        hint: 'event.key === "?"',
      },
      {
        keys: ["Esc"],
        description: "Açık pencereyi kapat",
        hint: 'event.key === "Escape"',
      },
    ],
  },
];
