# A/01 — Teslimden önce MP4 doğrulaması

Karar: Boyut ve ses tek başına geçerli video kanıtı değildir. Sessiz çıktı da
ffprobe gerektirir. Tek geçişte video kare sayısı ve beklenen sesin çözülebilirliği
kontrol edilir. Ara M4A yalnız ses denetiminden geçer. ffprobe stdin'i süreç
katmanında kapatılır. Eksik araç veya bozuk çıktı mux hatasıdır; dosya korunur,
done verilmez. Ek çözme maliyeti A/04 bütçesinde ölçülmelidir.
