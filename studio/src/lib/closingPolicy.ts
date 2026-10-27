/**
 * Modal kapanış politikası.
 *
 * `onBeforeClose` verilmemişse kapanış her zaman serbesttir. Verilmişse yalnızca
 * açıkça `true` dönen bir yanıt kapanışa izin verir; `false`, hata veya beklenmeyen
 * bir değer paneli açık tutar.
 */
export type BeforeClose = () => boolean | Promise<boolean>;

export const evaluateCloseRequest = async (
  onBeforeClose?: BeforeClose,
): Promise<boolean> => {
  if (!onBeforeClose) {
    return true;
  }
  try {
    return (await onBeforeClose()) === true;
  // Onay üretilemezse kapanış engellenir; veri kaybı sessizce kabul edilmez.
  } catch {
    return false;
  }
};
