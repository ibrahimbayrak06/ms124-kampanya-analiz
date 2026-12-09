const VARSAYILAN_BULUT_URL = "https://ms124-kampanya-default-rtdb.europe-west1.firebasedatabase.app";
const BULUT_ANAHTAR = "ms124_bulut_url_v1";
const YEREL_ANAHTAR = "ms124_panel_kayit_v7";
const MUSTERI_SON_KOD_ANAHTAR = "ms124_musteri_son_talep_kodu_v1";
const MUSTERI_KOD_LISTESI_ANAHTAR = "ms124_musteri_kodlari_v1";
const AKTIF_SITE_URL = "https://ibrahimbayrak06.github.io/ms124-kampanya-analiz/";
const MAX_TALEP_MESAJ = 50;

const baslangicVerisi = {
  kampanyalar: [
    { id: 101, ad: "Google Arama Ağı - Ana Kampanya", kanal: "Google Ads", hedefUrl: AKTIF_SITE_URL, model: "CPC", gosterim: 0, tiklanma: 0, maliyet: 0, gelir: 0 },
    { id: 102, ad: "Yerel Haber Sitesi 728x90 Banner", kanal: "Banner Reklam", hedefUrl: AKTIF_SITE_URL, model: "CPM", gosterim: 0, tiklanma: 0, maliyet: 0, gelir: 0 },
    { id: 103, ad: "Blog Tanıtım Yazısı Text Link", kanal: "Text Link", hedefUrl: AKTIF_SITE_URL, model: "CPC", gosterim: 0, tiklanma: 0, maliyet: 0, gelir: 0 },
    { id: 104, ad: "YouTube 15sn Tanıtım Videosu", kanal: "Video Reklam", hedefUrl: AKTIF_SITE_URL, model: "CPM", gosterim: 0, tiklanma: 0, maliyet: 0, gelir: 0 },
    { id: 105, ad: "Broşür ve Katalog QR Yönlendirme", kanal: "QR Code", hedefUrl: AKTIF_SITE_URL, model: "CPA", gosterim: 0, tiklanma: 0, maliyet: 0, gelir: 0 },
    { id: 106, ad: "Referans ve Satış Ortaklığı Linki", kanal: "Satış Ortaklığı", hedefUrl: AKTIF_SITE_URL, model: "CPA", gosterim: 0, tiklanma: 0, maliyet: 0, gelir: 0 }
  ],
  loglar: [],
  talepler: [],
  silinenTalepIdleri: [],
  silinenKampanyaIdleri: [],
  ekstraDonusum: 0
};

let veriDurumu = yerelOku();
let barGrafik = null;
let pastaGrafik = null;
let kayitKilitli = false;

function diziYap(veri) {
  if (!veri) return [];
  if (Array.isArray(veri)) return veri.filter(Boolean);
  if (typeof veri === "object") return Object.values(veri).filter(Boolean);
  return [];
}

function htmlGuvenli(deger) {
  return String(deger ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function bulutUrlAl() {
  try {
    const kayitli = (localStorage.getItem(BULUT_ANAHTAR) || "").trim().replace(/\/$/, "");
    if (kayitli && kayitli.startsWith("https://") && !kayitli.includes("netlify.app") && !kayitli.includes("github.io")) {
      return kayitli;
    }
  } catch (e) {}
  return VARSAYILAN_BULUT_URL.trim().replace(/\/$/, "");
}

function kanalEtiketi(kanal) {
  return kanal === "Google AdWords" ? "Google Ads" : kanal;
}

function talepMesajlariniAl(t) {
  if (!t || typeof t !== "object") return [];
  const ham = diziYap(t.mesajlar);
  const sonuc = [];
  const gorulen = new Set();

  ham.forEach((m, idx) => {
    if (!m || !m.metin) return;
    const id = String(m.id || `msg_${t.id || "0"}_${idx}`);
    if (gorulen.has(id)) return;
    gorulen.add(id);
    sonuc.push({
      id,
      gonderen: m.gonderen === "musteri" ? "musteri" : "uzman",
      metin: String(m.metin),
      tarih: String(m.tarih || "")
    });
  });

  if (sonuc.length === 0 && t.cevap && String(t.cevap).trim() !== "") {
    sonuc.push({
      id: `legacy_cevap_${t.id || "0"}`,
      gonderen: "uzman",
      metin: String(t.cevap),
      tarih: String(t.cevapTarihi || t.tarih || "")
    });
  }

  return sonuc.slice(-MAX_TALEP_MESAJ);
}

function mesajlariBirlestir(eskiTalep, yeniTalep) {
  const liste1 = talepMesajlariniAl(eskiTalep);
  const liste2 = talepMesajlariniAl(yeniTalep);
  const harita = new Map();

  [...liste1, ...liste2].forEach(m => {
    if (!m || !m.metin) return;
    const anahtar = m.id || `${m.gonderen}|${m.tarih}|${m.metin}`;
    if (!harita.has(anahtar)) {
      harita.set(anahtar, m);
    }
  });

  return Array.from(harita.values()).slice(-MAX_TALEP_MESAJ);
}

function yerelOku() {
  try {
    const kayit = localStorage.getItem(YEREL_ANAHTAR);
    if (kayit) {
      const parsed = JSON.parse(kayit);
      if (parsed && diziYap(parsed.kampanyalar).length > 0) {
        return {
          kampanyalar: diziYap(parsed.kampanyalar),
          loglar: diziYap(parsed.loglar),
          talepler: diziYap(parsed.talepler),
          silinenTalepIdleri: diziYap(parsed.silinenTalepIdleri).map(String),
          silinenKampanyaIdleri: diziYap(parsed.silinenKampanyaIdleri).map(String),
          ekstraDonusum: Number(parsed.ekstraDonusum || 0)
        };
      }
    }
  } catch (e) {}
  return JSON.parse(JSON.stringify(baslangicVerisi));
}

function veriyiBirlestir(gelen) {
  const bulutKamp = diziYap(gelen?.kampanyalar);
  const bulutLog = diziYap(gelen?.loglar);
  const bulutTalep = [
    ...diziYap(gelen?.talepler),
    ...diziYap(gelen?.taleplerById)
  ];

  const silinenTalepSet = new Set([
    ...diziYap(veriDurumu.silinenTalepIdleri).map(String),
    ...diziYap(gelen?.silinenTalepIdleri).map(String)
  ]);

  if (gelen?.silinenTalepler && typeof gelen.silinenTalepler === "object") {
    Object.entries(gelen.silinenTalepler).forEach(([k, v]) => {
      if (v) silinenTalepSet.add(String(k));
    });
  }

  const silinenKampSet = new Set([
    ...diziYap(veriDurumu.silinenKampanyaIdleri).map(String),
    ...diziYap(gelen?.silinenKampanyaIdleri).map(String)
  ]);

  if (gelen?.silinenKampanyalar && typeof gelen.silinenKampanyalar === "object") {
    Object.entries(gelen.silinenKampanyalar).forEach(([k, v]) => {
      if (v) silinenKampSet.add(String(k));
    });
  }

  const talepHaritasi = new Map();
  [...diziYap(veriDurumu.talepler), ...bulutTalep].forEach(t => {
    if (!t || !t.id) return;
    const idStr = String(t.id);
    if (silinenTalepSet.has(idStr)) return;

    const onceki = talepHaritasi.get(idStr);
    if (!onceki) {
      const mesajlar = talepMesajlariniAl(t);
      const sonUzman = [...mesajlar].reverse().find(m => m.gonderen === "uzman");
      talepHaritasi.set(idStr, {
        id: idStr,
        kod: t.kod || "",
        ad: t.ad || "",
        sirket: t.sirket || "",
        iletisim: t.iletisim || "",
        hizmet: t.hizmet || "",
        butce: Number(t.butce || 0),
        not: t.not || "",
        cevap: sonUzman ? sonUzman.metin : (t.cevap || ""),
        durum: t.durum || "Yeni Talep",
        tarih: t.tarih || "",
        cihaz: t.cihaz || "",
        cevapTarihi: sonUzman ? sonUzman.tarih : (t.cevapTarihi || ""),
        satisaIslendi: Boolean(t.satisaIslendi),
        mesajlar
      });
    } else {
      const birlesikMesajlar = mesajlariBirlestir(onceki, t);
      const sonUzman = [...birlesikMesajlar].reverse().find(m => m.gonderen === "uzman");
      const sonMesaj = birlesikMesajlar[birlesikMesajlar.length - 1];
      let yeniDurum = (t.durum && t.durum !== "Yeni Talep") ? t.durum : (onceki.durum || "Yeni Talep");

      if (yeniDurum !== "Anlaşma / Satış" && sonMesaj) {
        yeniDurum = sonMesaj.gonderen === "uzman" ? "Teklif Yollandı" : "Görüşülüyor";
      }

      talepHaritasi.set(idStr, {
        id: idStr,
        kod: t.kod || onceki.kod,
        ad: t.ad || onceki.ad,
        sirket: t.sirket || onceki.sirket,
        iletisim: t.iletisim || onceki.iletisim,
        hizmet: t.hizmet || onceki.hizmet,
        butce: Number(t.butce ?? onceki.butce ?? 0),
        not: t.not || onceki.not,
        cevap: sonUzman ? sonUzman.metin : (t.cevap || onceki.cevap || ""),
        durum: yeniDurum,
        tarih: t.tarih || onceki.tarih,
        cihaz: t.cihaz || onceki.cihaz,
        cevapTarihi: sonUzman ? sonUzman.tarih : (t.cevapTarihi || onceki.cevapTarihi || ""),
        satisaIslendi: Boolean(t.satisaIslendi || onceki.satisaIslendi),
        mesajlar: birlesikMesajlar
      });
    }
  });

  const siralanmisTalepler = Array.from(talepHaritasi.values()).sort((a, b) => {
    const aNum = Number(String(a.id).replace(/\D/g, "")) || 0;
    const bNum = Number(String(b.id).replace(/\D/g, "")) || 0;
    return bNum - aNum;
  });

  const logHaritasi = new Map();
  [...bulutLog, ...diziYap(veriDurumu.loglar)].forEach(l => {
    if (!l) return;
    const anahtar = `${l.tarih || ""}|${l.kaynak || ""}|${l.kampanya || ""}|${l.tur || ""}`;
    if (!logHaritasi.has(anahtar)) {
      logHaritasi.set(anahtar, {
        tarih: l.tarih || "",
        kaynak: l.kaynak || "",
        kampanya: l.kampanya || "",
        cihaz: l.cihaz || "",
        tur: l.tur || ""
      });
    }
  });

  const kampHaritasi = new Map();
  const temelKamp = bulutKamp.length > 0 ? bulutKamp : diziYap(veriDurumu.kampanyalar);
  temelKamp.forEach(k => {
    if (!k || k.id === undefined) return;
    const idStr = String(k.id);
    if (silinenKampSet.has(idStr)) return;
    kampHaritasi.set(idStr, {
      id: k.id,
      ad: k.ad,
      kanal: k.kanal,
      hedefUrl: k.hedefUrl || AKTIF_SITE_URL,
      model: k.model || "CPC",
      gosterim: Number(k.gosterim || 0),
      tiklanma: Number(k.tiklanma || 0),
      maliyet: Number(k.maliyet || 0),
      gelir: Number(k.gelir || 0)
    });
  });

  diziYap(veriDurumu.kampanyalar).forEach(k => {
    if (!k || k.id === undefined) return;
    const idStr = String(k.id);
    if (silinenKampSet.has(idStr)) return;
    const mevcut = kampHaritasi.get(idStr);
    if (!mevcut) {
      kampHaritasi.set(idStr, {
        id: k.id,
        ad: k.ad,
        kanal: k.kanal,
        hedefUrl: k.hedefUrl || AKTIF_SITE_URL,
        model: k.model || "CPC",
        gosterim: Number(k.gosterim || 0),
        tiklanma: Number(k.tiklanma || 0),
        maliyet: Number(k.maliyet || 0),
        gelir: Number(k.gelir || 0)
      });
    } else {
      mevcut.gelir = Math.max(Number(mevcut.gelir || 0), Number(k.gelir || 0));
      mevcut.maliyet = Math.max(Number(mevcut.maliyet || 0), Number(k.maliyet || 0));
      mevcut.tiklanma = Math.max(Number(mevcut.tiklanma || 0), Number(k.tiklanma || 0));
      mevcut.gosterim = Math.max(Number(mevcut.gosterim || 0), Number(k.gosterim || 0));
    }
  });

  return {
    kampanyalar: Array.from(kampHaritasi.values()),
    talepler: siralanmisTalepler,
    loglar: Array.from(logHaritasi.values()).slice(0, 60),
    silinenTalepIdleri: Array.from(silinenTalepSet).slice(-300),
    silinenKampanyaIdleri: Array.from(silinenKampSet).slice(-150),
    ekstraDonusum: Math.max(Number(gelen?.ekstraDonusum || 0), Number(veriDurumu.ekstraDonusum || 0))
  };
}

async function buluttanCek() {
  const taban = bulutUrlAl();
  if (!taban) return false;
  try {
    const cevap = await fetch(`${taban}/ms124_veri.json?t=${Date.now()}`, { cache: "no-store" });
    if (!cevap.ok) return false;
    const gelen = await cevap.json();
    if (!gelen || typeof gelen !== "object") return false;

    veriDurumu = veriyiBirlestir(gelen);
    localStorage.setItem(YEREL_ANAHTAR, JSON.stringify(veriDurumu));
    return true;
  } catch (e) {
    return false;
  }
}

function bulutPayloadHazirla() {
  const taleplerById = {};
  diziYap(veriDurumu.talepler).forEach(t => {
    if (t && t.id) taleplerById[String(t.id)] = t;
  });

  const silinenTalepler = {};
  diziYap(veriDurumu.silinenTalepIdleri).forEach(id => {
    if (id) silinenTalepler[String(id)] = true;
  });

  const silinenKampanyalar = {};
  diziYap(veriDurumu.silinenKampanyaIdleri).forEach(id => {
    if (id) silinenKampanyalar[String(id)] = true;
  });

  return {
    ...veriDurumu,
    taleplerById,
    silinenTalepler,
    silinenKampanyalar
  };
}

async function veriyiKaydet() {
  kayitKilitli = true;
  try {
    localStorage.setItem(YEREL_ANAHTAR, JSON.stringify(veriDurumu));
    const taban = bulutUrlAl();
    if (taban) {
      const resp = await fetch(`${taban}/ms124_veri.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bulutPayloadHazirla())
      });
      return resp.ok;
    }
    return false;
  } catch (e) {
    return false;
  } finally {
    setTimeout(() => { kayitKilitli = false; }, 1000);
  }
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

function formatSayi(s) {
  return Math.round(Number(s) || 0).toLocaleString("tr-TR");
}

function talepRozetRengi(durum) {
  if (durum === "Anlaşma / Satış") return "bg-success";
  if (durum === "Teklif Yollandı") return "bg-primary";
  if (durum === "Görüşülüyor") return "bg-warning text-dark";
  return "bg-info text-dark";
}

function yoneticiSuAnYaziyorMu() {
  if (kayitKilitli) return true;
  const aktif = document.activeElement;
  if (aktif && (aktif.tagName === "INPUT" || aktif.tagName === "TEXTAREA" || aktif.tagName === "SELECT")) {
    return true;
  }
  const liste = document.getElementById("talepListesi");
  if (!liste) return false;
  const kutular = liste.querySelectorAll("input[id^='cevapInp_']");
  for (const inp of kutular) {
    if (inp.value.trim() !== "") return true;
  }
  return false;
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
  const params = new URLSearchParams(window.location.search);
  const gitId = params.get("git") || "";
  const gclid = params.get("gclid") || "";
  const utmSource = (params.get("utm_source") || "").toLowerCase();
  const utmCampaign = params.get("utm_campaign") || "google_ads";
  const cihaz = cihazAdi();
  const tarih = tarihSaat();

  if (!Array.isArray(veriDurumu.loglar)) veriDurumu.loglar = [];

  if (gitId) {
    const kampanya = veriDurumu.kampanyalar.find(k => String(k.id) === String(gitId));
    if (kampanya) {
      kampanya.gosterim = Number(kampanya.gosterim || 0) + 1;
      kampanya.tiklanma = Number(kampanya.tiklanma || 0) + 1;
      veriDurumu.loglar.unshift({
        tarih,
        kaynak: `${kanalEtiketi(kampanya.kanal)} (?git=${kampanya.id})`,
        kampanya: kampanya.ad,
        cihaz,
        tur: "Kampanya Tıklaması"
      });
      await veriyiKaydet();
    }
    return;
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
      kaynak: gclid ? "Google Ads (GCLID)" : `utm_source=google (${utmCampaign})`,
      kampanya: googleKamp ? googleKamp.ad : "Google Ads",
      cihaz,
      tur: "Google Ads Tıklaması"
    });
    await veriyiKaydet();
  }
}

function yoneticiMesajGecmisiHtml(t) {
  const mesajlar = talepMesajlariniAl(t);
  if (mesajlar.length === 0) {
    return `<div class="text-muted small py-1">Henüz mesaj geçmişi yok. Müşteriye ilk cevabınızı aşağıdan gönderebilirsiniz.</div>`;
  }
  return mesajlar.map(m => {
    const uzmanMi = m.gonderen === "uzman";
    return `
      <div class="d-flex flex-column ${uzmanMi ? "align-items-end" : "align-items-start"} mb-2">
        <div class="px-3 py-2 rounded-3 small ${uzmanMi ? "bg-primary text-white" : "bg-white border text-dark"}" style="max-width: 85%;">
          <div class="fw-semibold mb-1" style="font-size: 0.72rem; opacity: 0.85;">
            ${uzmanMi ? "Uzman (Siz)" : htmlGuvenli(t.ad || "Müşteri")} • ${htmlGuvenli(m.tarih)}
          </div>
          <div>${htmlGuvenli(m.metin)}</div>
        </div>
      </div>
    `;
  }).join("");
}

function tekTalepKartiHtml(t, kampanyaOpsiyonlari) {
  const idStr = String(t.id);
  const mesajlar = talepMesajlariniAl(t);
  const mesajImza = JSON.stringify(mesajlar.map(m => m.id));
  const limitDoldu = mesajlar.length >= MAX_TALEP_MESAJ;

  return `
    <div id="talepKart_${idStr}" class="border rounded-3 p-3 bg-light">
      <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
        <div>
          <span class="badge bg-dark me-1">${htmlGuvenli(t.kod)}</span>
          <span id="talepDurumRozet_${idStr}" class="badge ${talepRozetRengi(t.durum)}">${htmlGuvenli(t.durum || "Yeni Talep")}</span>
          <strong class="ms-2">${htmlGuvenli(t.ad)}</strong>
          <span class="text-muted small">• ${htmlGuvenli(t.sirket)} (${htmlGuvenli(t.iletisim || "İletişim yok")})</span>
        </div>
        <div class="small text-muted">${htmlGuvenli(t.tarih)} • ${htmlGuvenli(t.cihaz || "")}</div>
      </div>

      <div class="row g-2 small mb-2">
        <div class="col-md-4"><strong>Hizmet:</strong> ${htmlGuvenli(t.hizmet)}</div>
        <div class="col-md-3"><strong>Tahmini Bütçe:</strong> ${formatSayi(t.butce || 0)} TL</div>
        <div class="col-md-5"><strong>İlk Talep Notu:</strong> ${htmlGuvenli(t.not || "-")}</div>
      </div>

      <div class="mb-2">
        <div class="d-flex justify-content-between align-items-center mb-1">
          <label class="form-label small fw-semibold mb-0">Mesajlaşma Geçmişi &amp; Uzman Cevabı</label>
          <span id="talepMesajSayac_${idStr}" class="badge bg-secondary-subtle text-dark">${mesajlar.length}/${MAX_TALEP_MESAJ} mesaj</span>
        </div>
        <div id="talepMesajAlani_${idStr}" data-mesaj-imza="${htmlGuvenli(mesajImza)}" class="border rounded-3 p-2 mb-2" style="background:#f1f3f5; max-height: 220px; overflow-y: auto;">
          ${yoneticiMesajGecmisiHtml(t)}
        </div>
        <div class="input-group input-group-sm">
          <input type="text" id="cevapInp_${idStr}" class="form-control bg-white" ${limitDoldu ? "disabled" : ""} placeholder="${limitDoldu ? "Mesaj sınırına ulaşıldı (50/50)" : "Müşteriye göndereceğiniz cevabı veya yeni mesajı yazın..."}" onkeydown="if(event.key==='Enter'){event.preventDefault();talepCevapla('${idStr}');}">
          <button type="button" id="cevapBtn_${idStr}" class="btn btn-primary" ${limitDoldu ? "disabled" : ""} onclick="talepCevapla('${idStr}')">Cevabı Kaydet ve Gönder</button>
        </div>
        <div id="cevapBilgi_${idStr}" class="form-text text-success">${t.cevapTarihi ? `Son mesaj müşteriye iletildi (${htmlGuvenli(t.cevapTarihi)})` : ""}</div>
      </div>

      <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 pt-2 border-top">
        <div class="d-flex flex-wrap align-items-center gap-2">
          <span class="small fw-semibold text-success">Alışveriş / Gelire İşle:</span>
          <select id="gelirKamp_${idStr}" class="form-select form-select-sm" style="width:auto;">
            ${kampanyaOpsiyonlari}
          </select>
          <input type="number" id="gelirTutar_${idStr}" class="form-control form-control-sm" placeholder="Tutar (TL)" min="0" value="${Number(t.butce || 0) || ""}" style="width:120px;">
          <button type="button" class="btn btn-success btn-sm" onclick="talepSatisaDonustur('${idStr}')">Anlaşma &amp; Gelir Ekle</button>
        </div>
        <button type="button" class="btn btn-outline-danger btn-sm" onclick="talepSil('${idStr}')">Sil</button>
      </div>
    </div>
  `;
}

function talepleriTamCiz() {
  const liste = document.getElementById("talepListesi");
  const sayac = document.getElementById("talepSayacRozet");
  if (!liste) return;

  const talepler = diziYap(veriDurumu.talepler);
  if (sayac) sayac.textContent = `${talepler.length} Talep`;

  if (talepler.length === 0) {
    liste.innerHTML = `<div id="bosTalepUyari" class="border rounded-3 p-3 bg-light text-muted small">Henüz analiz talebi gelmedi. Herhangi bir cihazdan form gönderildiğinde burada listelenir.</div>`;
    return;
  }

  const kampanyaOpsiyonlari = veriDurumu.kampanyalar
    .map(k => `<option value="${k.id}">${htmlGuvenli(k.ad)}</option>`)
    .join("");

  liste.innerHTML = talepler.map(t => tekTalepKartiHtml(t, kampanyaOpsiyonlari)).join("");
  talepler.forEach(t => {
    const alan = document.getElementById("talepMesajAlani_" + String(t.id));
    if (alan) alan.scrollTop = alan.scrollHeight;
  });
}

function mevcutTalepMesajlariniGuncelle() {
  const talepler = diziYap(veriDurumu.talepler);
  talepler.forEach(t => {
    const idStr = String(t.id);
    const alan = document.getElementById("talepMesajAlani_" + idStr);
    if (!alan) return;

    const mesajlar = talepMesajlariniAl(t);
    const yeniImza = JSON.stringify(mesajlar.map(m => m.id));
    if (alan.getAttribute("data-mesaj-imza") === yeniImza) return;

    alan.setAttribute("data-mesaj-imza", yeniImza);
    alan.innerHTML = yoneticiMesajGecmisiHtml(t);
    alan.scrollTop = alan.scrollHeight;

    const rozet = document.getElementById("talepDurumRozet_" + idStr);
    if (rozet) {
      rozet.className = `badge ${talepRozetRengi(t.durum)}`;
      rozet.textContent = t.durum || "Yeni Talep";
    }
    const sayacEl = document.getElementById("talepMesajSayac_" + idStr);
    if (sayacEl) {
      sayacEl.textContent = `${mesajlar.length}/${MAX_TALEP_MESAJ} mesaj`;
    }
  });
}

function sadeceYeniTalepleriEkle() {
  const liste = document.getElementById("talepListesi");
  const sayac = document.getElementById("talepSayacRozet");
  if (!liste) return;

  mevcutTalepMesajlariniGuncelle();

  const talepler = diziYap(veriDurumu.talepler);
  const yeniGelenler = talepler.filter(t => !document.getElementById("talepKart_" + String(t.id)));

  if (sayac) {
    sayac.textContent = yeniGelenler.length > 0 && yoneticiSuAnYaziyorMu()
      ? `${talepler.length} Talep (+${yeniGelenler.length} Yeni)`
      : `${talepler.length} Talep`;
  }

  if (yeniGelenler.length === 0) return;
  if (yoneticiSuAnYaziyorMu()) return;

  const bosUyari = document.getElementById("bosTalepUyari");
  if (bosUyari) bosUyari.remove();

  const kampanyaOpsiyonlari = veriDurumu.kampanyalar
    .map(k => `<option value="${k.id}">${htmlGuvenli(k.ad)}</option>`)
    .join("");

  const html = yeniGelenler.map(t => tekTalepKartiHtml(t, kampanyaOpsiyonlari)).join("");
  liste.insertAdjacentHTML("afterbegin", html);
}

window.talepCevapla = async function(id) {
  const idStr = String(id);
  const input = document.getElementById("cevapInp_" + idStr);
  const btn = document.getElementById("cevapBtn_" + idStr);
  const bilgi = document.getElementById("cevapBilgi_" + idStr);
  const rozet = document.getElementById("talepDurumRozet_" + idStr);
  if (!input) return;

  const yeniMesajMetni = input.value.trim();
  if (!yeniMesajMetni) {
    if (bilgi) {
      bilgi.className = "form-text text-danger fw-semibold";
      bilgi.textContent = "Lütfen göndermek için bir cevap yazın.";
    }
    return;
  }

  const gonderimZamani = tarihSaat();
  kayitKilitli = true;
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Gönderiliyor...";
  }

  try {
    await buluttanCek();
    const guncelTalep = diziYap(veriDurumu.talepler).find(t => String(t.id) === idStr);
    if (!guncelTalep) return;

    const mevcutMesajlar = talepMesajlariniAl(guncelTalep);
    if (mevcutMesajlar.length >= MAX_TALEP_MESAJ) {
      if (bilgi) {
        bilgi.className = "form-text text-danger fw-semibold";
        bilgi.textContent = `Bu talep için maksimum ${MAX_TALEP_MESAJ} mesaj sınırına ulaşıldı.`;
      }
      return;
    }

    const yeniMesajObj = {
      id: "msg_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      gonderen: "uzman",
      metin: yeniMesajMetni,
      tarih: gonderimZamani
    };

    guncelTalep.mesajlar = [...mevcutMesajlar, yeniMesajObj];
    guncelTalep.cevap = yeniMesajMetni;
    guncelTalep.cevapTarihi = gonderimZamani;
    if (guncelTalep.durum !== "Anlaşma / Satış") {
      guncelTalep.durum = "Teklif Yollandı";
    }

    const taban = bulutUrlAl();
    let bulutBasarili = false;
    if (taban) {
      const r1 = await fetch(`${taban}/ms124_veri/taleplerById/${encodeURIComponent(idStr)}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(guncelTalep)
      });
      const r2 = await veriyiKaydet();
      bulutBasarili = r1.ok || r2;
    }

    input.value = "";
    mevcutTalepMesajlariniGuncelle();

    if (rozet) {
      rozet.className = `badge ${talepRozetRengi(guncelTalep.durum)}`;
      rozet.textContent = guncelTalep.durum;
    }
    if (bilgi) {
      if (bulutBasarili) {
        bilgi.className = "form-text text-success fw-semibold";
        bilgi.textContent = `✓ Müşteriye iletildi (${gonderimZamani})`;
      } else {
        bilgi.className = "form-text text-danger fw-semibold";
        bilgi.textContent = "Uyarı: Bulut bağlantısına yazılamadı, internet bağlantınızı kontrol edin.";
      }
    }
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Cevabı Kaydet ve Gönder";
    }
    setTimeout(() => { kayitKilitli = false; }, 1000);
  }
};

window.talepSatisaDonustur = async function(id) {
  const idStr = String(id);
  const kampSec = document.getElementById("gelirKamp_" + idStr);
  const tutarInp = document.getElementById("gelirTutar_" + idStr);
  const tutar = Number(tutarInp ? tutarInp.value : 0) || 0;
  const kampId = kampSec ? kampSec.value : "";

  kayitKilitli = true;
  try {
    await buluttanCek();
    const talep = diziYap(veriDurumu.talepler).find(t => String(t.id) === idStr);
    if (!talep) return;

    const kamp = veriDurumu.kampanyalar.find(k => String(k.id) === String(kampId)) || veriDurumu.kampanyalar[0];
    if (kamp && tutar > 0) {
      kamp.gelir = Number(kamp.gelir || 0) + tutar;
    }

    if (!talep.satisaIslendi) {
      talep.satisaIslendi = true;
      veriDurumu.ekstraDonusum = Number(veriDurumu.ekstraDonusum || 0) + 1;
      veriDurumu.loglar.unshift({
        tarih: tarihSaat(),
        kaynak: `Talep (${talep.kod})`,
        kampanya: kamp ? kamp.ad : talep.hizmet,
        cihaz: talep.cihaz || "Web",
        tur: tutar > 0 ? `Anlaşma (+${formatSayi(tutar)} TL)` : "Anlaşma"
      });
    }

    talep.durum = "Anlaşma / Satış";
    await veriyiKaydet();
    arayuzuTamCiz();
  } finally {
    setTimeout(() => { kayitKilitli = false; }, 1000);
  }
};

window.talepSil = async function(id) {
  const silinecekId = String(id);
  kayitKilitli = true;
  try {
    if (!Array.isArray(veriDurumu.silinenTalepIdleri)) veriDurumu.silinenTalepIdleri = [];
    if (!veriDurumu.silinenTalepIdleri.includes(silinecekId)) {
      veriDurumu.silinenTalepIdleri.push(silinecekId);
    }
    veriDurumu.talepler = diziYap(veriDurumu.talepler).filter(t => String(t.id) !== silinecekId);

    const kart = document.getElementById("talepKart_" + silinecekId);
    if (kart) kart.remove();

    const sayac = document.getElementById("talepSayacRozet");
    if (sayac) sayac.textContent = `${veriDurumu.talepler.length} Talep`;
    if (veriDurumu.talepler.length === 0) talepleriTamCiz();

    const taban = bulutUrlAl();
    if (taban) {
      await fetch(`${taban}/ms124_veri/silinenTalepler.json`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [silinecekId]: true })
      });
      await fetch(`${taban}/ms124_veri/taleplerById/${encodeURIComponent(silinecekId)}.json`, {
        method: "DELETE"
      });
    }

    await veriyiKaydet();
  } finally {
    setTimeout(() => { kayitKilitli = false; }, 1000);
  }
};

function arayuzuTamCiz() {
  if (!document.getElementById("panelView")) return;

  const bulutInp = document.getElementById("inpBulutUrl");
  const bulutRozet = document.getElementById("bulutDurumRozet");
  if (bulutInp && document.activeElement !== bulutInp && !bulutInp.value) {
    bulutInp.value = bulutUrlAl();
  }
  if (bulutRozet) {
    if (bulutUrlAl()) {
      bulutRozet.className = "badge bg-success d-flex align-items-center px-2";
      bulutRozet.textContent = "Bulut Aktif";
    } else {
      bulutRozet.className = "badge bg-secondary d-flex align-items-center px-2";
      bulutRozet.textContent = "Yerel Mod";
    }
  }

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

  const filtre = document.getElementById("filtreKanal").value;
  const gosterilecek = filtre === "TUMU"
    ? veriDurumu.kampanyalar
    : veriDurumu.kampanyalar.filter(k => kanalEtiketi(k.kanal) === filtre);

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
      <td class="fw-semibold">${htmlGuvenli(k.ad)}</td>
      <td><span class="badge bg-light text-dark border">${htmlGuvenli(kanalEtiketi(k.kanal))}</span></td>
      <td>${htmlGuvenli(k.model)}</td>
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

  const sonLoglar = (veriDurumu.loglar || []).slice(0, 15);
  document.getElementById("logTablo").innerHTML = sonLoglar.map(l => {
    const temizKaynak = (l.kaynak || "").replace("Google AdWords", "Google Ads");
    return `
      <tr>
        <td>${htmlGuvenli(l.tarih)}</td>
        <td><code>${htmlGuvenli(temizKaynak)}</code></td>
        <td>${htmlGuvenli(l.kampanya)}</td>
        <td>${htmlGuvenli(l.cihaz)}</td>
        <td><span class="badge bg-success-subtle text-success border border-success-subtle">${htmlGuvenli(l.tur)}</span></td>
      </tr>
    `;
  }).join("");

  talepleriTamCiz();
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
    if (barGrafik) {
      barGrafik.data.labels = etiketler;
      barGrafik.data.datasets[0].data = maliyetler;
      barGrafik.data.datasets[1].data = gelirler;
      barGrafik.update("none");
    } else {
      barGrafik = new Chart(ctx1, {
        type: "bar",
        data: {
          labels: etiketler,
          datasets: [
            { label: "Maliyet (TL)", data: maliyetler, backgroundColor: "#ffc107" },
            { label: "Gelir (TL)", data: gelirler, backgroundColor: "#198754" }
          ]
        },
        options: { animation: false, responsive: true, plugins: { legend: { position: "top" } } }
      });
    }
  }

  const ctx2 = document.getElementById("roiGrafik");
  if (ctx2) {
    if (pastaGrafik) {
      pastaGrafik.data.labels = etiketler;
      pastaGrafik.data.datasets[0].data = tiklamalar;
      pastaGrafik.update("none");
    } else {
      pastaGrafik = new Chart(ctx2, {
        type: "doughnut",
        data: {
          labels: etiketler,
          datasets: [{
            data: tiklamalar,
            backgroundColor: ["#0d6efd", "#0dcaf0", "#6f42c1", "#fd7e14", "#20c997", "#198754"]
          }]
        },
        options: { animation: false, responsive: true, plugins: { legend: { position: "bottom" } } }
      });
    }
  }
}

function aracListesiniDoldur() {
  const secici = document.getElementById("aracKampanyaSec");
  if (!secici) return;
  const oncekiSecim = secici.value;
  secici.innerHTML = veriDurumu.kampanyalar.map(k =>
    `<option value="${k.id}">${htmlGuvenli(k.ad)} (${htmlGuvenli(kanalEtiketi(k.kanal))})</option>`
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
  document.getElementById("aracQrImg").src = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(takipUrl)}`;
  document.getElementById("aracBannerKod").value = `<a href="${takipUrl}" target="_blank"><img src="https://via.placeholder.com/728x90?text=${encodeURIComponent(kamp.ad)}" alt="${htmlGuvenli(kamp.ad)}"></a>`;
  document.getElementById("aracTextKod").value = `<a href="${takipUrl}" target="_blank" rel="sponsored">${htmlGuvenli(kamp.ad)} - Kampanyayı İncele</a>`;
}

window.aracaSec = function(id) {
  document.getElementById("aracKampanyaSec").value = id;
  aracKodlariniUret();
  document.getElementById("araclar").scrollIntoView({ behavior: "smooth" });
};

window.kampanyaSil = async function(id) {
  const silinecekId = String(id);
  if (!Array.isArray(veriDurumu.silinenKampanyaIdleri)) veriDurumu.silinenKampanyaIdleri = [];
  if (!veriDurumu.silinenKampanyaIdleri.includes(silinecekId)) {
    veriDurumu.silinenKampanyaIdleri.push(silinecekId);
  }
  veriDurumu.kampanyalar = veriDurumu.kampanyalar.filter(k => String(k.id) !== silinecekId);
  await veriyiKaydet();
  arayuzuTamCiz();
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

function musteriKodunuKaydet(kod) {
  const temizKod = String(kod || "").trim().toUpperCase();
  if (!temizKod) return;
  try {
    localStorage.setItem(MUSTERI_SON_KOD_ANAHTAR, temizKod);
    const mevcutListe = JSON.parse(localStorage.getItem(MUSTERI_KOD_LISTESI_ANAHTAR) || "[]");
    const guncelListe = [temizKod, ...(Array.isArray(mevcutListe) ? mevcutListe.filter(k => k !== temizKod) : [])].slice(0, 10);
    localStorage.setItem(MUSTERI_KOD_LISTESI_ANAHTAR, JSON.stringify(guncelListe));
  } catch (e) {}
}

function musteriKayitliKodlar() {
  const kodlar = new Set();
  try {
    const son = (localStorage.getItem(MUSTERI_SON_KOD_ANAHTAR) || "").trim().toUpperCase();
    if (son) kodlar.add(son);
    const liste = JSON.parse(localStorage.getItem(MUSTERI_KOD_LISTESI_ANAHTAR) || "[]");
    if (Array.isArray(liste)) {
      liste.forEach(k => { if (k) kodlar.add(String(k).trim().toUpperCase()); });
    }
  } catch (e) {}
  return Array.from(kodlar);
}

function talepHatirlatmaNotlariniEkle() {
  const formEl = document.getElementById("donusumForm");
  if (formEl && !document.getElementById("talepFormNotUyari")) {
    const notDiv = document.createElement("div");
    notDiv.id = "talepFormNotUyari";
    notDiv.className = "alert alert-warning py-2 px-3 small mt-3 mb-0";
    notDiv.innerHTML = `<strong>Not:</strong> Talep gönderdikten sonra ekranda çıkacak <strong>Talep Numaranızı (ör. TLP-1234)</strong> mutlaka unutmayın veya bir yere not alın. Uzman cevabını görmek ve karşılıklı mesajlaşmak için aşağıdaki sorgulama bölümünden bu numara ile erişeceksiniz.`;
    formEl.insertAdjacentElement("afterend", notDiv);
  }

  const sorguInp = document.getElementById("sorguKodInput");
  if (sorguInp && !document.getElementById("talepSorguNotUyari")) {
    const grup = sorguInp.closest(".input-group") || sorguInp.parentElement;
    if (grup) {
      const infoDiv = document.createElement("div");
      infoDiv.id = "talepSorguNotUyari";
      infoDiv.className = "form-text text-muted mb-2";
      infoDiv.innerHTML = `Not aldığınız talep numaranızı girerek uzman yanıtını görüntüleyebilir ve karşılıklı mesajlaşabilirsiniz.`;
      grup.insertAdjacentElement("beforebegin", infoDiv);
    }
  }
}

function musteriSohbetBalonlariHtml(bulunan) {
  const mesajlar = talepMesajlariniAl(bulunan);
  if (mesajlar.length === 0) {
    return `<div class="text-muted small">Talebiniz inceleniyor, uzman yanıtı geldiğinde buradan karşılıklı mesajlaşabilirsiniz.</div>`;
  }
  return mesajlar.map(m => {
    const musteriMi = m.gonderen === "musteri";
    return `
      <div class="d-flex flex-column ${musteriMi ? "align-items-end" : "align-items-start"} mb-2">
        <div class="px-3 py-2 rounded-3 small ${musteriMi ? "bg-dark text-white" : "bg-primary text-white"}" style="max-width: 85%;">
          <div class="fw-semibold mb-1" style="font-size: 0.72rem; opacity: 0.85;">
            ${musteriMi ? "Siz" : "Uzman Yanıtı"} • ${htmlGuvenli(m.tarih)}
          </div>
          <div>${htmlGuvenli(m.metin)}</div>
        </div>
      </div>
    `;
  }).join("");
}

function musteriCevapKutusunuGoster(bulunanListesi) {
  const sonucEl = document.getElementById("talepSorguSonuc");
  const frmSonucEl = document.getElementById("frmSonuc");
  if (!sonucEl || !Array.isArray(bulunanListesi) || bulunanListesi.length === 0) return;

  Array.from(sonucEl.children).forEach(el => {
    if (!el.id || !el.id.startsWith("musteriTalepKart_")) {
      el.remove();
    }
  });

  bulunanListesi.forEach(bulunan => {
    const kod = String(bulunan.kod || "").toUpperCase();
    const mesajlar = talepMesajlariniAl(bulunan);
    const uzmanCevapVerdiMi = mesajlar.some(m => m.gonderen === "uzman") || Boolean(bulunan.cevap && String(bulunan.cevap).trim());
    const limitDoldu = mesajlar.length >= MAX_TALEP_MESAJ;
    const mesajImza = JSON.stringify([bulunan.durum, uzmanCevapVerdiMi, limitDoldu, mesajlar.map(m => m.id)]);

    let kart = document.getElementById("musteriTalepKart_" + kod);
    if (!kart || !document.getElementById("musteriMesajAlani_" + kod)) {
      if (kart) kart.remove();
      const div = document.createElement("div");
      div.id = "musteriTalepKart_" + kod;
      div.className = "border rounded-3 p-3 bg-light mb-2";
      div.setAttribute("data-musteri-imza", mesajImza);
      div.innerHTML = `
        <div class="d-flex flex-wrap justify-content-between gap-2 mb-1">
          <strong>${htmlGuvenli(kod)} — ${htmlGuvenli(bulunan.ad)} (${htmlGuvenli(bulunan.sirket)})</strong>
          <span id="musteriDurumRozet_${kod}" class="badge ${talepRozetRengi(bulunan.durum)}">${htmlGuvenli(bulunan.durum || "Yeni Talep")}</span>
        </div>
        <div class="text-muted small mb-1">Hizmet: ${htmlGuvenli(bulunan.hizmet)} • Tarih: ${htmlGuvenli(bulunan.tarih)}</div>
        <div class="small text-secondary mb-2">Sohbete tekrar erişmek için <strong>${htmlGuvenli(kod)}</strong> numaranızı not almayı unutmayın.</div>
        <div id="musteriMesajAlani_${kod}" class="p-2 bg-white border rounded ${uzmanCevapVerdiMi ? "border-primary shadow-sm" : ""}" style="max-height: 240px; overflow-y: auto;">
          ${musteriSohbetBalonlariHtml(bulunan)}
        </div>
        <div id="musteriCevapFormAlani_${kod}" class="mt-2 ${uzmanCevapVerdiMi ? "" : "d-none"}">
          <div class="d-flex justify-content-between align-items-center mb-1">
            <span class="small fw-semibold text-primary">Uzmana Yanıt Gönder</span>
            <span id="musteriMesajSayac_${kod}" class="badge bg-secondary-subtle text-dark">${mesajlar.length}/${MAX_TALEP_MESAJ}</span>
          </div>
          <div class="input-group input-group-sm">
            <input type="text" id="musteriMesajInp_${kod}" class="form-control bg-white" ${limitDoldu ? "disabled" : ""} placeholder="${limitDoldu ? "Mesaj sınırına ulaşıldı (50/50)" : "Uzmana yeni mesajınızı yazın..."}" onkeydown="if(event.key==='Enter'){event.preventDefault();musteriMesajGonder('${kod}');}">
            <button type="button" id="musteriMesajBtn_${kod}" class="btn btn-primary" ${limitDoldu ? "disabled" : ""} onclick="musteriMesajGonder('${kod}')">Gönder</button>
          </div>
          <div id="musteriMesajBilgi_${kod}" class="form-text"></div>
        </div>
      `;
      sonucEl.prepend(div);
      const mesajAlani = document.getElementById("musteriMesajAlani_" + kod);
      if (mesajAlani) mesajAlani.scrollTop = mesajAlani.scrollHeight;
    } else if (kart.getAttribute("data-musteri-imza") !== mesajImza) {
      kart.setAttribute("data-musteri-imza", mesajImza);
      const rozet = document.getElementById("musteriDurumRozet_" + kod);
      if (rozet) {
        rozet.className = `badge ${talepRozetRengi(bulunan.durum)}`;
        rozet.textContent = bulunan.durum || "Yeni Talep";
      }
      const mesajAlani = document.getElementById("musteriMesajAlani_" + kod);
      if (mesajAlani) {
        if (uzmanCevapVerdiMi) mesajAlani.classList.add("border-primary", "shadow-sm");
        mesajAlani.innerHTML = musteriSohbetBalonlariHtml(bulunan);
        mesajAlani.scrollTop = mesajAlani.scrollHeight;
      }
      const formAlani = document.getElementById("musteriCevapFormAlani_" + kod);
      if (formAlani && uzmanCevapVerdiMi) {
        formAlani.classList.remove("d-none");
      }
      const inpEl = document.getElementById("musteriMesajInp_" + kod);
      const btnEl = document.getElementById("musteriMesajBtn_" + kod);
      if (inpEl && limitDoldu) {
        inpEl.disabled = true;
        inpEl.placeholder = "Mesaj sınırına ulaşıldı (50/50)";
      }
      if (btnEl && limitDoldu) {
        btnEl.disabled = true;
      }
      const sayacEl = document.getElementById("musteriMesajSayac_" + kod);
      if (sayacEl) {
        sayacEl.textContent = `${mesajlar.length}/${MAX_TALEP_MESAJ}`;
      }
    }
  });

  const ilkCevapli = bulunanListesi.find(b => {
    const mesajlar = talepMesajlariniAl(b);
    return mesajlar.some(m => m.gonderen === "uzman") || (b.cevap && String(b.cevap).trim() !== "");
  });
  if (ilkCevapli && frmSonucEl) {
    const mesajlar = talepMesajlariniAl(ilkCevapli);
    const sonUzman = [...mesajlar].reverse().find(m => m.gonderen === "uzman");
    const gosterilecekMetin = sonUzman ? sonUzman.metin : ilkCevapli.cevap;
    frmSonucEl.className = "alert alert-primary mt-3 mb-0 small";
    frmSonucEl.innerHTML = `
      <div class="fw-bold mb-1">Uzman Yanıtı Geldi (${htmlGuvenli(ilkCevapli.kod)})</div>
      <div class="mb-1">${htmlGuvenli(gosterilecekMetin)}</div>
      <div class="text-muted">Talep numaranızı (<strong>${htmlGuvenli(ilkCevapli.kod)}</strong>) unutmayın; aşağıdaki sohbet alanından cevap yazabilirsiniz.</div>
    `;
    frmSonucEl.classList.remove("d-none");
  }
}

window.musteriMesajGonder = async function(kod) {
  const temizKod = String(kod || "").trim().toUpperCase();
  const inp = document.getElementById("musteriMesajInp_" + temizKod);
  const btn = document.getElementById("musteriMesajBtn_" + temizKod);
  const bilgi = document.getElementById("musteriMesajBilgi_" + temizKod);
  if (!inp) return;

  const metin = inp.value.trim();
  if (!metin) {
    if (bilgi) {
      bilgi.className = "form-text text-danger";
      bilgi.textContent = "Lütfen mesajınızı yazın.";
    }
    return;
  }

  const gonderimZamani = tarihSaat();
  kayitKilitli = true;
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Gönderiliyor...";
  }

  try {
    await buluttanCek();
    const talep = diziYap(veriDurumu.talepler).find(t => String(t.kod || "").toUpperCase() === temizKod);
    if (!talep) return;

    const mevcutMesajlar = talepMesajlariniAl(talep);
    if (mevcutMesajlar.length >= MAX_TALEP_MESAJ) {
      if (bilgi) {
        bilgi.className = "form-text text-danger";
        bilgi.textContent = `Maksimum ${MAX_TALEP_MESAJ} mesaj sınırına ulaşıldı.`;
      }
      return;
    }

    const yeniMesaj = {
      id: "msg_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      gonderen: "musteri",
      metin,
      tarih: gonderimZamani
    };

    talep.mesajlar = [...mevcutMesajlar, yeniMesaj];
    if (talep.durum !== "Anlaşma / Satış") {
      talep.durum = "Görüşülüyor";
    }

    const taban = bulutUrlAl();
    let bulutOk = false;
    if (taban) {
      const r1 = await fetch(`${taban}/ms124_veri/taleplerById/${encodeURIComponent(String(talep.id))}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(talep)
      });
      const r2 = await veriyiKaydet();
      bulutOk = r1.ok || r2;
    }

    inp.value = "";
    musteriCevapKutusunuGoster([talep]);

    if (bilgi) {
      if (bulutOk) {
        bilgi.className = "form-text text-success fw-semibold";
        bilgi.textContent = `✓ Mesajınız uzmana iletildi (${gonderimZamani})`;
      } else {
        bilgi.className = "form-text text-danger";
        bilgi.textContent = "Bağlantı hatası: Mesaj gönderilemedi.";
      }
    }
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Gönder";
    }
    setTimeout(() => { kayitKilitli = false; }, 1000);
  }
};

async function musteriTalebiOtomatikKontrol() {
  if (kayitKilitli) return;
  const sorguInp = document.getElementById("sorguKodInput");
  const sonucEl = document.getElementById("talepSorguSonuc");
  if (!sorguInp || !sonucEl) return;

  const yazilanKod = (sorguInp.value || "").trim().toUpperCase();
  const kayitliKodlar = musteriKayitliKodlar();

  if (!yazilanKod && kayitliKodlar.length > 0 && document.activeElement !== sorguInp) {
    sorguInp.value = kayitliKodlar[0];
  }

  const aranacakKodlar = yazilanKod ? [yazilanKod, ...kayitliKodlar.filter(k => k !== yazilanKod)] : kayitliKodlar;
  if (aranacakKodlar.length === 0) return;

  await buluttanCek();
  const eslesenler = aranacakKodlar
    .map(kod => diziYap(veriDurumu.talepler).find(t => String(t.kod || "").toUpperCase() === kod))
    .filter(Boolean);

  if (eslesenler.length > 0) {
    musteriCevapKutusunuGoster(eslesenler);
  }
}

if (document.getElementById("panelView")) {
  const btnBulutKaydet = document.getElementById("btnBulutKaydet");
  if (btnBulutKaydet) {
    btnBulutKaydet.addEventListener("click", async function() {
      const inp = document.getElementById("inpBulutUrl");
      const temiz = (inp ? inp.value : "").trim().replace(/\/$/, "");
      localStorage.setItem(BULUT_ANAHTAR, temiz);
      await buluttanCek();
      await veriyiKaydet();
      arayuzuTamCiz();
    });
  }

  document.getElementById("yeniKampanyaForm").addEventListener("submit", async function(e) {
    e.preventDefault();
    await buluttanCek();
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
    arayuzuTamCiz();
  });

  document.getElementById("filtreKanal").addEventListener("change", () => arayuzuTamCiz());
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
    arayuzuTamCiz();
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

  setInterval(async () => {
    await buluttanCek();
    sadeceYeniTalepleriEkle();
  }, 6000);
}

["simButce", "simCpc", "simCr", "simSepet"].forEach(id => {
  const el = document.getElementById(id);
  if (el) el.addEventListener("input", roiSimulasyonu);
});

document.querySelectorAll(".senaryo-btn").forEach(btn => {
  btn.addEventListener("click", function() {
    document.getElementById("simButce").value = this.dataset.butce;
    document.getElementById("simCpc").value = this.dataset.cpc;
    document.getElementById("simCr").value = this.dataset.cr;
    document.getElementById("simSepet").value = this.dataset.sepet;
    roiSimulasyonu();
  });
});

const btnTalepSorgula = document.getElementById("btnTalepSorgula");
if (btnTalepSorgula) {
  btnTalepSorgula.addEventListener("click", async function() {
    await buluttanCek();
    const kod = (document.getElementById("sorguKodInput").value || "").trim().toUpperCase();
    const sonucEl = document.getElementById("talepSorguSonuc");
    if (!kod) {
      sonucEl.innerHTML = `<span class="text-danger">Lütfen geçerli bir talep kodu girin.</span>`;
      return;
    }
    musteriKodunuKaydet(kod);
    const bulunan = diziYap(veriDurumu.talepler).find(t => String(t.kod || "").toUpperCase() === kod);
    if (!bulunan) {
      sonucEl.innerHTML = `<span class="text-danger"><strong>${htmlGuvenli(kod)}</strong> koduna ait talep bulunamadı.</span>`;
      return;
    }
    const eskiKart = document.getElementById("musteriTalepKart_" + kod);
    if (eskiKart) eskiKart.remove();
    musteriCevapKutusunuGoster([bulunan]);
  });
}

const form = document.getElementById("donusumForm");
if (form) {
  form.addEventListener("submit", async function(e) {
    e.preventDefault();
    await buluttanCek();

    const ad = document.getElementById("frmAd").value.trim();
    const sirket = document.getElementById("frmSirket").value.trim();
    const iletisim = (document.getElementById("frmIletisim")?.value || "").trim();
    const hizmet = document.getElementById("frmHizmet").value;
    const butce = Number(document.getElementById("frmButce")?.value || 0) || 0;
    const not = (document.getElementById("frmNot")?.value || "").trim();
    const kod = "TLP-" + Math.floor(1000 + Math.random() * 9000);
    const tarih = tarihSaat();
    const cihaz = cihazAdi();

    if (!Array.isArray(veriDurumu.talepler)) veriDurumu.talepler = [];
    if (!Array.isArray(veriDurumu.loglar)) veriDurumu.loglar = [];

    const yeniTalep = {
      id: "tlp_" + Date.now(),
      kod,
      ad,
      sirket,
      iletisim,
      hizmet,
      butce,
      not,
      cevap: "",
      durum: "Yeni Talep",
      tarih,
      cihaz,
      satisaIslendi: false,
      mesajlar: []
    };

    veriDurumu.talepler.unshift(yeniTalep);
    veriDurumu.ekstraDonusum = Number(veriDurumu.ekstraDonusum || 0) + 1;
    veriDurumu.loglar.unshift({
      tarih,
      kaynak: `${kod} (${sirket})`,
      kampanya: hizmet,
      cihaz,
      tur: "Analiz Talebi"
    });

    const taban = bulutUrlAl();
    if (taban) {
      await fetch(`${taban}/ms124_veri/taleplerById/${encodeURIComponent(yeniTalep.id)}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(yeniTalep)
      });
    }
    await veriyiKaydet();
    musteriKodunuKaydet(kod);

    const sonuc = document.getElementById("frmSonuc");
    if (sonuc) {
      sonuc.className = "alert alert-success mt-3 mb-0 small";
      sonuc.innerHTML = `
        <div class="fw-bold mb-1">Talebiniz alındı! Talep Numaranız: <span class="badge bg-dark">${kod}</span></div>
        <div><strong>Önemli Not:</strong> Talep numaranızı unutmayın veya mutlaka bir yere not alın. Uzman yanıtı geldiğinde ve karşılıklı mesajlaşmaya devam etmek istediğinizde aşağıdaki <em>Talep Durumu ve Uzman Cevabı</em> bölümünden bu numara ile erişeceksiniz.</div>
      `;
      sonuc.classList.remove("d-none");
    }
    const sorguInp = document.getElementById("sorguKodInput");
    if (sorguInp) sorguInp.value = kod;
    musteriCevapKutusunuGoster([yeniTalep]);
    this.reset();
  });
}

(async function baslat() {
  talepHatirlatmaNotlariniEkle();
  await buluttanCek();
  await gelenTrafigiIsle();
  arayuzuTamCiz();
  roiSimulasyonu();
  await musteriTalebiOtomatikKontrol();

  if (document.getElementById("talepSorguSonuc")) {
    setInterval(musteriTalebiOtomatikKontrol, 2500);
  }
})();
