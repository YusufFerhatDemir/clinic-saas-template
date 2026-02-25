---
name: setup-site
description: Interactive clinic site setup wizard. Guides non-technical users through configuring their clinic SaaS platform with natural language questions.
version: 1.0.0
date: 2026-02-24
---

# Setup Site — Interactive Clinic Builder

Bu skill, klinik SaaS template'ini kullanıcının ihtiyaçlarına göre yapılandırır.
Kullanıcı koddan anlamaz — her şey doğal dilde, adım adım yapılır.

## Tetiklenme

- Kullanıcı `/setup-site` yazdığında
- Proje ilk açıldığında ve `template.config.json` → `configured: false` olduğunda
- Kullanıcı "siteyi kur", "başla", "setup" gibi bir şey söylediğinde

## Akış

### Faz 1: Keşif (Discovery)

Soruları GRUPLAR halinde sor (tek tek değil — kullanıcıyı yormamak için).

**Grup 1 — Kimlik & Marka:**
```
Önce klinik bilgilerinizle başlayalım:

1. Klinik/site adınız nedir?
   Örnek: "MediCare Klinik", "Dent Plus", "Dr. Ayşe Yılmaz"

2. URL için kısa bir ad (slug) seçelim — sadece küçük harf ve tire:
   Örnek: "medicare", "dent-plus", "dr-ayse"

3. Site adresiniz ne olacak?
   Örnek: "medicare-clinic.com" (henüz almadıysanız sorun değil, sonra ayarlarız)

4. Destek e-posta adresiniz?
   Örnek: "destek@medicare-clinic.com"

5. Ana marka renginiz? (hex kodu veya renk adı)
   Örnek: "#2563EB" (mavi), "#DC2626" (kırmızı), "#059669" (yeşil)
   💡 Emin değilseniz "mavi" gibi bir renk adı söyleyin, ben hex kodunu bulurum.
```

**Grup 2 — İş Modeli:**
```
Şimdi klinik işleyişinizi anlayalım:

6. Klinik ne iş yapıyor? (uzmanlık alanı)
   Örnek: "Diş kliniği", "Göz merkezi", "Genel sağlık"

7. Hastalarınız siteden ne yapabilsin? (birden fazla seçebilirsiniz)
   a) Randevu alsın
   b) Online ödeme yapsın
   c) Doktorlarla mesajlaşsın
   d) Belgelerini görsün (raporlar, reçeteler)
   e) Profilini düzenlesin

8. Ödeme nasıl alınsın?
   a) Her ziyarette ayrı ödeme
   b) Aylık abonelik
   c) Her ikisi de
   d) Online ödeme istemiyorum

9. Randevular nasıl olsun?
   a) Sadece yüzyüze
   b) Sadece online (video görüşme)
   c) Her ikisi de
```

**Grup 3 — Dil & Bölge:**
```
Dil ve bölge ayarları:

10. Sitenin varsayılan dili?
    a) Türkçe
    b) İngilizce
    c) Almanca

11. Karanlık mod (dark mode) desteği olsun mu?
    a) Evet
    b) Hayır
    c) Kullanıcının sistem ayarına göre

12. Ülke kodu? (telefon numaraları için)
    Örnek: "+90" (Türkiye), "+49" (Almanya), "+1" (ABD)
```

**Grup 4 — Opsiyonel Özellikler:**
```
Son olarak, hangi ekstra özellikleri istediğinizi sorayım.
Her birinin ne olduğunu kısaca açıklıyorum:

📱 SMS Bildirimleri — Randevu hatırlatma, doğrulama kodları SMS ile gelsin
   [Varsayılan: Açık] — Açık mı kalsın?

🎥 Video Görüşme — Doktor-hasta online görüntülü görüşme
   [Varsayılan: Kapalı] — İster misiniz?

📅 Google Calendar — Randevular otomatik Google Calendar'a eklensin
   [Varsayılan: Kapalı] — İster misiniz?

📄 PDF Fatura — Otomatik PDF fatura oluşturma
   [Varsayılan: Kapalı] — İster misiniz?

🔐 İki Faktörlü Doğrulama (2FA) — Ekstra güvenlik katmanı
   [Varsayılan: Açık] — Açık mı kalsın?

👆 Şifresiz Giriş (Passkey) — Parmak izi veya yüz tanıma ile giriş
   [Varsayılan: Kapalı] — İster misiniz?

🗑️ GDPR Hesap Silme — Kullanıcılar hesabını tamamen silebilsin
   [Varsayılan: Açık] — Açık mı kalsın?

💬 Destek Sistemi — Kullanıcılar destek talebi açabilsin
   [Varsayılan: Açık] — Açık mı kalsın?

📨 Mesajlaşma — Doktor-hasta arasında mesajlaşma
   [Varsayılan: Açık] — Açık mı kalsın?
```

### Faz 2: Onay

Tüm yanıtlar toplandıktan sonra özet göster:

```
Harika! İşte seçimlerinizin özeti:

🏥 Klinik: {name}
🌐 Domain: {domain}
🎨 Renk: {color}
🌍 Dil: {language}
📱 SMS: {yes/no}
🎥 Video: {yes/no}
...

Bu bilgiler doğru mu? Değiştirmek istediğiniz bir şey var mı?
```

### Faz 3: Yapılandırma

Onay sonrası:

1. `template.config.json` dosyasını güncelle
2. `scripts/setup.sh` ile tüm {{placeholder}} değerlerini değiştir:
   ```bash
   ./scripts/setup.sh \
     --clinic-name "{name}" \
     --app-slug "{slug}" \
     --app-url "{domain}" \
     --support-email "{email}" \
     --brand-color "{color}" \
     --country-code "{code}"
   ```
3. Seçilmeyen opsiyonel özelliklerin dosyalarını sil
4. Kullanıcıya ilerlemeyi göster

### Faz 4: Servis Kurulumu

`setup-guides/` dizinindeki rehberleri sırayla takip et:

1. Her servis için: "Şimdi {servis} kurulumuna geçiyoruz" de
2. Playwright MCP ile tarayıcı aç
3. Kullanıcıya sadece "Lütfen giriş yapın" de
4. Gerisini otomatik yap
5. Key/token'ları otomatik kaydet

### Faz 5: Build & Deploy

1. Migration'ları deploy et
2. Edge function'ları deploy et
3. `npm install && npm run build`
4. `npm run typecheck && npm run lint`
5. İlk commit ve push → CI/CD otomatik deploy

### Faz 6: Doğrulama

1. `grep -ri "dripfy" .` → 0 sonuç olmalı
2. Staging URL'e erişim kontrolü
3. Login testi
4. Kullanıcıya final özeti göster

## Hata Durumları

- Servis kurulumu başarısız → kullanıcıya basit dille açıkla, tekrar dene
- Build hatası → otomatik düzelt, kullanıcıyı bilgilendir
- Placeholder kaldı → tespit et, düzelt
- Kullanıcı "bilmiyorum" derse → makul varsayılan öner

## Kurallar

- ASLA teknik jargon kullanma (kullanıcı developer değil)
- Her adımda ne yaptığını kısaca açıkla
- Hata olursa panik yapma — çöz ve devam et
- Gruplar halinde sor, tek tek sorma
- Her fazı tamamlayınca kısa kutlama mesajı ver
