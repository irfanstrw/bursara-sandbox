// Representative IDX-style universe for the sandbox. Prices are static
// reference snapshots used only to seed a deterministic simulation — they are
// NOT live market data and are not claimed to be exact official IDX values.
// Board: UTAMA (Main), PENGEMBANGAN (Development), AKSELERASI, EKONOMI BARU.
// Status: ACTIVE or SUSPEND (halted). FCA has been removed for now.

export type Board = "UTAMA" | "PENGEMBANGAN" | "AKSELERASI" | "EKONOMI BARU";
export type InstrumentStatus = "ACTIVE" | "SUSPEND";

export interface UniverseEntry {
  symbol: string;
  name: string;
  sector: string;
  board: Board;
  status: InstrumentStatus;
  reference: number;
}

type Row = [string, string, string, Board, InstrumentStatus, number];

const ROWS: Row[] = [
  ["BBCA", "Bank Central Asia Tbk", "Financials", "UTAMA", "ACTIVE", 6475],
  ["BBRI", "Bank Rakyat Indonesia (Persero) Tbk", "Financials", "UTAMA", "ACTIVE", 3740],
  ["BMRI", "Bank Mandiri (Persero) Tbk", "Financials", "UTAMA", "ACTIVE", 4460],
  ["BBNI", "Bank Negara Indonesia (Persero) Tbk", "Financials", "UTAMA", "ACTIVE", 4200],
  ["BRIS", "Bank Syariah Indonesia Tbk", "Financials", "UTAMA", "ACTIVE", 2790],
  ["ARTO", "Bank Jago Tbk", "Financials", "PENGEMBANGAN", "ACTIVE", 2380],
  ["BBTN", "Bank Tabungan Negara (Persero) Tbk", "Financials", "UTAMA", "ACTIVE", 1240],
  ["BDMN", "Bank Danamon Indonesia Tbk", "Financials", "UTAMA", "ACTIVE", 2560],
  ["BJBR", "Bank Pembangunan Daerah Jawa Barat Tbk", "Financials", "UTAMA", "ACTIVE", 985],
  ["BJTM", "Bank Pembangunan Daerah Jawa Timur Tbk", "Financials", "UTAMA", "ACTIVE", 615],
  ["PNBN", "Bank Pan Indonesia Tbk", "Financials", "UTAMA", "ACTIVE", 1720],
  ["MEGA", "Bank Mega Tbk", "Financials", "UTAMA", "ACTIVE", 5900],
  ["NISP", "Bank OCBC NISP Tbk", "Financials", "UTAMA", "ACTIVE", 1340],
  ["BTPS", "Bank BTPN Syariah Tbk", "Financials", "UTAMA", "ACTIVE", 985],
  ["AGRO", "Bank Raya Indonesia Tbk", "Financials", "PENGEMBANGAN", "ACTIVE", 296],
  ["BBHI", "Allo Bank Indonesia Tbk", "Financials", "PENGEMBANGAN", "ACTIVE", 985],
  ["BANK", "Bank Aladin Syariah Tbk", "Financials", "PENGEMBANGAN", "ACTIVE", 1240],
  ["BSIM", "Bank Sinarmas Tbk", "Financials", "UTAMA", "ACTIVE", 288],
  ["TLKM", "Telkom Indonesia (Persero) Tbk", "Infrastructure", "UTAMA", "ACTIVE", 2730],
  ["ISAT", "Indosat Tbk", "Infrastructure", "UTAMA", "ACTIVE", 2140],
  ["EXCL", "XL Axiata Tbk", "Infrastructure", "UTAMA", "ACTIVE", 2190],
  ["TOWR", "Sarana Menara Nusantara Tbk", "Infrastructure", "UTAMA", "ACTIVE", 785],
  ["TBIG", "Tower Bersama Infrastructure Tbk", "Infrastructure", "UTAMA", "ACTIVE", 1950],
  ["MTEL", "Dayamitra Telekomunikasi Tbk", "Infrastructure", "UTAMA", "ACTIVE", 685],
  ["JSMR", "Jasa Marga (Persero) Tbk", "Infrastructure", "UTAMA", "ACTIVE", 4680],
  ["PGAS", "Perusahaan Gas Negara Tbk", "Energy", "UTAMA", "ACTIVE", 1615],
  ["PGEO", "Pertamina Geothermal Energy Tbk", "Infrastructure", "UTAMA", "ACTIVE", 1120],
  ["ASII", "Astra International Tbk", "Industrials", "UTAMA", "ACTIVE", 5100],
  ["UNTR", "United Tractors Tbk", "Industrials", "UTAMA", "ACTIVE", 26350],
  ["GJTL", "Gajah Tunggal Tbk", "Consumer Cyclicals", "UTAMA", "ACTIVE", 1085],
  ["ASSA", "Adi Sarana Armada Tbk", "Industrials", "UTAMA", "ACTIVE", 745],
  ["AUTO", "Astra Otoparts Tbk", "Consumer Cyclicals", "UTAMA", "ACTIVE", 2380],
  ["ADMR", "Adaro Minerals Indonesia Tbk", "Energy", "PENGEMBANGAN", "ACTIVE", 1370],
  ["ADRO", "Alamtri Resources Indonesia Tbk", "Energy", "UTAMA", "ACTIVE", 2470],
  ["PTBA", "Bukit Asam Tbk", "Energy", "UTAMA", "ACTIVE", 2850],
  ["ITMG", "Indo Tambangraya Megah Tbk", "Energy", "UTAMA", "ACTIVE", 26100],
  ["HRUM", "Harum Energy Tbk", "Energy", "UTAMA", "ACTIVE", 1180],
  ["INDY", "Indika Energy Tbk", "Energy", "UTAMA", "ACTIVE", 1450],
  ["MEDC", "Medco Energi Internasional Tbk", "Energy", "UTAMA", "ACTIVE", 1180],
  ["AKRA", "AKR Corporindo Tbk", "Energy", "UTAMA", "ACTIVE", 1210],
  ["ELSA", "Elnusa Tbk", "Energy", "UTAMA", "ACTIVE", 348],
  ["ANTM", "Aneka Tambang Tbk", "Basic Materials", "UTAMA", "ACTIVE", 1560],
  ["INCO", "Vale Indonesia Tbk", "Basic Materials", "UTAMA", "ACTIVE", 3620],
  ["TINS", "Timah Tbk", "Basic Materials", "UTAMA", "ACTIVE", 1015],
  ["MDKA", "Merdeka Copper Gold Tbk", "Basic Materials", "UTAMA", "ACTIVE", 2170],
  ["MBMA", "Merdeka Battery Materials Tbk", "Basic Materials", "PENGEMBANGAN", "ACTIVE", 424],
  ["NCKL", "Trimegah Bangun Persada Tbk", "Basic Materials", "UTAMA", "ACTIVE", 895],
  ["INKP", "Indah Kiat Pulp & Paper Tbk", "Basic Materials", "UTAMA", "ACTIVE", 8125],
  ["TKIM", "Pabrik Kertas Tjiwi Kimia Tbk", "Basic Materials", "UTAMA", "ACTIVE", 6350],
  ["SMGR", "Semen Indonesia (Persero) Tbk", "Basic Materials", "UTAMA", "ACTIVE", 3480],
  ["INTP", "Indocement Tunggal Prakarsa Tbk", "Basic Materials", "UTAMA", "ACTIVE", 6725],
  ["BRPT", "Barito Pacific Tbk", "Basic Materials", "UTAMA", "ACTIVE", 985],
  ["TPIA", "Chandra Asri Pacific Tbk", "Basic Materials", "UTAMA", "ACTIVE", 8100],
  ["ESSA", "ESSA Industries Indonesia Tbk", "Energy", "UTAMA", "ACTIVE", 745],
  ["UNVR", "Unilever Indonesia Tbk", "Consumer Non-Cyclicals", "UTAMA", "ACTIVE", 1720],
  ["ICBP", "Indofood CBP Sukses Makmur Tbk", "Consumer Non-Cyclicals", "UTAMA", "ACTIVE", 11550],
  ["INDF", "Indofood Sukses Makmur Tbk", "Consumer Non-Cyclicals", "UTAMA", "ACTIVE", 7625],
  ["MYOR", "Mayora Indah Tbk", "Consumer Non-Cyclicals", "UTAMA", "ACTIVE", 2380],
  ["GGRM", "Gudang Garam Tbk", "Consumer Non-Cyclicals", "UTAMA", "ACTIVE", 10850],
  ["HMSP", "H.M. Sampoerna Tbk", "Consumer Non-Cyclicals", "UTAMA", "ACTIVE", 645],
  ["AMRT", "Sumber Alfaria Trijaya Tbk", "Consumer Non-Cyclicals", "UTAMA", "ACTIVE", 2470],
  ["CPIN", "Charoen Pokphand Indonesia Tbk", "Consumer Non-Cyclicals", "UTAMA", "ACTIVE", 4820],
  ["JPFA", "Japfa Comfeed Indonesia Tbk", "Consumer Non-Cyclicals", "UTAMA", "ACTIVE", 1785],
  ["ULTJ", "Ultrajaya Milk Industry Tbk", "Consumer Non-Cyclicals", "UTAMA", "ACTIVE", 1785],
  ["KLBF", "Kalbe Farma Tbk", "Healthcare", "UTAMA", "ACTIVE", 1420],
  ["SIDO", "Industri Jamu dan Farmasi Sido Muncul Tbk", "Healthcare", "UTAMA", "ACTIVE", 585],
  ["KAEF", "Kimia Farma Tbk", "Healthcare", "UTAMA", "ACTIVE", 620],
  ["MIKA", "Mitra Keluarga Karyasehat Tbk", "Healthcare", "UTAMA", "ACTIVE", 2680],
  ["HEAL", "Medikaloka Hermina Tbk", "Healthcare", "UTAMA", "ACTIVE", 1385],
  ["SILO", "Siloam International Hospitals Tbk", "Healthcare", "UTAMA", "ACTIVE", 2560],
  ["PRDA", "Prodia Widyahusada Tbk", "Healthcare", "UTAMA", "ACTIVE", 1120],
  ["GOTO", "GoTo Gojek Tokopedia Tbk", "Technology", "EKONOMI BARU", "ACTIVE", 84],
  ["BUKA", "Bukalapak.com Tbk", "Technology", "EKONOMI BARU", "ACTIVE", 118],
  ["EMTK", "Elang Mahkota Teknologi Tbk", "Technology", "UTAMA", "ACTIVE", 424],
  ["MTDL", "Metrodata Electronics Tbk", "Technology", "UTAMA", "ACTIVE", 505],
  ["DCII", "DCI Indonesia Tbk", "Technology", "PENGEMBANGAN", "ACTIVE", 38500],
  ["WIFI", "Solusi Sinergi Digital Tbk", "Technology", "AKSELERASI", "ACTIVE", 2050],
  ["SMRA", "Summarecon Agung Tbk", "Properties & Real Estate", "UTAMA", "ACTIVE", 565],
  ["BSDE", "Bumi Serpong Damai Tbk", "Properties & Real Estate", "UTAMA", "ACTIVE", 1085],
  ["CTRA", "Ciputra Development Tbk", "Properties & Real Estate", "UTAMA", "ACTIVE", 1180],
  ["PWON", "Pakuwon Jati Tbk", "Properties & Real Estate", "UTAMA", "ACTIVE", 452],
  ["ASRI", "Alam Sutera Realty Tbk", "Properties & Real Estate", "UTAMA", "ACTIVE", 198],
  ["DILD", "Intiland Development Tbk", "Properties & Real Estate", "UTAMA", "ACTIVE", 178],
  ["PANI", "Pantai Indah Kapuk Dua Tbk", "Properties & Real Estate", "UTAMA", "ACTIVE", 12450],
  ["CBDK", "Citra Buana Prasida Tbk", "Properties & Real Estate", "PENGEMBANGAN", "ACTIVE", 4200],
  ["PTPP", "PP (Persero) Tbk", "Industrials", "UTAMA", "ACTIVE", 424],
  ["ADHI", "Adhi Karya (Persero) Tbk", "Industrials", "UTAMA", "ACTIVE", 268],
  ["JKON", "Jaya Konstruksi Manggala Pratama Tbk", "Industrials", "UTAMA", "ACTIVE", 208],
  ["WTON", "Wijaya Karya Beton Tbk", "Basic Materials", "UTAMA", "ACTIVE", 202],
  ["ACES", "Aspirasi Hidup Indonesia Tbk", "Consumer Cyclicals", "UTAMA", "ACTIVE", 785],
  ["MAPI", "Mitra Adiperkasa Tbk", "Consumer Cyclicals", "UTAMA", "ACTIVE", 1385],
  ["MAPA", "Map Aktif Adiperkasa Tbk", "Consumer Cyclicals", "UTAMA", "ACTIVE", 745],
  ["ERAA", "Erajaya Swasembada Tbk", "Consumer Cyclicals", "UTAMA", "ACTIVE", 424],
  ["LPPF", "Matahari Department Store Tbk", "Consumer Cyclicals", "UTAMA", "ACTIVE", 1620],
  ["RALS", "Ramayana Lestari Sentosa Tbk", "Consumer Cyclicals", "UTAMA", "ACTIVE", 505],
  ["SCMA", "Surya Citra Media Tbk", "Consumer Cyclicals", "UTAMA", "ACTIVE", 178],
  ["MNCN", "Media Nusantara Citra Tbk", "Consumer Cyclicals", "UTAMA", "ACTIVE", 296],
  ["BIRD", "Blue Bird Tbk", "Consumer Cyclicals", "UTAMA", "ACTIVE", 1620],
  ["FILM", "MD Entertainment Tbk", "Consumer Cyclicals", "PENGEMBANGAN", "ACTIVE", 1740],
  ["MSIN", "MNC Digital Entertainment Tbk", "Consumer Cyclicals", "UTAMA", "ACTIVE", 424],
  ["CUAN", "Petrindo Jaya Kreasi Tbk", "Energy", "PENGEMBANGAN", "ACTIVE", 2050],
  ["BREN", "Barito Renewables Energy Tbk", "Infrastructure", "UTAMA", "ACTIVE", 6725],
  ["RAJA", "Rukun Raharja Tbk", "Energy", "UTAMA", "ACTIVE", 2380],
  ["AMMN", "Amman Mineral Internasional Tbk", "Basic Materials", "UTAMA", "ACTIVE", 8200],
  ["GEMS", "Golden Energy Mines Tbk", "Energy", "PENGEMBANGAN", "ACTIVE", 9800],
  ["BUMI", "Bumi Resources Tbk", "Energy", "UTAMA", "ACTIVE", 118],
  ["SRTG", "Saratoga Investama Sedaya Tbk", "Financials", "UTAMA", "ACTIVE", 2130],
  ["PNLF", "Panin Financial Tbk", "Financials", "UTAMA", "ACTIVE", 424],
  ["BFIN", "BFI Finance Indonesia Tbk", "Financials", "UTAMA", "ACTIVE", 985],
  ["CFIN", "Clipan Finance Indonesia Tbk", "Financials", "PENGEMBANGAN", "ACTIVE", 296],
  ["TUGU", "Asuransi Tugu Pratama Indonesia Tbk", "Financials", "UTAMA", "ACTIVE", 1085],
  ["MFIN", "Mandala Multifinance Tbk", "Financials", "UTAMA", "ACTIVE", 2380],
  ["DEWA", "Darma Henwa Tbk", "Energy", "PENGEMBANGAN", "ACTIVE", 98],
  ["ENRG", "Energi Mega Persada Tbk", "Energy", "PENGEMBANGAN", "ACTIVE", 129],
  ["BIPI", "Astrindo Nusantara Infrastruktur Tbk", "Energy", "PENGEMBANGAN", "ACTIVE", 92],
  ["KREN", "Kresna Graha Investama Tbk", "Financials", "PENGEMBANGAN", "ACTIVE", 50],
  ["RMKE", "RMK Energy Tbk", "Energy", "PENGEMBANGAN", "ACTIVE", 384],
  ["LUCK", "Sentral Mitra Informatika Tbk", "Technology", "AKSELERASI", "ACTIVE", 66],
  ["BEBS", "Berkah Beton Sadaya Tbk", "Basic Materials", "AKSELERASI", "ACTIVE", 50],
  ["NASA", "Ayana Land International Tbk", "Properties & Real Estate", "AKSELERASI", "ACTIVE", 50],
  ["WIRG", "Wir Group Tbk", "Technology", "PENGEMBANGAN", "ACTIVE", 112],
  ["GOLF", "Bumi Karsa Nusantara Tbk", "Consumer Cyclicals", "AKSELERASI", "ACTIVE", 138],
  ["AWAN", "Digital Mediatama Maxima Tbk", "Technology", "AKSELERASI", "ACTIVE", 72],
  ["BABY", "Multi Spunindo Jaya Tbk", "Consumer Non-Cyclicals", "AKSELERASI", "ACTIVE", 194],
  ["MHKI", "Metro Healthcare Indonesia Tbk", "Healthcare", "PENGEMBANGAN", "ACTIVE", 160],
  ["SURI", "Malacca Trust Wuwungan Insurance Tbk", "Financials", "AKSELERASI", "ACTIVE", 50],
  ["PTMP", "Prima Multi Usaha Indonesia Tbk", "Consumer Cyclicals", "AKSELERASI", "ACTIVE", 55],
  ["ATLA", "Atlantis Subsea Indonesia Tbk", "Energy", "AKSELERASI", "ACTIVE", 84],
  ["VISI", "Visi Telekomunikasi Infrastruktur Tbk", "Infrastructure", "PENGEMBANGAN", "ACTIVE", 210],
  ["MENN", "Menn Teknologi Indonesia Tbk", "Technology", "AKSELERASI", "ACTIVE", 108],
  ["MAIN", "Malindo Feedmill Tbk", "Consumer Non-Cyclicals", "UTAMA", "ACTIVE", 645],
  ["CMRY", "Cisarua Mountain Dairy Tbk", "Consumer Non-Cyclicals", "UTAMA", "ACTIVE", 4680],
  ["ROTI", "Nippon Indosari Corpindo Tbk", "Consumer Non-Cyclicals", "UTAMA", "ACTIVE", 1015],
  ["GOOD", "Garudafood Putra Putri Jaya Tbk", "Consumer Non-Cyclicals", "UTAMA", "ACTIVE", 424],
  ["KEJU", "Mulia Boga Raya Tbk", "Consumer Non-Cyclicals", "PENGEMBANGAN", "ACTIVE", 1785],
  ["TAPG", "Triputra Agro Persada Tbk", "Consumer Non-Cyclicals", "UTAMA", "ACTIVE", 745],
  ["DSNG", "Dharma Satya Nusantara Tbk", "Consumer Non-Cyclicals", "UTAMA", "ACTIVE", 615],
  ["AALI", "Astra Agro Lestari Tbk", "Consumer Non-Cyclicals", "UTAMA", "ACTIVE", 6350],
  ["LSIP", "PP London Sumatra Indonesia Tbk", "Consumer Non-Cyclicals", "UTAMA", "ACTIVE", 1015],
  ["SSMS", "Sawit Sumbermas Sarana Tbk", "Consumer Non-Cyclicals", "UTAMA", "ACTIVE", 1450],
  ["MAPB", "Map Boga Adiperkasa Tbk", "Consumer Cyclicals", "UTAMA", "ACTIVE", 1385],
  ["PZZA", "Sarimelati Kencana Tbk", "Consumer Cyclicals", "UTAMA", "ACTIVE", 645],
  ["ENAK", "Champ Resto Indonesia Tbk", "Consumer Cyclicals", "PENGEMBANGAN", "ACTIVE", 585],
  ["DAYA", "Duta Intidaya Tbk", "Consumer Cyclicals", "PENGEMBANGAN", "ACTIVE", 288],
  ["BOGA", "Bintang Oto Global Tbk", "Consumer Cyclicals", "PENGEMBANGAN", "ACTIVE", 296],
  ["DMND", "Diamond Food Indonesia Tbk", "Consumer Non-Cyclicals", "UTAMA", "ACTIVE", 585],
  ["MLPT", "Multipolar Technology Tbk", "Technology", "UTAMA", "ACTIVE", 2380],
  ["ELIT", "Data Sinergitama Jaya Tbk", "Technology", "PENGEMBANGAN", "ACTIVE", 424],
  ["UVCR", "Trimitra Trans Persada Tbk", "Industrials", "AKSELERASI", "ACTIVE", 138],
  ["HATM", "Habco Trans Maritima Tbk", "Industrials", "AKSELERASI", "ACTIVE", 84],
  ["STRK", "Buana Sentosa Makmur Tbk", "Properties & Real Estate", "AKSELERASI", "ACTIVE", 55],
  ["STAA", "Sumber Tani Agung Resources Tbk", "Consumer Non-Cyclicals", "PENGEMBANGAN", "ACTIVE", 785],
  ["MSJA", "Multi Spunindo Jaya Tbk", "Basic Materials", "PENGEMBANGAN", "ACTIVE", 396],
  ["SMLE", "Satu Visi Edukasi Tbk", "Consumer Cyclicals", "AKSELERASI", "ACTIVE", 72],
  ["BELI", "Global Digital Niaga (Blibli) Tbk", "Technology", "EKONOMI BARU", "ACTIVE", 424],
  ["RATU", "Raharja Energi Cepu Tbk", "Energy", "PENGEMBANGAN", "ACTIVE", 3620],
  ["MDIY", "Mitra Distribusi Indonesia Tbk", "Consumer Cyclicals", "UTAMA", "ACTIVE", 1785],
  ["AADI", "Adaro Andalan Indonesia Tbk", "Energy", "UTAMA", "ACTIVE", 7625],
  ["DSSA", "Dian Swastatika Sentosa Tbk", "Energy", "UTAMA", "ACTIVE", 38500],
  ["SMMA", "Sinarmas Multiartha Tbk", "Financials", "UTAMA", "ACTIVE", 6350],
  ["BABP", "Bank MNC Internasional Tbk", "Financials", "PENGEMBANGAN", "ACTIVE", 62],
  ["PSAB", "J Resources Asia Pasifik Tbk", "Basic Materials", "UTAMA", "ACTIVE", 268],
  ["BRMS", "Bumi Resources Minerals Tbk", "Basic Materials", "PENGEMBANGAN", "ACTIVE", 384],
  ["INAF", "Indofarma Tbk", "Healthcare", "PENGEMBANGAN", "SUSPEND", 128],
  ["WSKT", "Waskita Karya (Persero) Tbk", "Industrials", "UTAMA", "SUSPEND", 202],
  ["WIKA", "Wijaya Karya (Persero) Tbk", "Industrials", "UTAMA", "SUSPEND", 258],
  ["KRAS", "Krakatau Steel (Persero) Tbk", "Basic Materials", "UTAMA", "SUSPEND", 118],
  ["FREN", "Smartfren Telecom Tbk", "Infrastructure", "UTAMA", "SUSPEND", 25],
  ["GARP", "Garuda Indonesia (Persero) Tbk", "Consumer Cyclicals", "UTAMA", "SUSPEND", 50],
];

// ---- Conglomerate groups (fictional/educational mapping) -------------------
// Well-known IDX conglomerate "camps": members tend to move in sympathy on
// group-level sentiment. Names/associations are simplified for the sandbox.
export interface Conglomerate {
  code: string;
  name: string;
  tycoon: string;
  members: string[];
}

export const CONGLOMERATES: Conglomerate[] = [
  { code: "PP", name: "Barito / Prajogo Pangestu Group", tycoon: "Prajogo Pangestu", members: ["BREN", "TPIA", "BRPT", "CUAN", "PTBA"] },
  { code: "SALIM", name: "Salim Group", tycoon: "Anthoni Salim", members: ["INDF", "ICBP", "AMRT", "BUKA", "DCII", "NCKL", "MBMA"] },
  { code: "DJARUM", name: "Djarum Group", tycoon: "Hartono Family", members: ["BBCA", "TOWR", "TBIG", "MSIN"] },
  { code: "SINARMAS", name: "Sinarmas Group", tycoon: "Widjaja Family", members: ["INKP", "TKIM", "BSIM", "DSSA", "SMMA"] },
  { code: "ASTRA", name: "Astra / Jardine Group", tycoon: "Astra International", members: ["ASII", "UNTR", "AUTO", "ASSA"] },
  { code: "MNC", name: "MNC Group", tycoon: "Hary Tanoesoedibjo", members: ["MNCN", "SCMA", "MSIN", "BABP"] },
  { code: "EMTEK", name: "Emtek Group", tycoon: "Sariaatmadja Family", members: ["EMTK", "SCMA", "BUKA"] },
  { code: "BAKRIE", name: "Bakrie Group", tycoon: "Bakrie Family", members: ["BUMI", "ENRG", "BIPI", "DEWA"] },
  { code: "MEDCO", name: "Medco / Panigoro Group", tycoon: "Panigoro Family", members: ["MEDC", "AMMN"] },
  { code: "SARATOGA", name: "Saratoga Group", tycoon: "Sandiaga Uno / Edwin Soeryadjaya", members: ["SRTG", "ADRO", "MDKA", "TUGU"] },
];

const SYMBOL_TO_CONGLOMERATE = new Map<string, Conglomerate>();
for (const group of CONGLOMERATES) {
  for (const sym of group.members) if (!SYMBOL_TO_CONGLOMERATE.has(sym)) SYMBOL_TO_CONGLOMERATE.set(sym, group);
}

export function conglomerateFor(symbol: string): Conglomerate | undefined {
  return SYMBOL_TO_CONGLOMERATE.get(symbol.toUpperCase());
}

export const UNIVERSE: UniverseEntry[] = ROWS
  .filter((row) => row[0].trim().length > 0 && row[5] > 0)
  .map(([symbol, name, sector, board, status, reference]) => ({
    symbol: symbol.trim(),
    name,
    sector,
    board,
    status,
    reference,
  }));
