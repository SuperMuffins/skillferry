# SkillFerry yol haritası

Tek bir SKILL.md dosyasını farklı kodlama araçlarında kullanmak ve kopyalar arasındaki değişiklikleri kuruluma zarar vermeden görmek istiyoruz.

## 1. Yerel sürüm · 0.1.0

- Üç örnek iş akışını listele ve kurmadan önce içeriği göster.
- Proje klasöründe kurulum önizlemesi yap. Mevcut dosyaları koru.
- Yerel skill'ler arasındaki farkları ve eksik kopyaları raporla.
- Paket içeriğini, Windows davranışını ve hata durumlarını test et.

Başarı ölçütü olarak boş bir projede kurulumun tekrarlanabilmesini ve elle değiştirilen kopyanın korunmasını kullanacağız.

## 2. Antigravity ve otomatik denetim · 0.2.0

- Antigravity, Codex ve Cursor aynı `.agents/skills` kopyasını kullanıyor. `--target all` ayrıca Claude Code için bir kopya oluşturuyor.
- Windows üzerinde Antigravity CLI 1.6.7 ile `cli-compat` kurulumu ve `/cli-compat` çağrısı doğrulandı. Denemede CLI, skill başlığını doğru okudu ve JSON çıktısını bozan ilerleme mesajlarını tespit etti.
- `audit --json` çıktı biçimi ve dönüş kodları için otomatik testler eklendi.

## 3. Yayın hazırlığı

- Gerçek projelerde Codex, Claude Code ve Cursor keşfini tek tek dene. Sürüm ve işletim sistemiyle sonuçları kaydet.
- Önce iki kullanıcıyla ilk kurulum denemesi yap. Takıldıkları adımları düzelt.
- İlk sürümün kurulum deneyimini GitHub üzerinden doğrula. npm yayınını ayrıca değerlendir.

## 4. Topluluk

- CONTRIBUTING.md dosyasındaki ilk işleri yeniden üretim adımları ve kabul testleriyle GitHub'a taşı.
- Gerçek bir sorunu çözen katkıları incele. İlk beş katkının ardından tekrarlayan zorluklara göre rehberi güncelle.
- Projeyi kullanan açık depoları ve doğrulanmış kullanım örneklerini izinli şekilde belgele.

## 5. Kullanıcı taleplerine göre

Birden çok dosya içeren skill'ler, taşınabilir MCP yapılandırma örnekleri ve framework şablonlarını ayrı sürümlerde değerlendireceğiz. Önceliği gerçek kullanım örnekleri belirleyecek.
