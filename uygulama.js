const FIREBASE_URL = "https://ms124-kampanya-default-rtdb.europe-west1.firebasedatabase.app";
const YEREL_ANAHTAR = "ms124_panel_kayit_v1";

const AKTIF_SITE_URL = window.location.protocol.startsWith("http")
  ? window.location.origin + window.location.pathname
  : "https://ibrahimbayrak06.github.io/ms124-kampanya-analiz/";

const baslangicVerisi = {
  kampanyalar: [
    {
      id: 101,
      ad: "Google Arama Ağı - Ana Kampanya",
      kanal: "Google Ads",
      hedefUrl: AKTIF_SITE_URL,
      model: "CPC",
      gosterim: 520,
      tiklanma: 44,
      maliyet: 165,
      gelir: 540
    },
    {
      id: 102,
      ad: "Yerel Haber Sitesi 728x90 Banner",
      kanal: "Banner Reklam",
      hedefUrl: AKTIF_SITE_URL,
      model: "CPM",
      gosterim: 2100,
      tiklanma: 35,
      maliyet: 110,
      gelir: 290
    },
    {
      id: 103,
      ad: "Blog Tanıtım Yazısı Text Link",
      kanal: "Text Link",
      hedefUrl: AKTIF_SITE_URL,
      model: "CPC",
      gosterim: 780,
      tiklanma: 29,
      maliyet: 75,
      gelir: 220
    },
    {
      id: 104,
      ad: "YouTube 15sn Tanıtım Videosu",
      kanal: "Video Reklam",
      hedefUrl: AKTIF_SITE_URL,
      model: "CPM",
      gosterim: 1340,
      tiklanma: 38,
      maliyet: 130,
      gelir: 380
    },
    {
      id: 105,
      ad: "Broşür ve Katalog QR Yönlendirme",
      kanal: "QR Code",
      hedefUrl: AKTIF_SITE_URL,
      model: "CPA",
      gosterim: 240,
      tiklanma: 22,
      maliyet: 45,
      gelir: 175
    },
    {
      id: 106,
      ad: "Referans ve Satış Ortaklığı Linki",
      kanal: "Satış Ortaklığı",
      hedefUrl: AKTIF_SITE_URL,
      model: "CPA",
      gosterim: 890,
      tiklanma: 31,
      maliyet: 90,
      gelir: 340
    }
  ],
  loglar: [
    {
      tarih: "08.12.2026 21:45",
      kaynak: "utm_source=google (CPC)",
      kampanya: "Google Arama Ağı - Ana Kampanya",
      cihaz: "Masaüstü",
      tur: "Google Ads Tıklaması"
    }
  ],
  ekstraDonusum: 5
};

let veriDurumu = yerelOku();
let barGrafik = null;
let pastaGrafik = null;

function kanalEtiketi(kanal) {
  return kanal === "Google AdWords" ? "Google Ads" : kanal;
}

function yerelOku() {
  try {
    const kayit = localStorage.getItem(YEREL_ANAHTAR);
    if (kayit) return JSON.parse(kayit);
  } catch (e) {}
  return JSON.parse(JSON.stringify(baslangicVerisi));
}

async function buluttanCek() {
  if (!FIREBASE_URL) return;
  try {
    const taban = FIREBASE_URL.replace(/\/$/, "");
    const cevap = await fetch(taban + "/ms124_veri.json");
    if (cevap.ok) {
      const gelen = await cevap.json();
      if (gelen && Array.isArray(gelen.kampanyalar)) {
        veriDurumu = gelen;
        localStorage.setItem(YEREL_ANAHTAR, JSON.stringify(veriDurumu));
      }
    }
  } catch (e) {}
}

async function veriyiKaydet() {
  localStorage.setItem(YEREL_ANAHTAR, JSON.stringify(veriDurumu));
  if (!FIREBASE_URL) return;
  try {
    const taban = FIREBASE_URL.replace(/\/$/, "");
    await fetch(taban + "/ms124_veri.json", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(veriDurumu)
    });
  } catch (e) {}
}

function cihazAdi() {
  return /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) ? "Mobil" : "Masaüstü";
}

function tarihSaat() {
  return new Date().toLocaleString("tr-TR", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit"
  });
}

// Görünüm Geçişleri (Vitrin <-> Analiz Paneli)
function gorunumAc(hedef) {
  const vitrin = document.getElementById("vitrinView");
  const panel = document.getElementById("panelView");

  if (hedef === "panel") {
    vitrin.classList.add("d-none");
    panel.classList.remove("d-none");
    grafikleriGuncelle();
  } else {
    panel.classList.add("d-none");
    vitrin.classList.remove("d-none");
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// Gelen tıklamaları ziyaretçiye uyarı göstermeden arka planda kaydet
async function gelenTrafigiIsle() {
  const params = new URLSearchParams(window.location.search);
  const gitId = params.get("git");
  const gclid = params.get("gclid");
  const utmSource = (params.get("utm_source") || "").toLowerCase();
  const utmCampaign = params.get("utm_campaign") || "google_ads";

  if (gitId) {
    const kampanya = veriDurumu.kampanyalar.find(k => String(k.id) === String(gitId));
    if (kampanya) {
      kampanya.gosterim += 1;
      kampanya.tiklanma += 1;
      veriDurumu.loglar.unshift({
        tarih: tarihSaat(),
        kaynak: kanalEtiketi(kampanya.kanal) + " (?git=" + kampanya.id + ")",
        kampanya: kampanya.ad,
        cihaz: cihazAdi(),
        tur: "Kampanya Tıklaması"
      });
      await veriyiKaydet();

      const temizHedef = (kampanya.hedefUrl || "").replace(/\/$/, "");
      const temizAktif = AKTIF_SITE_URL.replace(/\/$/, "");

      if (temizHedef && temizHedef !== temizAktif) {
        document.getElementById("yonlendirmeEkrani").classList.remove("d-none");
        document.getElementById("yonlendirmeMesaj").textContent = "Hedef adrese yönlendiriliyorsunuz...";
        setTimeout(() => { window.location.href = kampanya.hedefUrl; }, 800);
        return;
      }
    }
  }

  if (gclid || utmSource === "google") {
    const googleKamp = veriDurumu.kampanyalar.find(
      k => k.kanal === "Google Ads" || k.kanal === "Google AdWords"
    );
    if (googleKamp) {
      googleKamp.gosterim += 1;
      googleKamp.tiklanma += 1;
      googleKamp.maliyet = Number((googleKamp.maliyet + 2.25).toFixed(2));
    }
    veriDurumu.loglar.unshift({
      tarih: tarihSaat(),
      kaynak: gclid ? "Google Ads (GCLID)" : "utm_source=google (" + utmCampaign + ")",
      kampanya: googleKamp ? googleKamp.ad : "Google Ads",
      cihaz: cihazAdi(),
      tur: "Google Ads Tıklaması"
    });
    await veriyiKaydet();
  }
}

function formatSayi(s) {
  return Math.round(s).toLocaleString("tr-TR");
}

function arayuzuCiz() {
  const filtre = document.getElementById("filtreKanal").value;
  const gosterilecek = filtre === "TUMU"
    ? veriDurumu.kampanyalar
    : veriDurumu.kampanyalar.filter(k => kanalEtiketi(k.kanal) === filtre);

  let topGosterim = 0, topTiklanma = 0, topMaliyet = 0, topGelir = 0;

  veriDurumu.kampanyalar.forEach(k => {
    topGosterim += Number(k.gosterim);
    topTiklanma += Number(k.tiklanma);
    topMaliyet += Number(k.maliyet);
    topGelir += Number(k.gelir);
  });

  const ortCtr = topGosterim > 0 ? ((topTiklanma / topGosterim) * 100).toFixed(2) : "0.00";
  const netRoi = topMaliyet > 0 ? (((topGelir - topMaliyet) / topMaliyet) * 100).toFixed(1) : "0.0";
  const topDonusum = Math.round(topTiklanma * 0.05) + Number(veriDurumu.ekstraDonusum || 0);

  document.getElementById("kartGosterim").textContent = formatSayi(topGosterim);
  document.getElementById("kartTiklanma").textContent = formatSayi(topTiklanma);
  document.getElementById("kartCtr").textContent = "%" + ortCtr;
  document.getElementById("kartMaliyet").textContent = formatSayi(topMaliyet) + " TL";
  document.getElementById("kartGelir").textContent = formatSayi(topGelir) + " TL";
  document.getElementById("kartRoi").textContent = "%" + netRoi;
  document.getElementById("kartDonusum").textContent = formatSayi(topDonusum);

  // Kampanya Tablosu
  const tablo = document.getElementById("kampanyaTablo");
  tablo.innerHTML = "";

  gosterilecek.forEach(k => {
    const ctr = k.gosterim > 0 ? ((k.tiklanma / k.gosterim) * 100).toFixed(2) : "0.00";
    const cpc = k.tiklanma > 0 ? (k.maliyet / k.tiklanma).toFixed(2) : "0.00";
    const roi = k.maliyet > 0 ? (((k.gelir - k.maliyet) / k.maliyet) * 100).toFixed(1) : "0.0";
    const karli = Number(roi) >= 0;

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td class="fw-semibold">${k.ad}</td>
      <td><span class="badge bg-light text-dark border">${kanalEtiketi(k.kanal)}</span></td>
      <td>${k.model}</td>
      <td>${formatSayi(k.gosterim)}</td>
      <td class="fw-bold text-primary">${formatSayi(k.tiklanma)}</td>
      <td>%${ctr}</td>
      <td>${cpc} TL</td>
      <td>${formatSayi(k.maliyet)} TL</td>
      <td>${formatSayi(k.gelir)} TL</td>
      <td class="fw-bold ${karli ? "text-success" : "text-danger"}">%${roi}</td>
      <td><span class="badge ${karli ? "bg-success" : "bg-danger"}">${karli ? "Kârlı" : "Zarar"}</span></td>
      <td class="text-center">
        <button class="btn btn-outline-primary btn-sm py-0 px-2 me-1" onclick="aracaSec(${k.id})">Link / QR</button>
        <button class="btn btn-outline-danger btn-sm py-0 px-2" onclick="kampanyaSil(${k.id})">Sil</button>
      </td>
    `;
    tablo.appendChild(tr);
  });

  // Trafik Logları
  document.getElementById("logTablo").innerHTML = veriDurumu.loglar.slice(0, 12).map(l => {
    const temizKaynak = (l.kaynak || "").replace("Google AdWords", "Google Ads");
    const temizTur = l.tur === "Gerçek Link Tıklaması" ? "Kampanya Tıklaması" : l.tur;
    return `
      <tr>
        <td>${l.tarih}</td>
        <td><code>${temizKaynak}</code></td>
        <td>${l.kampanya}</td>
        <td>${l.cihaz}</td>
        <td><span class="badge bg-success-subtle text-success border border-success-subtle">${temizTur}</span></td>
      </tr>
    `;
  }).join("");

  aracListesiniDoldur();
  hiyerarsiCiz(topGosterim, topTiklanma, topDonusum);
  grafikleriGuncelle();
}

function grafikleriGuncelle() {
  if (typeof Chart === "undefined") return;

  const etiketler = veriDurumu.kampanyalar.map(k => kanalEtiketi(k.kanal));
  const maliyetler = veriDurumu.kampanyalar.map(k => Number(k.maliyet));
  const gelirler = veriDurumu.kampanyalar.map(k => Number(k.gelir));
  const tiklamalar = veriDurumu.kampanyalar.map(k => Number(k.tiklanma));

  const ctx1 = document.getElementById("kanalGrafik");
  if (barGrafik) barGrafik.destroy();
  barGrafik = new Chart(ctx1, {
    type: "bar",
    data: {
      labels: etiketler,
      datasets: [
        { label: "Maliyet (TL)", data: maliyetler, backgroundColor: "#ffc107" },
        { label: "Gelir (TL)", data: gelirler, backgroundColor: "#198754" }
      ]
    },
    options: { responsive: true, plugins: { legend: { position: "top" } } }
  });

  const ctx2 = document.getElementById("roiGrafik");
  if (pastaGrafik) pastaGrafik.destroy();
  pastaGrafik = new Chart(ctx2, {
    type: "doughnut",
    data: {
      labels: etiketler,
      datasets: [{
        data: tiklamalar,
        backgroundColor: ["#0d6efd", "#0dcaf0", "#6f42c1", "#fd7e14", "#20c997", "#198754"]
      }]
    },
    options: { responsive: true, plugins: { legend: { position: "bottom" } } }
  });
}

function aracListesiniDoldur() {
  const secici = document.getElementById("aracKampanyaSec");
  const oncekiSecim = secici.value;
  secici.innerHTML = veriDurumu.kampanyalar.map(k =>
    `<option value="${k.id}">${k.ad} (${kanalEtiketi(k.kanal)})</option>`
  ).join("");

  if (oncekiSecim && veriDurumu.kampanyalar.some(k => String(k.id) === String(oncekiSecim))) {
    secici.value = oncekiSecim;
  }
  aracKodlariniUret();
}

function aracKodlariniUret() {
  const seciliId = document.getElementById("aracKampanyaSec").value;
  const kamp = veriDurumu.kampanyalar.find(k => String(k.id) === String(seciliId)) || veriDurumu.kampanyalar[0];
  if (!kamp) return;

  const kanalAdi = kanalEtiketi(kamp.kanal);
  const takipUrl = `${AKTIF_SITE_URL}?git=${kamp.id}&utm_source=${encodeURIComponent(kanalAdi.toLowerCase())}&utm_medium=${encodeURIComponent(kamp.model.toLowerCase())}`;

  document.getElementById("aracTakipLink").value = takipUrl;
  document.getElementById("aracQrImg").src = "https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=" + encodeURIComponent(takipUrl);
  document.getElementById("aracBannerKod").value = `<a href="${takipUrl}" target="_blank"><img src="https://via.placeholder.com/728x90?text=${encodeURIComponent(kamp.ad)}" alt="${kamp.ad}"></a>`;
  document.getElementById("aracTextKod").value = `<a href="${takipUrl}" target="_blank" rel="sponsored">${kamp.ad} - Kampanyayı İncele</a>`;
}

window.aracaSec = function(id) {
  document.getElementById("aracKampanyaSec").value = id;
  aracKodlariniUret();
  document.getElementById("araclar").scrollIntoView({ behavior: "smooth" });
};

window.kampanyaSil = async function(id) {
  veriDurumu.kampanyalar = veriDurumu.kampanyalar.filter(k => k.id !== id);
  await veriyiKaydet();
  arayuzuCiz();
};

function hiyerarsiCiz(gosterim, tiklanma, donusum) {
  const ilgi = Math.round(gosterim * 0.34);
  const tercih = Math.round(tiklanma * 0.60);

  const adimlar = [
    { ad: "1. Farkındalık (Gösterim)", sayi: gosterim, yuzde: 100, renk: "bg-primary" },
    { ad: "2. İlgi (Etkileşim)", sayi: ilgi, yuzde: 34, renk: "bg-info" },
    { ad: "3. Değerlendirme (Tıklanma)", sayi: tiklanma, yuzde: 18, renk: "bg-warning" },
    { ad: "4. Tercih (Sayfa İnceleme)", sayi: tercih, yuzde: 10, renk: "bg-secondary" },
    { ad: "5. Satın Alma (Dönüşüm)", sayi: donusum, yuzde: 5, renk: "bg-success" }
  ];

  document.getElementById("hiyerarsiListe").innerHTML = adimlar.map(a => `
    <div>
      <div class="d-flex justify-content-between small fw-semibold mb-1">
        <span>${a.ad}</span>
        <span>${formatSayi(a.sayi)}</span>
      </div>
      <div class="progress" style="height: 7px;">
        <div class="progress-bar ${a.renk}" style="width: ${a.yuzde}%"></div>
      </div>
    </div>
  `).join("");
}

function roiSimulasyonu() {
  const butce = Number(document.getElementById("simButce").value) || 0;
  const cpc = Number(document.getElementById("simCpc").value) || 1;
  const cr = Number(document.getElementById("simCr").value) || 0;
  const sepet = Number(document.getElementById("simSepet").value) || 0;

  const tik = Math.round(butce / cpc);
  const satis = Math.round(tik * (cr / 100));
  const ciro = satis * sepet;
  const roi = butce > 0 ? (((ciro - butce) / butce) * 100).toFixed(1) : "0.0";

  document.getElementById("outTiklama").textContent = formatSayi(tik);
  document.getElementById("outSatis").textContent = formatSayi(satis);
  document.getElementById("outCiro").textContent = formatSayi(ciro) + " TL";
  document.getElementById("outRoi").textContent = "%" + roi;
}

// Menü ve Görünüm Geçişleri
document.getElementById("btnPanelGecis").addEventListener("click", () => gorunumAc("panel"));
document.getElementById("btnVitrinGecis").addEventListener("click", () => gorunumAc("vitrin"));
document.getElementById("btnVitrineDon").addEventListener("click", () => gorunumAc("vitrin"));
document.getElementById("logoAnaSayfa").addEventListener("click", (e) => {
  e.preventDefault();
  gorunumAc("vitrin");
});
document.getElementById("linkSimGit").addEventListener("click", () => {
  gorunumAc("vitrin");
});

// Form ve İşlem Dinleyicileri
document.getElementById("yeniKampanyaForm").addEventListener("submit", async function(e) {
  e.preventDefault();
  const yeni = {
    id: Date.now(),
    ad: document.getElementById("inpAd").value.trim(),
    kanal: document.getElementById("inpKanal").value,
    hedefUrl: document.getElementById("inpHedef").value.trim() || AKTIF_SITE_URL,
    model: document.getElementById("inpModel").value,
    gosterim: Number(document.getElementById("inpGosterim").value),
    tiklanma: Number(document.getElementById("inpTiklanma").value),
    maliyet: Number(document.getElementById("inpMaliyet").value),
    gelir: Number(document.getElementById("inpGelir").value)
  };
  veriDurumu.kampanyalar.unshift(yeni);
  await veriyiKaydet();
  this.reset();
  arayuzuCiz();
});

document.getElementById("filtreKanal").addEventListener("change", arayuzuCiz);
document.getElementById("aracKampanyaSec").addEventListener("change", aracKodlariniUret);

document.getElementById("btnKopyalaLink").addEventListener("click", function() {
  const input = document.getElementById("aracTakipLink");
  input.select();
  navigator.clipboard.writeText(input.value);
  this.textContent = "Kopyalandı";
  setTimeout(() => { this.textContent = "Bağlantıyı Kopyala"; }, 1500);
});

document.getElementById("btnYenile").addEventListener("click", async function() {
  await buluttanCek();
  arayuzuCiz();
});

document.getElementById("btnCsv").addEventListener("click", function() {
  const baslik = ["Kampanya Adi;Reklam Turu;Model;Gosterim;Tiklanma;Maliyet;Gelir;ROI(%)"];
  const satirlar = veriDurumu.kampanyalar.map(k => {
    const roi = k.maliyet > 0 ? (((k.gelir - k.maliyet) / k.maliyet) * 100).toFixed(1) : "0";
    return `${k.ad};${kanalEtiketi(k.kanal)};${k.model};${k.gosterim};${k.tiklanma};${k.maliyet};${k.gelir};${roi}`;
  });
  const blob = new Blob(["\uFEFF" + baslik.concat(satirlar).join("\n")], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "kampanya_performans_raporu.csv";
  a.click();
});

["simButce", "simCpc", "simCr", "simSepet"].forEach(id => {
  document.getElementById(id).addEventListener("input", roiSimulasyonu);
});

document.getElementById("donusumForm").addEventListener("submit", async function(e) {
  e.preventDefault();
  const ad = document.getElementById("frmAd").value.trim();
  const sirket = document.getElementById("frmSirket").value.trim();
  const hizmet = document.getElementById("frmHizmet").value;

  veriDurumu.ekstraDonusum = Number(veriDurumu.ekstraDonusum || 0) + 1;
  veriDurumu.loglar.unshift({
    tarih: tarihSaat(),
    kaynak: "Başvuru Formu (" + sirket + ")",
    kampanya: hizmet,
    cihaz: cihazAdi(),
    tur: "Dönüşüm (" + ad + ")"
  });
  await veriyiKaydet();
  arayuzuCiz();

  const sonuc = document.getElementById("frmSonuc");
  sonuc.textContent = "Talebiniz alındı. Uzman ekibimiz en kısa sürede sizinle iletişime geçecektir.";
  sonuc.classList.remove("d-none");
  this.reset();
});

// Başlangıç
(async function baslat() {
  await buluttanCek();
  await gelenTrafigiIsle();
  arayuzuCiz();
  roiSimulasyonu();

  const params = new URLSearchParams(window.location.search);
  if (params.get("panel") === "1") {
    gorunumAc("panel");
  }
})();
