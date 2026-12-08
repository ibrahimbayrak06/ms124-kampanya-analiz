const FIREBASE_URL = "https://GERCEK_FIREBASE_DATABASE_URL.firebaseio.com";
const YEREL_ANAHTAR = "ms124_panel_kayit_v3";

const AKTIF_SITE_URL = "https://kampanyanaliz.netlify.app/";

const baslangicVerisi = {
  kampanyalar: [
    {
      id: 101,
      ad: "Google Arama Ağı - Ana Kampanya",
      kanal: "Google Ads",
      hedefUrl: AKTIF_SITE_URL,
      model: "CPC",
      gosterim: 0,
      tiklanma: 0,
      maliyet: 0,
      gelir: 0
    },
    {
      id: 102,
      ad: "Yerel Haber Sitesi 728x90 Banner",
      kanal: "Banner Reklam",
      hedefUrl: AKTIF_SITE_URL,
      model: "CPM",
      gosterim: 0,
      tiklanma: 0,
      maliyet: 0,
      gelir: 0
    },
    {
      id: 103,
      ad: "Blog Tanıtım Yazısı Text Link",
      kanal: "Text Link",
      hedefUrl: AKTIF_SITE_URL,
      model: "CPC",
      gosterim: 0,
      tiklanma: 0,
      maliyet: 0,
      gelir: 0
    },
    {
      id: 104,
      ad: "YouTube 15sn Tanıtım Videosu",
      kanal: "Video Reklam",
      hedefUrl: AKTIF_SITE_URL,
      model: "CPM",
      gosterim: 0,
      tiklanma: 0,
      maliyet: 0,
      gelir: 0
    },
    {
      id: 105,
      ad: "Broşür ve Katalog QR Yönlendirme",
      kanal: "QR Code",
      hedefUrl: AKTIF_SITE_URL,
      model: "CPA",
      gosterim: 0,
      tiklanma: 0,
      maliyet: 0,
      gelir: 0
    },
    {
      id: 106,
      ad: "Referans ve Satış Ortaklığı Linki",
      kanal: "Satış Ortaklığı",
      hedefUrl: AKTIF_SITE_URL,
      model: "CPA",
      gosterim: 0,
      tiklanma: 0,
      maliyet: 0,
      gelir: 0
    }
  ],
  loglar: [],
  ekstraDonusum: 0
};

try {
  localStorage.removeItem("ms124_panel_kayit_v1");
  localStorage.removeItem("ms124_panel_kayit_v2");
} catch (e) {}

let veriDurumu = yerelOku();
let barGrafik = null;
let pastaGrafik = null;

function kanalEtiketi(kanal) {
  return kanal === "Google AdWords" ? "Google Ads" : kanal;
}

function yerelOku() {
  try {
    const kayit = localStorage.getItem(YEREL_ANAHTAR);
    if (kayit) {
      const parsed = JSON.parse(kayit);
      if (parsed && Array.isArray(parsed.kampanyalar)) {
        return {
          kampanyalar: parsed.kampanyalar,
          loglar: Array.isArray(parsed.loglar) ? parsed.loglar : [],
          ekstraDonusum: Number(parsed.ekstraDonusum || 0)
        };
      }
    }
  } catch (e) {}
  return JSON.parse(JSON.stringify(baslangicVerisi));
}

function gecerliFirebaseTabani() {
  if (!FIREBASE_URL) return "";
  const temiz = FIREBASE_URL.trim().replace(/\/$/, "");
  if (temiz.includes("GERCEK_FIREBASE_DATABASE_URL") || temiz.includes("netlify.app")) {
    return "";
  }
  return temiz;
}

async function buluttanCek() {
  const taban = gecerliFirebaseTabani();
  if (!taban) return;
  try {
    const cevap = await fetch(taban + "/ms124_veri.json");
    if (cevap.ok) {
      const gelen = await cevap.json();
      if (gelen && Array.isArray(gelen.kampanyalar)) {
        veriDurumu = {
          kampanyalar: gelen.kampanyalar,
          loglar: Array.isArray(gelen.loglar) ? gelen.loglar : [],
          ekstraDonusum: Number(gelen.ekstraDonusum || 0)
        };
        localStorage.setItem(YEREL_ANAHTAR, JSON.stringify(veriDurumu));
      }
    }
  } catch (e) {}
}

async function veriyiKaydet() {
  localStorage.setItem(YEREL_ANAHTAR, JSON.stringify(veriDurumu));
  const taban = gecerliFirebaseTabani();
  if (!taban) return;
  try {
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

function trafikBilgisiAl() {
  const params = new URLSearchParams(window.location.search);
  const gitId = params.get("git") || "";
  const gclid = params.get("gclid") || "";
  const utmSource = (params.get("utm_source") || "").toLowerCase();
  const utmCampaign = params.get("utm_campaign") || "google_ads";
  const kaynak = utmSource || (gclid || gitId === "101" ? "google" : "dogrudan");

  return {
    gitId,
    gclid,
    utmSource,
    utmCampaign,
    kaynak,
    cihaz: cihazAdi(),
    tarih: tarihSaat()
  };
}

function csvIndirGuvenli(satirlar, dosyaAdi = "kampanya_performans_raporu.csv") {
  const icerik = satirlar
    .map(satir => satir.map(alan => `"${String(alan ?? "").replace(/"/g, '""')}"`).join(";"))
    .join("\r\n");
  const blob = new Blob(["\uFEFF" + icerik], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = dosyaAdi;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function gelenTrafigiIsle() {
  const trafik = trafikBilgisiAl();
  const { gitId, gclid, utmSource, utmCampaign, cihaz, tarih } = trafik;

  if (!Array.isArray(veriDurumu.loglar)) veriDurumu.loglar = [];

  if (gitId) {
    const kampanya = veriDurumu.kampanyalar.find(k => String(k.id) === String(gitId));
    if (kampanya) {
      kampanya.gosterim = Number(kampanya.gosterim || 0) + 1;
      kampanya.tiklanma = Number(kampanya.tiklanma || 0) + 1;
      veriDurumu.loglar.unshift({
        tarih,
        kaynak: kanalEtiketi(kampanya.kanal) + " (?git=" + kampanya.id + ")",
        kampanya: kampanya.ad,
        cihaz,
        tur: "Kampanya Tıklaması"
      });
      await veriyiKaydet();

      const temizHedef = (kampanya.hedefUrl || "").trim().replace(/\/$/, "");
      const temizAktif = AKTIF_SITE_URL.replace(/\/$/, "");
      const eskiGithub = "https://ibrahimbayrak06.github.io/ms124-kampanya-analiz";
      const yonlendirmeEkrani = document.getElementById("yonlendirmeEkrani");

      if (
        yonlendirmeEkrani &&
        temizHedef &&
        temizHedef !== temizAktif &&
        temizHedef !== eskiGithub &&
        temizHedef !== window.location.href.split("?")[0].replace(/\/$/, "")
      ) {
        yonlendirmeEkrani.classList.remove("d-none");
        const mesajEl = document.getElementById("yonlendirmeMesaj");
        if (mesajEl) mesajEl.textContent = "Hedef adrese yönlendiriliyorsunuz...";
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
      googleKamp.gosterim = Number(googleKamp.gosterim || 0) + 1;
      googleKamp.tiklanma = Number(googleKamp.tiklanma || 0) + 1;
      googleKamp.maliyet = Number((Number(googleKamp.maliyet || 0) + 2.25).toFixed(2));
    }
    veriDurumu.loglar.unshift({
      tarih,
      kaynak: gclid ? "Google Ads (GCLID)" : "utm_source=google (" + utmCampaign + ")",
      kampanya: googleKamp ? googleKamp.ad : "Google Ads",
      cihaz,
      tur: "Google Ads Tıklaması"
    });
    await veriyiKaydet();
  }
}

function formatSayi(s) {
  return Math.round(Number(s) || 0).toLocaleString("tr-TR");
}

function arayuzuCiz() {
  if (!document.getElementById("panelView")) return;

  const filtre = document.getElementById("filtreKanal").value;
  const gosterilecek = filtre === "TUMU"
    ? veriDurumu.kampanyalar
    : veriDurumu.kampanyalar.filter(k => kanalEtiketi(k.kanal) === filtre);

  let topGosterim = 0, topTiklanma = 0, topMaliyet = 0, topGelir = 0;

  veriDurumu.kampanyalar.forEach(k => {
    topGosterim += Number(k.gosterim || 0);
    topTiklanma += Number(k.tiklanma || 0);
    topMaliyet += Number(k.maliyet || 0);
    topGelir += Number(k.gelir || 0);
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

  const tablo = document.getElementById("kampanyaTablo");
  tablo.innerHTML = "";

  gosterilecek.forEach(k => {
    const gosterim = Number(k.gosterim || 0);
    const tiklanma = Number(k.tiklanma || 0);
    const maliyet = Number(k.maliyet || 0);
    const gelir = Number(k.gelir || 0);
    const ctr = gosterim > 0 ? ((tiklanma / gosterim) * 100).toFixed(2) : "0.00";
    const cpc = tiklanma > 0 ? (maliyet / tiklanma).toFixed(2) : "0.00";
    const roi = maliyet > 0 ? (((gelir - maliyet) / maliyet) * 100).toFixed(1) : "0.0";
    const karli = Number(roi) >= 0;

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td class="fw-semibold">${k.ad}</td>
      <td><span class="badge bg-light text-dark border">${kanalEtiketi(k.kanal)}</span></td>
      <td>${k.model}</td>
      <td>${formatSayi(gosterim)}</td>
      <td class="fw-bold text-primary">${formatSayi(tiklanma)}</td>
      <td>%${ctr}</td>
      <td>${cpc} TL</td>
      <td>${formatSayi(maliyet)} TL</td>
      <td>${formatSayi(gelir)} TL</td>
      <td class="fw-bold ${karli ? "text-success" : "text-danger"}">%${roi}</td>
      <td><span class="badge ${karli ? "bg-success" : "bg-danger"}">${karli ? "Kârlı" : "Zarar"}</span></td>
      <td class="text-center">
        <button class="btn btn-outline-primary btn-sm py-0 px-2 me-1" onclick="aracaSec(${k.id})">Link / QR</button>
        <button class="btn btn-outline-danger btn-sm py-0 px-2" onclick="kampanyaSil(${k.id})">Sil</button>
      </td>
    `;
    tablo.appendChild(tr);
  });

  document.getElementById("logTablo").innerHTML = (veriDurumu.loglar || []).slice(0, 12).map(l => {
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
  const maliyetler = veriDurumu.kampanyalar.map(k => Number(k.maliyet || 0));
  const gelirler = veriDurumu.kampanyalar.map(k => Number(k.gelir || 0));
  const tiklamalar = veriDurumu.kampanyalar.map(k => Number(k.tiklanma || 0));

  const ctx1 = document.getElementById("kanalGrafik");
  if (ctx1) {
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
  }

  const ctx2 = document.getElementById("roiGrafik");
  if (ctx2) {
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
  if (!document.getElementById("simButce")) return;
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

if (document.getElementById("panelView")) {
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
    const baslik = ["Kampanya Adı", "Reklam Türü", "Model", "Gösterim", "Tıklanma", "Maliyet", "Gelir", "ROI (%)"];
    const satirlar = veriDurumu.kampanyalar.map(k => {
      const maliyet = Number(k.maliyet || 0);
      const gelir = Number(k.gelir || 0);
      const roi = maliyet > 0 ? (((gelir - maliyet) / maliyet) * 100).toFixed(1) : "0.0";
      return [
        k.ad,
        kanalEtiketi(k.kanal),
        k.model,
        Number(k.gosterim || 0),
        Number(k.tiklanma || 0),
        maliyet,
        gelir,
        roi
      ];
    });
    csvIndirGuvenli([baslik, ...satirlar], "kampanya_performans_raporu.csv");
  });
}

if (document.getElementById("vitrinView")) {
  ["simButce", "simCpc", "simCr", "simSepet"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener("input", roiSimulasyonu);
  });

  const form = document.getElementById("donusumForm");
  if (form) {
    form.addEventListener("submit", async function(e) {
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

      const sonuc = document.getElementById("frmSonuc");
      if (sonuc) {
        sonuc.textContent = "Talebiniz alındı. Uzman ekibimiz en kısa sürede sizinle iletişime geçecektir.";
        sonuc.classList.remove("d-none");
      }
      this.reset();
    });
  }
}

(async function baslat() {
  await buluttanCek();
  await gelenTrafigiIsle();
  arayuzuCiz();
  roiSimulasyonu();
})();
