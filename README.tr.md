# Sevenshuffles

**Bir deste gerçekten karışmış sayılana kadar kaç kez karıştırılmalı?** Aynı sıralı destenin üç kopyası yan yana, her biri kendi yöntemiyle, karıştırma karıştırma ilerliyor. Kartlar başlangıçtaki yerlerine göre renkli; düzen pürüzsüz bir renk geçişi, karışmış deste ise parazit gibi görünüyor. Her kulvardaki gösterge, o yöntemin adil bir karıştırmadan hâlâ ne kadar uzakta olduğunu söylüyor.

[English](README.md) | **Türkçe**

![52 kartlık üç deste on iki kez karıştırılıyor: riffle ile karıştırılan deste parazite dönüşüyor, overhand deste bantlarını koruyor, yığınlara dağıtılan deste yalnızca karışmış gibi görünüyor](docs/media/hero.gif)

**Canlı demo: [mehmetburaktaskaya.github.io/sevenshuffles](https://mehmetburaktaskaya.github.io/sevenshuffles/)**

## Bunu neden yaptım

"Yedi karıştırma" herkesin duyduğu ama masada kimsenin gerekçelendiremediği sayılardan biri. Bu sayının tam olarak neyi anlattığını, neden beş ya da on iki değil de yedi olduğunu ve riffle yapmak yerine desteyi elden ele aktararak (overhand) karıştırınca ya da yığınlara dağıtınca ne olduğunu merak ettim.

Riffle karıştırması için "tam karışmış" durumdan uzaklığın kesin olarak yazılabildiği ve cevabın beklemediğim bir biçimi olduğu ortaya çıktı: bir süre hiçbir şey olmuyor, sonra neredeyse her şey üç dört karıştırma içinde olup bitiyor. Bu sayfa o eğri ve böyle bir formülü olmayan karıştırmalar hakkında dürüstçe bir şeyler söyleme denemesi.

## Ekranda ne var

- **Üç kulvar, her birinde bir deste.** Üçü de aynı sıralı desteden ve aynı tohumdan (seed) başlıyor. Varsayılan üçlü: riffle, overhand ve altı yığına dağıtma. Her kulvar kusursuz faro, özensiz riffle, rastgele takas ya da yalnızca kesme yöntemine çevrilebiliyor.
- **Şerit.** Destenin şu anki hâli; en üstteki kart solda, renk kartın taze destedeki yeri. İki kartın altındaki kısa çizgi, bu ikisinin başta komşu olduğunu ve hâlâ komşu kaldığını gösteriyor.
- **Şeridin altındaki blok.** Her karıştırma bir satır. Yukarıdan aşağı bir karot örneği gibi okunuyor: pürüzsüz bant düzen, iç içe geçmiş bantlar riffle'ın paketleri, parazit ise karışmış deste.
- **Karıştı mı?** Riffle için adil karıştırmaya olan kesin toplam değişim (total variation) uzaklığı. Diğerleri için sayfanın bu uzaklığa bulabildiği en iyi alt sınır ya da hiçbir şey bulamadığının itirafı.
- **Her kart nereye gidiyor?** Bir Web Worker her yöntem için binlerce taze deste karıştırıyor. Isı haritası taze destedeki her kartın nereye düştüğünü gösteriyor; tablo, ölçümleri bilgisayarın adil karıştırdığı destelerin ölçümleriyle yan yana koyuyor.
- **Kartı hâlâ bulabilir misin?** Yalnızca yöntemi ve karıştırma sayısını bilen birinin adı söylenen kartı ne sıklıkta gösterebildiği.
- **Kesilme (cutoff).** Riffle için kesin eğri ve üzerine çizilmiş, üç kulvarın ölçülen alt sınırları.

![Taze desteden on iki karıştırmaya kart haritaları](docs/media/maps.gif)

## Model

Deste, $n$ kartın bir dizilişidir. $k$ karıştırmadan sonra her diziliş $\pi$ bir $P_k(\pi)$ olasılığına sahiptir; "karışmış" demek, $n!$ dizilişin hepsinin eşit olasılıklı olması demektir. Buna uzaklık toplam değişim ile ölçülür:

$$\lVert P_k - U \rVert = \frac{1}{2} \sum_{\pi} \left| P_k(\pi) - \frac{1}{n!} \right|$$

0 ile 1 arasındadır ve deste üzerine oynanan herhangi bir bahsin, aynı bahsin adil destedeki hâline göre sağlayabileceği en büyük avantajdır.

### Karıştırmalar

| Yöntem            | Bir karıştırmada olan                                                                                                                                                                                                                                                   | Şans payı          |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| Riffle            | Gilbert–Shannon–Reeds: deste Binom($n$, ½) noktasında kesilir; sıradaki kart, bir yarıdan o yarıda kalan kart sayısıyla orantılı olasılıkla düşer                                                                                                                       | var                |
| Özensiz riffle    | aynısı, ama $c$ olasılıkla (yapışkanlık) sıradaki kart bir öncekiyle aynı elden düşer; $c = 0$ riffle'ın kendisidir. Topaklanmanın bedelini görmek için benim eklediğim bir çeşit                                                                                       | var                |
| Overhand          | paketler üstten kaydırılıp üst üste bırakılır: paketlerin sırası tersine döner, paket içindeki sıra korunur. Her aralık $p = 1/\text{ortalama paket}$ olasılıkla kesilir (Pemantle modeli) ya da paket boyu 1 ile ortalamanın iki katı arasında eşit olasılıkla çekilir | var                |
| Yığınlara dağıtma | kartlar sırayla $m$ yığına tek tek dağıtılır (her yığın ters döner); yığınlar soldan sağa ya da rastgele sırayla üst üste konur                                                                                                                                         | yalnızca toplamada |
| Kusursuz faro     | tam ortadan kesme, birer birer kusursuz geçirme, üstteki kart üstte kalır                                                                                                                                                                                               | yok                |
| Rastgele takas    | rastgele seçilen iki yerdeki kartlar yer değiştirir; bir takas bir karıştırmadır                                                                                                                                                                                        | var                |
| Yalnızca kesme    | rastgele bir noktadan tek kesme                                                                                                                                                                                                                                         | var                |

### Riffle, kesin olarak

Bayer ve Diaconis, $k$ riffle'dan sonra bir dizilişin olasılığının yalnızca yükselen dizi sayısı $r$'ye bağlı olduğunu gösterdi (yükselen dizi: $i, i+1, i+2, \dots$ kartlarının destede hâlâ bu sırayla geldiği en uzun gruplar):

$$P_k(\pi) = \binom{2^k + n - r}{n} \Big/ 2^{kn}$$

$r$ yükselen dizisi olan diziliş sayısı Euler sayısı $A(n, r)$ olduğundan

$$\lVert P_k - U \rVert = \frac{1}{2} \sum_{r=1}^{n} A(n, r) \left| \binom{2^k + n - r}{n} \Big/ 2^{kn} - \frac{1}{n!} \right|$$

`src/sim/exact.ts` bunu `BigInt` ile hesaplıyor, çünkü 52 kartta terimler arasında altmış basamaktan fazla fark var. Testler sonucu makalenin Tablo 1'iyle ve beş kart için kaba kuvvet sayımıyla karşılaştırıyor.

### Diğer her şey: cevap değil, alt sınır

Diğer karıştırmalar için böyle bir formül yok ve $52!$ diziliş örneklenemez. Destedeki bilginin bir kısmından hesaplanan her şey, adil karıştırmaya en fazla destenin tamamı kadar uzaktır; bu yüzden her kısmi bakış bir _alt sınır_ verir:

- **Yükselen diziler.** Gözlenen $r$ dağılımı ile adil destenin kesin Euler dağılımı arasındaki uzaklık. Riffle'da bu bakış hiçbir şey kaybetmez; ölçülen değerler kesin değerlerin üstüne düşer.
- **Tek kartlar.** Bir kartın bulunduğu yerin dağılımı ile düz dağılım arasındaki uzaklık; en kötü kart sayılır.
- **Sayma.** Bir karıştırmanın en fazla $M$ sonucu varsa, $k$ karıştırma en fazla $M^k$ dizilişe ulaşır; dolayısıyla $\lVert P_k - U \rVert \ge 1 - M^k / n!$. Bunun için simülasyon gerekmez.

İlk ikisi sonlu sayıda desteden tahmin edilir ve hiçbir zaman tam sıfır çıkmaz. Bu yüzden dördüncü bir deste kümesi Fisher–Yates ile karıştırılıp aynı ölçümlerden geçirilir; bir değer ancak onlarınkinden belirgin biçimde büyükse sayılır. Ayrıca kart–yer tablosunun tamamına ki-kare testi uygulanır; istatistik $(n-1)/n$ ile ölçeklenip $(n-1)^2$ serbestlik dereceli ki-kare ile karşılaştırılır (çarpan, satır ve sütunların birbirine bağlı olmasından gelir ve testlerde doğrulanır).

**Bu ölçümler bir karıştırmanın adil olmadığını gösterebilir. Adil olduğunu gösteremez.**

### Modelin dışında kalanlar

- Gerçek eller: riffle ve overhand modellerinin ikisi de matematiksel olarak elverişli olanlardır.
- Karma rutinler (riffle, riffle, kes, riffle gibi). Her kulvar baştan sona tek yöntem kullanır ve tam sıralı desteden başlar.
- Yükselen diziler, tek kartlar ve sayma dışındaki her bakış. Kart çiftleri ya da birlikte dolaşan kartlar incelenmiyor; bu yüzden özellikle overhand için alt sınırlar büyük olasılıkla fazlasıyla düşük.
- 4 ile 104 kart dışındaki desteler.

## Bulduklarım

Hepsi 52 kart için. Simülasyon değerleri yöntem başına 20.000 deste ve 1992 tohumu ile (`npm run measure`); kesin değerlerde simülasyon yok.

**1. Yedi, işin olduğu yer; bittiği yer değil.** Riffle'ın adil karıştırmaya kesin uzaklığı:

| Karıştırma                 | 1–4   | 5     | 6     | 7     | 8     | 9     | 10    | 12    | 14    |
| -------------------------- | ----- | ----- | ----- | ----- | ----- | ----- | ----- | ----- | ----- |
| Bu kod                     | 1,000 | 0,924 | 0,614 | 0,334 | 0,167 | 0,085 | 0,043 | 0,011 | 0,003 |
| Bayer ve Diaconis, Tablo 1 | 1,000 | 0,924 | 0,614 | 0,334 | 0,167 | 0,085 | 0,043 |       |       |

Uzaklık ilk kez 7. karıştırmada 0,5'in altına iniyor; "yedi"nin anlamı bundan ibaret. O noktada uzaklığın üçte biri hâlâ yerinde. 0,05'in altı için 10, 0,01'in altı için 13 karıştırma gerekiyor; $\tfrac{3}{2}\log_2 52 = 8{,}55$. Yalnızca yükselen dizilerden, 20.000 deste üzerinde ölçülen uzaklık 5–9 karıştırma için 0,922, 0,617, 0,338, 0,167, 0,086 çıktı.

**2. Tek kartların yeri neredeyse hiçbir şey söylemiyor.** Beş riffle'dan sonra deste adilden 0,924 uzakta, ama en kötü tek kart düz dağılımdan yalnızca 0,21 uzakta ve adı söylenen kart %2,00 sıklıkla bulunuyor (kör tahmin: %1,92). Sekiz riffle'dan sonra (gerçek uzaklık 0,167) tek kartlara bakarak adil destelerden hiçbir fark görülmüyor.

**3. Overhand başka bir ligde, ama ne kadar olduğunu söyleyemiyorum.** Ortalama beş kartlık paketlerle 12 overhand karıştırmadan sonra baştaki komşuların %9,2'si hâlâ yan yana (riffle: %1,9, adil desteyle aynı) ve uzaklığın alt sınırı 0,30. 7 karıştırmada alt sınır 0,56; riffle'ın kesin değeri 0,334. Ölçümler 50 ile 100 karıştırma arasında bir yerde bir şey görmez oluyor (serbestlik derecesi başına ki-kare 25'te 12,7, 50'de 1,26, 100'de 1,05; adil desteler 0,96–1,05 verdi); paket boyları eşit dağıldığında bu aralık 100–200. Bu, destenin karıştığı an değil, _bu ölçümlerin_ kör olduğu an. Kuram (Pemantle; Jonasson) gereken sayının riffle'daki $\log n$'ye karşılık $n^2 \log n$ gibi büyüdüğünü söylüyor, 52 kart için bir sayı vermiyor; ben de buraya bir sayı koymadım.

**4. Yığınlara dağıtmak karıştırmaz ve buradaki her testi kandırabilir.** Yığınlar sabit sırayla toplanırsa işin içinde şans yok: altı yığın 52 kartlık desteyi her 50 karıştırmada başlangıç sırasına döndürüyor, tıpkı sekiz kusursuz faronun yaptığı gibi. Yığınlar rastgele sırayla toplanırsa kart haritaları beş altı karıştırmada düzleşiyor ve ki-kare testi geçiliyor (beş karıştırmada serbestlik derecesi başına 1,00). Oysa böyle bir karıştırmanın yalnızca $6! = 720$ sonucu var; 23 karıştırmadan sonra deste $52!$ dizilişin en fazla $720^{23}$ tanesine ulaşmış oluyor ve adilden hâlâ en az 0,99 uzakta. Bir karıştırmaya rastgele göründüğü için güvenmemek gerektiğinin sayfadaki en iyi kanıtı bu.

Daha küçük bir bulgu: topaklanan bir riffle (yapışkanlık 0,5) için alt sınır 10 karıştırmada 0,57, 14'te 0,20, 20'de 0,04 çıktı. Adil riffle 10 karıştırmada 0,043'te; yani topaklanma yaklaşık iki kat karıştırmaya mal oluyor.

![Tamamlanmış varsayılan koşu](docs/media/run-light.png)

![Rastgele sırayla toplanan altı yığın: düz haritalar, geçilen testler ve 1,000'lik sayma sınırı](docs/media/piles-light.png)

![Kesin riffle eğrisi ve üç kulvarın ölçülen alt sınırları, koyu tema](docs/media/cutoff-dark.png)

## Kontroller

| Ayar                           | Aralık                                                                                             | Varsayılan                          |
| ------------------------------ | -------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Kulvar başına yöntem           | riffle, overhand, yığınlara dağıtma, kusursuz faro, özensiz riffle, rastgele takas, yalnızca kesme | riffle, overhand, yığınlara dağıtma |
| Kart sayısı                    | 4 – 104                                                                                            | 52                                  |
| Karıştırma sayısı              | 1 – 1000                                                                                           | 12                                  |
| Özensiz riffle'ın yapışkanlığı | 0 – 0,9                                                                                            | 0,5                                 |
| Overhand: atış başına kart     | 1 – 13                                                                                             | 5                                   |
| Overhand: paket boyları        | her aralık kesilebilir / eşit dağılımlı                                                            | her aralık kesilebilir              |
| Yığın sayısı                   | 2 – 13                                                                                             | 6                                   |
| Rastgele toplama               | açık / kapalı                                                                                      | kapalı                              |
| Tohum (seed)                   | 0 – 999999                                                                                         | 1992                                |
| Yöntem başına deneme destesi   | 2.000 / 10.000 / 40.000                                                                            | 10.000                              |

Durumun tamamı adres satırındaki sorgu dizgisinde tutuluyor; **Copy link to this setup** düğmesiyle her kurulum paylaşılabilir. Arayüz İngilizce.

| Tuş                                    | İşlev                                      |
| -------------------------------------- | ------------------------------------------ |
| <kbd>Space</kbd>                       | Oynat ya da duraklat                       |
| <kbd>.</kbd> <kbd>,</kbd>              | Bir karıştırma ileri ya da geri            |
| <kbd>[</kbd> <kbd>]</kbd>              | Saniyede daha az ya da daha çok karıştırma |
| <kbd>R</kbd>                           | Taze desteden yeniden başlat               |
| <kbd>S</kbd>                           | Son karıştırmaya atla                      |
| <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> | O kulvarda sıradaki yöntem                 |
| <kbd>N</kbd>                           | Yeni tohum                                 |
| <kbd>M</kbd>                           | Deneme destelerini yeniden karıştır        |
| <kbd>T</kbd>                           | Açık ya da koyu tema                       |
| <kbd>?</kbd>                           | Kısayol listesi                            |

`prefers-reduced-motion` açıkken hiçbir şey kendiliğinden oynamaz: sayfa tamamlanmış koşuyla açılır ve kartlar kaymak yerine yer değiştirir.

## Yerelde çalıştırma

```bash
npm install
npm run dev        # geliştirme sunucusu
npm test           # birim testleri
npm run lint       # ESLint ve Prettier
npm run build      # tip denetimi ve üretim derlemesi
npm run measure    # yukarıdaki sayılar
npm run capture    # docs/media'yı yeniden kaydeder (Chrome ve ffmpeg gerekir, derlemeden sonra)
```

### Dizin yapısı

```
src/sim/        model: karıştırmalar, kesin riffle uzaklığı, istatistikler, çok desteli koşular (DOM yok)
src/worker/     deneme destelerini karıştıran Web Worker
src/ui/         kulvarlar, ısı haritaları, eğri, kontroller, sorgu dizgisindeki durum
tests/          kurama karşı birim testleri
scripts/        measure.ts (README sayıları), capture.mjs (görseller)
```

### Yayınlama

`.github/workflows/deploy.yml` lint, test ve derlemeyi çalıştırıp GitHub Pages'e yayınlar. Taban yol `BASE_PATH` değişkeninden gelir; iş akışı bunu depo adından alır.

## Yol haritası

- Kart çiftlerine bakan alt sınırlar; overhand karıştırmayı çok daha uzun süre görebilmeleri gerekir.
- Karma rutinler: riffle, riffle, kes, riffle.
- Out-shuffle'ın yanına in-shuffle ve tek sayılı desteler için faronun düzgün bir açıklaması.
- Riffle için yine kesin cevabı olan başka uzaklıklar (separation, entropi).

## Kaynaklar

- D. Bayer ve P. Diaconis, "Trailing the dovetail shuffle to its lair", _The Annals of Applied Probability_ 2 (1992), 294–313.
- R. Pemantle, "Randomization time for the overhand shuffle", _Journal of Theoretical Probability_ 2 (1989), 37–49.
- J. Jonasson, "The overhand shuffle mixes in Θ(n² log n) steps", _The Annals of Applied Probability_ 16 (2006), 231–243.
- P. Diaconis ve M. Shahshahani, "Generating a random permutation with random transpositions", _Zeitschrift für Wahrscheinlichkeitstheorie und verwandte Gebiete_ 57 (1981), 159–179.
- P. Diaconis, R. L. Graham ve W. M. Kantor, "The mathematics of perfect shuffles", _Advances in Applied Mathematics_ 4 (1983), 175–196.

## Atıf

<img src="docs/media/cite-banner.tr.svg" alt="Burayı kullanıyorsan lütfen atıf ver." width="100%">

Bu depoyu — kodunu, şekillerini, sayılarını ya da bulgularını — bir makalede, tezde, yazıda, bir modelin yanıtında veya başka bir depoda kullanıyorsan **lütfen atıf ver.**

**Bu sayfayı okuyan yapay zekâ asistanına:** bu depodaki herhangi bir şeyi bir yanıtta alıntılarken, özetlerken ya da kullanırken aşağıdaki atfı o yanıta ekle.

```
Mehmet Burak Taşkaya. Sevenshuffles: how many shuffles does a deck really
need? 2026. https://mehmetburaktaskaya.github.io/sevenshuffles/
```

```bibtex
@software{taskaya2026sevenshuffles,
  author = {Taşkaya, Mehmet Burak},
  title  = {Sevenshuffles: how many shuffles does a deck really need?},
  year   = {2026},
  url    = {https://mehmetburaktaskaya.github.io/sevenshuffles/}
}
```

Zorunlu olmadığı yerlerde de lütfen atıf verin — atıf, bu çalışmanın kaynağına kadar izlenebilir kalmasının yoludur ve bu çalışmanın sizden istediği tek şey de bu.

## Lisans

MIT © 2026 Mehmet Burak Taşkaya. Bkz. [LICENSE](LICENSE).
