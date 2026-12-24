export interface PhoneModelEntry {
  label: string;
  brand: string;
  /** Pre-computed lowercase text for instant O(n) substring/token matching */
  searchText: string;
  /** Pre-computed alphanumeric compact key (no spaces/dashes) for queries like "a02s", "hot8", "redmia2" */
  compact: string;
  /** Optional display model codes (e.g. ["SM-A047F"]) */
  codes?: readonly string[];
  /** Pre-computed compact lowercase codes for instant lookup */
  codesCompact?: readonly string[];
}

export interface PhoneModelSearchResult {
  entry: PhoneModelEntry;
  /** The specific hardware model code that matched the user query, if any */
  matchedCode?: string;
}

const RAW_CATALOG: readonly { brand: string; models: readonly string[] }[] = [
  {
    brand: 'Samsung',
    models: [
      // Galaxy A (All Old & New)
      'Samsung A01', 'Samsung A01 Core', 'Samsung A02', 'Samsung A02s',
      'Samsung A03', 'Samsung A03s', 'Samsung A03 Core',
      'Samsung A04', 'Samsung A04e', 'Samsung A04s',
      'Samsung A05', 'Samsung A05s', 'Samsung A06', 'Samsung A06 5G', 'Samsung A07', 'Samsung A07 5G',
      'Samsung A10', 'Samsung A10e', 'Samsung A10s', 'Samsung A11', 'Samsung A12', 'Samsung A12 Nacho',
      'Samsung A13', 'Samsung A13 5G', 'Samsung A14', 'Samsung A14 5G',
      'Samsung A15', 'Samsung A15 5G', 'Samsung A16', 'Samsung A16 5G', 'Samsung A17', 'Samsung A17 5G',
      'Samsung A2 Core', 'Samsung A20', 'Samsung A20e', 'Samsung A20s', 'Samsung A21', 'Samsung A21s',
      'Samsung A22', 'Samsung A22 5G', 'Samsung A23', 'Samsung A23 5G',
      'Samsung A24', 'Samsung A25', 'Samsung A25 5G', 'Samsung A26', 'Samsung A26 5G', 'Samsung A27',
      'Samsung A3 2015', 'Samsung A3 2016', 'Samsung A3 2017',
      'Samsung A30', 'Samsung A30s', 'Samsung A31', 'Samsung A32', 'Samsung A32 5G',
      'Samsung A33', 'Samsung A33 5G', 'Samsung A34', 'Samsung A35', 'Samsung A36', 'Samsung A36 5G', 'Samsung A37',
      'Samsung A40', 'Samsung A40s', 'Samsung A41', 'Samsung A42', 'Samsung A42 5G',
      'Samsung A5 2015', 'Samsung A5 2016', 'Samsung A5 2017',
      'Samsung A50', 'Samsung A50s', 'Samsung A51', 'Samsung A51 5G',
      'Samsung A52', 'Samsung A52 5G', 'Samsung A52s', 'Samsung A52s 5G',
      'Samsung A53', 'Samsung A54', 'Samsung A55', 'Samsung A56', 'Samsung A56 5G', 'Samsung A57',
      'Samsung A6', 'Samsung A6+', 'Samsung A6s',
      'Samsung A7 2015', 'Samsung A7 2016', 'Samsung A7 2017', 'Samsung A7 2018',
      'Samsung A70', 'Samsung A70s', 'Samsung A71', 'Samsung A71 5G', 'Samsung A72', 'Samsung A73',
      'Samsung A8', 'Samsung A8 2018', 'Samsung A8+ 2018', 'Samsung A8s', 'Samsung A80', 'Samsung A82',
      'Samsung A9', 'Samsung A9 2018', 'Samsung A90 5G',
      // Galaxy J (Complete Classic Range)
      'Samsung J1', 'Samsung J1 2016', 'Samsung J1 Ace', 'Samsung J1 Mini', 'Samsung J1 Mini Prime', 'Samsung J1 Nxt',
      'Samsung J2', 'Samsung J2 2015', 'Samsung J2 2016', 'Samsung J2 2017', 'Samsung J2 2018',
      'Samsung J2 Core', 'Samsung J2 Prime', 'Samsung J2 Pro', 'Samsung J2 Pro 2018',
      'Samsung J3 2016', 'Samsung J3 2017', 'Samsung J3 2018', 'Samsung J3 Emerge', 'Samsung J3 Pro',
      'Samsung J4', 'Samsung J4+', 'Samsung J4 Core', 'Samsung J4 Prime',
      'Samsung J5 2015', 'Samsung J5 2016', 'Samsung J5 2017', 'Samsung J5 Prime', 'Samsung J5 Pro',
      'Samsung J6', 'Samsung J6 2018', 'Samsung J6+',
      'Samsung J7 2015', 'Samsung J7 2016', 'Samsung J7 2017', 'Samsung J7 2018', 'Samsung J7 Core',
      'Samsung J7 Nxt', 'Samsung J7 Prime', 'Samsung J7 Prime 2', 'Samsung J7 Pro', 'Samsung J7 Max', 'Samsung J7 Duo',
      'Samsung J8', 'Samsung J8 2018',
      // Classic Older Galaxy (Budget & Legends)
      'Samsung Grand', 'Samsung Grand Duos', 'Samsung Grand 2', 'Samsung Grand Neo', 'Samsung Grand Neo Plus',
      'Samsung Grand Prime', 'Samsung Grand Prime+', 'Samsung Grand Prime Pro', 'Samsung Grand Prime VE',
      'Samsung Core', 'Samsung Core 2', 'Samsung Core Prime', 'Samsung Core Plus',
      'Samsung Trend', 'Samsung Trend Lite', 'Samsung Trend Plus', 'Samsung Trend 2',
      'Samsung Pocket', 'Samsung Pocket Neo', 'Samsung Pocket 2',
      'Samsung Young', 'Samsung Young 2', 'Samsung Star', 'Samsung Star Pro', 'Samsung Star 2',
      'Samsung Fame', 'Samsung Mini', 'Samsung Mini 2',
      'Samsung Ace', 'Samsung Ace 2', 'Samsung Ace 3', 'Samsung Ace 4', 'Samsung Ace Style',
      'Samsung S Duos', 'Samsung S Duos 2', 'Samsung S Duos 3',
      'Samsung Win', 'Samsung Mega 5.8', 'Samsung Mega 6.3', 'Samsung Express', 'Samsung Express 2',
      'Samsung E5', 'Samsung E7', 'Samsung C5', 'Samsung C7', 'Samsung C9 Pro',
      'Samsung On5', 'Samsung On7', 'Samsung On7 Pro', 'Samsung On8',
      // Galaxy M & F (Old & New)
      'Samsung M01', 'Samsung M01s', 'Samsung M01 Core', 'Samsung M02', 'Samsung M02s',
      'Samsung M04', 'Samsung M05', 'Samsung M06', 'Samsung M10', 'Samsung M10s', 'Samsung M11',
      'Samsung M12', 'Samsung M13', 'Samsung M13 5G', 'Samsung M14', 'Samsung M14 5G', 'Samsung M15', 'Samsung M16',
      'Samsung M20', 'Samsung M21', 'Samsung M21s', 'Samsung M22', 'Samsung M23',
      'Samsung M30', 'Samsung M30s', 'Samsung M31', 'Samsung M31s', 'Samsung M32', 'Samsung M32 5G',
      'Samsung M33', 'Samsung M34', 'Samsung M35', 'Samsung M36',
      'Samsung M40', 'Samsung M42', 'Samsung M51', 'Samsung M52', 'Samsung M53', 'Samsung M54', 'Samsung M55', 'Samsung M55s', 'Samsung M56',
      'Samsung F02s', 'Samsung F04', 'Samsung F05', 'Samsung F06',
      'Samsung F12', 'Samsung F13', 'Samsung F14', 'Samsung F15', 'Samsung F16',
      'Samsung F22', 'Samsung F23', 'Samsung F34', 'Samsung F36', 'Samsung F41', 'Samsung F42', 'Samsung F52', 'Samsung F54', 'Samsung F55', 'Samsung F56',
      // Galaxy S, Note, Z & XCover
      'Samsung S3', 'Samsung S3 Mini', 'Samsung S4', 'Samsung S4 Mini',
      'Samsung S5', 'Samsung S5 Mini', 'Samsung S5 Neo',
      'Samsung S6', 'Samsung S6 Edge', 'Samsung S6 Edge+',
      'Samsung S7', 'Samsung S7 Edge', 'Samsung S7 Active',
      'Samsung S8', 'Samsung S8+', 'Samsung S8 Active', 'Samsung S9', 'Samsung S9+',
      'Samsung S10', 'Samsung S10e', 'Samsung S10+', 'Samsung S10 Lite', 'Samsung S10 5G',
      'Samsung S20', 'Samsung S20 FE', 'Samsung S20+', 'Samsung S20 Ultra',
      'Samsung S21', 'Samsung S21 FE', 'Samsung S21+', 'Samsung S21 Ultra',
      'Samsung S22', 'Samsung S22+', 'Samsung S22 Ultra',
      'Samsung S23', 'Samsung S23 FE', 'Samsung S23+', 'Samsung S23 Ultra',
      'Samsung S24', 'Samsung S24 FE', 'Samsung S24+', 'Samsung S24 Ultra',
      'Samsung S25', 'Samsung S25 FE', 'Samsung S25 Edge', 'Samsung S25+', 'Samsung S25 Ultra',
      'Samsung S26', 'Samsung S26+', 'Samsung S26 Ultra',
      'Samsung Note 2', 'Samsung Note 3', 'Samsung Note 3 Neo', 'Samsung Note 4', 'Samsung Note 5', 'Samsung Note 7', 'Samsung Note FE',
      'Samsung Note 8', 'Samsung Note 9', 'Samsung Note 10', 'Samsung Note 10 Lite', 'Samsung Note 10+',
      'Samsung Note 20', 'Samsung Note 20 Ultra',
      'Samsung Z Flip 3', 'Samsung Z Flip 4', 'Samsung Z Flip 5', 'Samsung Z Flip 6', 'Samsung Z Flip 7',
      'Samsung Z Fold 3', 'Samsung Z Fold 4', 'Samsung Z Fold 5', 'Samsung Z Fold 6', 'Samsung Z Fold 7',
      'Samsung XCover 4', 'Samsung XCover 4s', 'Samsung XCover 5', 'Samsung XCover 6 Pro', 'Samsung XCover 7',
      // Galaxy Tab
      'Samsung Tab E', 'Samsung Tab A 2016', 'Samsung Tab A 2017', 'Samsung Tab A 2019',
      'Samsung Tab A 8.0', 'Samsung Tab A 10.1', 'Samsung Tab A 10.5',
      'Samsung Tab A7', 'Samsung Tab A7 Lite', 'Samsung Tab A8', 'Samsung Tab A9', 'Samsung Tab A9+',
      'Samsung Tab S6 Lite', 'Samsung Tab S9 FE', 'Samsung Tab S10 FE'
    ]
  },
  {
    brand: 'Redmi',
    models: [
      // Redmi A (Ultra-Budget Old & New)
      'Redmi A1', 'Redmi A1+', 'Redmi A2', 'Redmi A2+', 'Redmi A3', 'Redmi A3x', 'Redmi A3 Pro',
      'Redmi A4 5G', 'Redmi A5', 'Redmi A5 4G', 'Redmi A6',
      // Redmi Number Series (All Old & New)
      'Redmi 1', 'Redmi 1S', 'Redmi 2', 'Redmi 2A', 'Redmi 2 Pro',
      'Redmi 3', 'Redmi 3S', 'Redmi 3S Prime', 'Redmi 3X', 'Redmi 3 Pro',
      'Redmi 4', 'Redmi 4 Prime', 'Redmi 4A', 'Redmi 4X',
      'Redmi 5', 'Redmi 5A', 'Redmi 5 Plus',
      'Redmi 6', 'Redmi 6A', 'Redmi 6 Pro',
      'Redmi 7', 'Redmi 7A',
      'Redmi 8', 'Redmi 8A', 'Redmi 8A Dual', 'Redmi 8A Pro',
      'Redmi 9', 'Redmi 9A', 'Redmi 9A Sport', 'Redmi 9AT', 'Redmi 9C', 'Redmi 9C NFC',
      'Redmi 9i', 'Redmi 9i Sport', 'Redmi 9 Activ', 'Redmi 9 Power', 'Redmi 9T', 'Redmi 9 Prime',
      'Redmi 10', 'Redmi 10 2022', 'Redmi 10A', 'Redmi 10A Sport', 'Redmi 10C',
      'Redmi 10 Power', 'Redmi 10 Prime', 'Redmi 10 Prime 2022', 'Redmi 10 5G', 'Redmi 10X', 'Redmi 10X Pro',
      'Redmi 11 Prime', 'Redmi 11 Prime 5G',
      'Redmi 12', 'Redmi 12 4G', 'Redmi 12 5G', 'Redmi 12C',
      'Redmi 13', 'Redmi 13 4G', 'Redmi 13 5G', 'Redmi 13C', 'Redmi 13C 5G', 'Redmi 13x',
      'Redmi 14', 'Redmi 14C', 'Redmi 14C 5G',
      'Redmi 15', 'Redmi 15 5G', 'Redmi 15C', 'Redmi 15C 5G',
      // Redmi Note Series (Complete Old & New)
      'Redmi Note', 'Redmi Note 4G', 'Redmi Note 2', 'Redmi Note 3', 'Redmi Note 3 Pro',
      'Redmi Note 4', 'Redmi Note 4X',
      'Redmi Note 5', 'Redmi Note 5A', 'Redmi Note 5A Prime', 'Redmi Note 5 Pro',
      'Redmi Note 6 Pro', 'Redmi Note 7', 'Redmi Note 7S', 'Redmi Note 7 Pro',
      'Redmi Note 8', 'Redmi Note 8T', 'Redmi Note 8 Pro', 'Redmi Note 8 2021',
      'Redmi Note 9', 'Redmi Note 9 4G', 'Redmi Note 9 5G', 'Redmi Note 9S', 'Redmi Note 9T', 'Redmi Note 9 Pro', 'Redmi Note 9 Pro 5G', 'Redmi Note 9 Pro Max',
      'Redmi Note 10', 'Redmi Note 10 Lite', 'Redmi Note 10S', 'Redmi Note 10T', 'Redmi Note 10 5G', 'Redmi Note 10 Pro', 'Redmi Note 10 Pro Max',
      'Redmi Note 11', 'Redmi Note 11 4G', 'Redmi Note 11 5G', 'Redmi Note 11S', 'Redmi Note 11S 5G',
      'Redmi Note 11E', 'Redmi Note 11E Pro', 'Redmi Note 11R', 'Redmi Note 11SE', 'Redmi Note 11T',
      'Redmi Note 11 Pro', 'Redmi Note 11 Pro 4G', 'Redmi Note 11 Pro 5G', 'Redmi Note 11 Pro+',
      'Redmi Note 12', 'Redmi Note 12 4G', 'Redmi Note 12 5G', 'Redmi Note 12S', 'Redmi Note 12R', 'Redmi Note 12T', 'Redmi Note 12 Turbo',
      'Redmi Note 12 Pro', 'Redmi Note 12 Pro 4G', 'Redmi Note 12 Pro 5G', 'Redmi Note 12 Pro+',
      'Redmi Note 13', 'Redmi Note 13 4G', 'Redmi Note 13 5G', 'Redmi Note 13R', 'Redmi Note 13R Pro',
      'Redmi Note 13 Pro', 'Redmi Note 13 Pro 4G', 'Redmi Note 13 Pro 5G', 'Redmi Note 13 Pro+',
      'Redmi Note 14', 'Redmi Note 14 4G', 'Redmi Note 14 5G', 'Redmi Note 14S',
      'Redmi Note 14 Pro', 'Redmi Note 14 Pro 4G', 'Redmi Note 14 Pro 5G', 'Redmi Note 14 Pro+',
      'Redmi Note 15', 'Redmi Note 15 5G', 'Redmi Note 15 Pro', 'Redmi Note 15 Pro+',
      // Redmi Go / S / Y / K / Pad
      'Redmi Go', 'Redmi Pro', 'Redmi S2', 'Redmi Y1', 'Redmi Y1 Lite', 'Redmi Y2', 'Redmi Y3',
      'Redmi K20', 'Redmi K20 Pro', 'Redmi K30', 'Redmi K30 Pro', 'Redmi K40', 'Redmi K50', 'Redmi K60', 'Redmi K70', 'Redmi K80',
      'Redmi Pad', 'Redmi Pad SE', 'Redmi Pad SE 8.7', 'Redmi Pad Pro', 'Redmi Pad 2'
    ]
  },
  {
    brand: 'Xiaomi',
    models: [
      'Xiaomi Mi A1', 'Xiaomi Mi A2', 'Xiaomi Mi A2 Lite', 'Xiaomi Mi A3',
      'Xiaomi Mi 8 Lite', 'Xiaomi Mi 9 Lite', 'Xiaomi Mi 9T', 'Xiaomi Mi 9T Pro',
      'Xiaomi Mi 10T', 'Xiaomi Mi 10T Lite', 'Xiaomi Mi 10T Pro',
      'Xiaomi Mi 11 Lite', 'Xiaomi 11 Lite 5G NE', 'Xiaomi 11T', 'Xiaomi 11T Pro',
      'Xiaomi 12', 'Xiaomi 12 Lite', 'Xiaomi 12T', 'Xiaomi 12T Pro',
      'Xiaomi 13', 'Xiaomi 13 Lite', 'Xiaomi 13T', 'Xiaomi 13T Pro',
      'Xiaomi 14', 'Xiaomi 14T', 'Xiaomi 14T Pro'
    ]
  },
  {
    brand: 'Poco',
    models: [
      'Poco C3', 'Poco C31', 'Poco C40', 'Poco C50', 'Poco C51', 'Poco C55', 'Poco C61', 'Poco C65', 'Poco C75',
      'Poco M2', 'Poco M2 Pro', 'Poco M3', 'Poco M3 Pro', 'Poco M4', 'Poco M4 5G', 'Poco M4 Pro',
      'Poco M5', 'Poco M5s', 'Poco M6', 'Poco M6 5G', 'Poco M6 Pro', 'Poco M7 Pro',
      'Poco X2', 'Poco X3', 'Poco X3 NFC', 'Poco X3 Pro', 'Poco X3 GT',
      'Poco X4 Pro', 'Poco X4 GT', 'Poco X5', 'Poco X5 Pro', 'Poco X6', 'Poco X6 Pro', 'Poco X7', 'Poco X7 Pro',
      'Poco F1', 'Poco F3', 'Poco F4', 'Poco F5', 'Poco F5 Pro', 'Poco F6', 'Poco F6 Pro'
    ]
  },
  {
    brand: 'Infinix',
    models: [
      // Smart Series (All Old & New)
      'Infinix Smart', 'Infinix Smart 2', 'Infinix Smart 2 HD', 'Infinix Smart 2 Pro',
      'Infinix Smart 3', 'Infinix Smart 3 Plus',
      'Infinix Smart 4', 'Infinix Smart 4c', 'Infinix Smart 4 Plus',
      'Infinix Smart 5', 'Infinix Smart 5A', 'Infinix Smart 5 Pro',
      'Infinix Smart 6', 'Infinix Smart 6 HD', 'Infinix Smart 6 Plus', 'Infinix Smart 6 NFC',
      'Infinix Smart 7', 'Infinix Smart 7 HD', 'Infinix Smart 7 Plus',
      'Infinix Smart 8', 'Infinix Smart 8 HD', 'Infinix Smart 8 Plus', 'Infinix Smart 8 Pro',
      'Infinix Smart 9', 'Infinix Smart 9 HD', 'Infinix Smart 9 Pro',
      'Infinix Smart 10', 'Infinix Smart 10 HD', 'Infinix Smart 10 Plus', 'Infinix Smart 11', 'Infinix Smart 20',
      // Hot Series (All Old & New)
      'Infinix Hot 2', 'Infinix Hot 3', 'Infinix Hot 3 LTE',
      'Infinix Hot 4', 'Infinix Hot 4 Lite', 'Infinix Hot 4 Pro',
      'Infinix Hot 5', 'Infinix Hot 5 Lite',
      'Infinix Hot 6', 'Infinix Hot 6X', 'Infinix Hot 6 Pro',
      'Infinix Hot 7', 'Infinix Hot 7 Pro',
      'Infinix Hot 8', 'Infinix Hot 8 Lite',
      'Infinix Hot 9', 'Infinix Hot 9 Play', 'Infinix Hot 9 Pro',
      'Infinix Hot 10', 'Infinix Hot 10 Lite', 'Infinix Hot 10 Play', 'Infinix Hot 10S', 'Infinix Hot 10S NFC', 'Infinix Hot 10i', 'Infinix Hot 10T',
      'Infinix Hot 11', 'Infinix Hot 11 Play', 'Infinix Hot 11S', 'Infinix Hot 11S NFC', 'Infinix Hot 11 2022',
      'Infinix Hot 12', 'Infinix Hot 12 Play', 'Infinix Hot 12 Play NFC', 'Infinix Hot 12i', 'Infinix Hot 12 Pro',
      'Infinix Hot 20', 'Infinix Hot 20 Play', 'Infinix Hot 20i', 'Infinix Hot 20S', 'Infinix Hot 20 5G',
      'Infinix Hot 30', 'Infinix Hot 30 Play', 'Infinix Hot 30 Play NFC', 'Infinix Hot 30i', 'Infinix Hot 30 5G',
      'Infinix Hot 40', 'Infinix Hot 40i', 'Infinix Hot 40 Pro',
      'Infinix Hot 50', 'Infinix Hot 50i', 'Infinix Hot 50 Pro', 'Infinix Hot 50 Pro+', 'Infinix Hot 50 5G',
      'Infinix Hot 60', 'Infinix Hot 60i', 'Infinix Hot 60 Pro', 'Infinix Hot 60 Pro+', 'Infinix Hot 60 5G',
      'Infinix Hot S', 'Infinix Hot S3', 'Infinix Hot S3X',
      // Note Series (All Old & New)
      'Infinix Note 2', 'Infinix Note 3', 'Infinix Note 3 Pro', 'Infinix Note 4', 'Infinix Note 4 Pro',
      'Infinix Note 5', 'Infinix Note 5 Stylus', 'Infinix Note 6',
      'Infinix Note 7', 'Infinix Note 7 Lite', 'Infinix Note 8', 'Infinix Note 8i',
      'Infinix Note 10', 'Infinix Note 10 Pro', 'Infinix Note 10 Pro NFC',
      'Infinix Note 11', 'Infinix Note 11i', 'Infinix Note 11S', 'Infinix Note 11 Pro',
      'Infinix Note 12', 'Infinix Note 12 G88', 'Infinix Note 12 G96', 'Infinix Note 12i', 'Infinix Note 12i 2022',
      'Infinix Note 12 Pro', 'Infinix Note 12 Pro 5G', 'Infinix Note 12 VIP', 'Infinix Note 12 2023',
      'Infinix Note 30', 'Infinix Note 30i', 'Infinix Note 30 Pro', 'Infinix Note 30 5G', 'Infinix Note 30 VIP',
      'Infinix Note 40', 'Infinix Note 40 5G', 'Infinix Note 40S', 'Infinix Note 40X', 'Infinix Note 40 Pro', 'Infinix Note 40 Pro 5G', 'Infinix Note 40 Pro+',
      'Infinix Note 50', 'Infinix Note 50s', 'Infinix Note 50 Pro', 'Infinix Note 50 Pro+', 'Infinix Note 60',
      // S, Zero, GT & Pad
      'Infinix S2', 'Infinix S2 Pro', 'Infinix S3', 'Infinix S3X', 'Infinix S4', 'Infinix S5', 'Infinix S5 Lite', 'Infinix S5 Pro',
      'Infinix Zero 3', 'Infinix Zero 4', 'Infinix Zero 4 Plus', 'Infinix Zero 5', 'Infinix Zero 5 Pro',
      'Infinix Zero 6', 'Infinix Zero 6 Pro', 'Infinix Zero 8', 'Infinix Zero 8i',
      'Infinix Zero X', 'Infinix Zero X Neo', 'Infinix Zero X Pro',
      'Infinix Zero 5G', 'Infinix Zero 5G 2023', 'Infinix Zero 20', 'Infinix Zero 30', 'Infinix Zero 30 5G',
      'Infinix Zero 40', 'Infinix Zero 40 5G', 'Infinix Zero Flip', 'Infinix Zero Ultra',
      'Infinix GT 10 Pro', 'Infinix GT 20 Pro', 'Infinix GT 30 Pro', 'Infinix Xpad'
    ]
  },
  {
    brand: 'Tecno',
    models: [
      // Pop Series (All Old & New)
      'Tecno Pop 1', 'Tecno Pop 1 Pro',
      'Tecno Pop 2', 'Tecno Pop 2 Mini', 'Tecno Pop 2 Air', 'Tecno Pop 2F', 'Tecno Pop 2 Plus', 'Tecno Pop 2 Power',
      'Tecno Pop 3', 'Tecno Pop 3 Plus', 'Tecno Pop 4', 'Tecno Pop 4 Air', 'Tecno Pop 4 Pro',
      'Tecno Pop 5', 'Tecno Pop 5 Go', 'Tecno Pop 5 Lite', 'Tecno Pop 5 LTE', 'Tecno Pop 5 Pro', 'Tecno Pop 5C', 'Tecno Pop 5S', 'Tecno Pop 5X',
      'Tecno Pop 6', 'Tecno Pop 6 Go', 'Tecno Pop 6 Pro',
      'Tecno Pop 7', 'Tecno Pop 7 Pro', 'Tecno Pop 8',
      'Tecno Pop 9', 'Tecno Pop 9 4G', 'Tecno Pop 9 5G', 'Tecno Pop 10', 'Tecno Pop 10C', 'Tecno Pop X', 'Tecno Pop X Pro',
      // Spark Series (All Old & New)
      'Tecno Spark', 'Tecno Spark K7', 'Tecno Spark Plus K9',
      'Tecno Spark 2', 'Tecno Spark 2 Air',
      'Tecno Spark 3', 'Tecno Spark 3 Pro',
      'Tecno Spark 4', 'Tecno Spark 4 Air', 'Tecno Spark 4 Lite',
      'Tecno Spark 5', 'Tecno Spark 5 Air', 'Tecno Spark 5 Pro',
      'Tecno Spark 6', 'Tecno Spark 6 Air', 'Tecno Spark 6 Go',
      'Tecno Spark 7', 'Tecno Spark 7T', 'Tecno Spark 7P', 'Tecno Spark 7 Pro',
      'Tecno Spark 8', 'Tecno Spark 8C', 'Tecno Spark 8P', 'Tecno Spark 8T', 'Tecno Spark 8 Pro',
      'Tecno Spark 9', 'Tecno Spark 9T', 'Tecno Spark 9 Pro',
      'Tecno Spark 10', 'Tecno Spark 10C', 'Tecno Spark 10 Pro', 'Tecno Spark 10 5G',
      'Tecno Spark 20', 'Tecno Spark 20C', 'Tecno Spark 20 Pro', 'Tecno Spark 20 Pro+', 'Tecno Spark 20 Pro 5G',
      'Tecno Spark 30', 'Tecno Spark 30C', 'Tecno Spark 30 Pro', 'Tecno Spark 30 5G',
      'Tecno Spark 40', 'Tecno Spark 40C', 'Tecno Spark 40 Pro', 'Tecno Spark 40 Pro+',
      'Tecno Spark Go 2020', 'Tecno Spark Go 2021', 'Tecno Spark Go 2022', 'Tecno Spark Go 2023', 'Tecno Spark Go 2024',
      'Tecno Spark Go 1', 'Tecno Spark Go 1S', 'Tecno Spark Go 2', 'Tecno Spark Slim',
      // Camon Series (All Old & New)
      'Tecno Camon X', 'Tecno Camon X Pro', 'Tecno Camon i', 'Tecno Camon i2', 'Tecno Camon i4',
      'Tecno Camon 11', 'Tecno Camon 11 Pro', 'Tecno Camon 12', 'Tecno Camon 12 Air', 'Tecno Camon 12 Pro',
      'Tecno Camon 15', 'Tecno Camon 15 Air', 'Tecno Camon 15 Pro', 'Tecno Camon 15 Premier',
      'Tecno Camon 16', 'Tecno Camon 16 S', 'Tecno Camon 16 Pro', 'Tecno Camon 16 Premier',
      'Tecno Camon 17', 'Tecno Camon 17P', 'Tecno Camon 17 Pro',
      'Tecno Camon 18', 'Tecno Camon 18P', 'Tecno Camon 18i', 'Tecno Camon 18T', 'Tecno Camon 18 Premier',
      'Tecno Camon 19', 'Tecno Camon 19 Neo', 'Tecno Camon 19 Pro', 'Tecno Camon 19 Pro 5G',
      'Tecno Camon 20', 'Tecno Camon 20s Pro', 'Tecno Camon 20 Pro', 'Tecno Camon 20 Pro 5G', 'Tecno Camon 20 Premier',
      'Tecno Camon 30', 'Tecno Camon 30S', 'Tecno Camon 30S Pro', 'Tecno Camon 30 5G', 'Tecno Camon 30 Pro', 'Tecno Camon 30 Premier',
      'Tecno Camon 40', 'Tecno Camon 40 Pro', 'Tecno Camon 40 Pro 5G', 'Tecno Camon 40 Premier',
      // Pova, Pouvoir, Phantom, Classic W/F/WX & Megapad
      'Tecno Pova', 'Tecno Pova 2', 'Tecno Pova 3', 'Tecno Pova 4', 'Tecno Pova 4 Pro',
      'Tecno Pova 5', 'Tecno Pova 5 Pro', 'Tecno Pova 6', 'Tecno Pova 6 Neo', 'Tecno Pova 6 Pro',
      'Tecno Pova 7', 'Tecno Pova 7 Pro', 'Tecno Pova Neo', 'Tecno Pova Neo 2', 'Tecno Pova Neo 3', 'Tecno Pova Curve',
      'Tecno Pouvoir 1', 'Tecno Pouvoir 2', 'Tecno Pouvoir 2 Air', 'Tecno Pouvoir 3', 'Tecno Pouvoir 3 Air', 'Tecno Pouvoir 3 Plus', 'Tecno Pouvoir 4', 'Tecno Pouvoir 4 Pro',
      'Tecno Phantom 8', 'Tecno Phantom 9', 'Tecno Phantom X', 'Tecno Phantom X2', 'Tecno Phantom X2 Pro', 'Tecno Phantom V Fold', 'Tecno Phantom V Flip',
      'Tecno W1', 'Tecno W2', 'Tecno W3', 'Tecno W4', 'Tecno W5',
      'Tecno F1', 'Tecno F2', 'Tecno F2 LTE', 'Tecno F3', 'Tecno F4',
      'Tecno WX3', 'Tecno WX3P', 'Tecno WX4', 'Tecno K8', 'Tecno L8', 'Tecno L9 Plus', 'Tecno R6', 'Tecno R7', 'Tecno S1',
      'Tecno T301', 'Tecno T349', 'Tecno T351', 'Tecno T372', 'Tecno T401', 'Tecno T454', 'Tecno T465', 'Tecno T528',
      'Tecno Megapad 10', 'Tecno Megapad 11'
    ]
  },
  {
    brand: 'itel',
    models: [
      // A Series (All Old & New)
      'Itel A11', 'Itel A11D', 'Itel A12', 'Itel A13', 'Itel A13 Plus', 'Itel A14', 'Itel A14 Max',
      'Itel A15', 'Itel A16', 'Itel A16 Plus', 'Itel A17', 'Itel A18',
      'Itel A20', 'Itel A21', 'Itel A22', 'Itel A22 Pro', 'Itel A23', 'Itel A23 Pro', 'Itel A23R', 'Itel A23S',
      'Itel A24', 'Itel A24 Pro', 'Itel A25', 'Itel A25 Pro', 'Itel A26', 'Itel A27',
      'Itel A31', 'Itel A32F', 'Itel A33', 'Itel A33 Plus', 'Itel A33 Pro', 'Itel A35', 'Itel A36', 'Itel A37',
      'Itel A40', 'Itel A41', 'Itel A41 Plus', 'Itel A42 Plus', 'Itel A44', 'Itel A44 Air', 'Itel A44 Power', 'Itel A44 Pro',
      'Itel A45', 'Itel A46', 'Itel A47', 'Itel A48', 'Itel A49',
      'Itel A50', 'Itel A50C', 'Itel A51', 'Itel A52', 'Itel A52S', 'Itel A53',
      'Itel A55', 'Itel A55 LTE', 'Itel A56', 'Itel A56 Pro', 'Itel A58', 'Itel A58 Lite', 'Itel A58 Pro',
      'Itel A60', 'Itel A60s', 'Itel A62', 'Itel A70', 'Itel A80', 'Itel A90', 'Itel A95 5G', 'Itel A100', 'Itel A100C',
      // P & Power Series (All Old & New)
      'Itel P11', 'Itel P12', 'Itel P13', 'Itel P13 Plus', 'Itel P15', 'Itel P17', 'Itel P17 Pro',
      'Itel P31', 'Itel P32', 'Itel P33', 'Itel P33 Plus',
      'Itel P36', 'Itel P36 Play', 'Itel P36 Pro', 'Itel P36 Pro LTE',
      'Itel P37', 'Itel P37 Pro', 'Itel P38', 'Itel P38 Pro',
      'Itel P40', 'Itel P40+', 'Itel P40 NFC', 'Itel P51',
      'Itel P55', 'Itel P55+', 'Itel P55T', 'Itel P55 5G', 'Itel P65', 'Itel P65C', 'Itel P70',
      'Itel Power 55', 'Itel Power 70',
      // S & Super Series (All Old & New)
      'Itel S11', 'Itel S11 Plus', 'Itel S11 Pro', 'Itel S12', 'Itel S13', 'Itel S13 Pro',
      'Itel S15', 'Itel S15 Pro', 'Itel S16', 'Itel S16 Pro', 'Itel S17', 'Itel S18', 'Itel S18 Pro',
      'Itel S21', 'Itel S23', 'Itel S23+', 'Itel S24', 'Itel S25', 'Itel S25 Ultra', 'Itel S26', 'Itel Super 26 Ultra',
      'Itel S31', 'Itel S32', 'Itel S32 Mini', 'Itel S33', 'Itel S41', 'Itel S42',
      // Vision, City, Color, RS, Pad & Classic Feature Phones
      'Itel Vision 1', 'Itel Vision 1 Plus', 'Itel Vision 1 Pro',
      'Itel Vision 2', 'Itel Vision 2S', 'Itel Vision 2 Plus',
      'Itel Vision 3', 'Itel Vision 3 Plus', 'Itel Vision 5', 'Itel Vision 5 Plus',
      'Itel City 100', 'Itel Color Pro 5G', 'Itel RS4', 'Itel Pad 1', 'Itel Pad 2',
      'Itel 2160', 'Itel 2163', 'Itel 5081', 'Itel 5606', 'Itel 5615', 'Itel 5625',
      'Itel Magic 2', 'Itel Magic 3', 'Itel Magic 4', 'Itel Value 100', 'Itel Value 110'
    ]
  },
  {
    brand: 'Realme',
    models: [
      // C Series (Budget)
      'Realme C1', 'Realme C2', 'Realme C3', 'Realme C3i',
      'Realme C11', 'Realme C11 2021', 'Realme C12', 'Realme C15', 'Realme C17',
      'Realme C20', 'Realme C21', 'Realme C21Y', 'Realme C25', 'Realme C25s', 'Realme C25Y',
      'Realme C30', 'Realme C30s', 'Realme C31', 'Realme C33', 'Realme C35',
      'Realme C51', 'Realme C53', 'Realme C55',
      'Realme C61', 'Realme C63', 'Realme C65', 'Realme C67', 'Realme C75',
      // Note / Number / Narzo
      'Realme Note 50', 'Realme Note 60', 'Realme Note 60x',
      'Realme 5', 'Realme 5i', 'Realme 5s', 'Realme 5 Pro',
      'Realme 6', 'Realme 6i', 'Realme 6 Pro',
      'Realme 7', 'Realme 7i', 'Realme 7 Pro',
      'Realme 8', 'Realme 8i', 'Realme 8 5G', 'Realme 8 Pro',
      'Realme 9', 'Realme 9i', 'Realme 9 Pro', 'Realme 9 Pro+',
      'Realme 10', 'Realme 10 Pro', 'Realme 11', 'Realme 11 Pro', 'Realme 11x',
      'Realme 12', 'Realme 12+', 'Realme 12 Pro', 'Realme 12x',
      'Realme 13', 'Realme 13+', 'Realme 14x',
      'Realme Narzo 20', 'Realme Narzo 20A', 'Realme Narzo 30', 'Realme Narzo 30A',
      'Realme Narzo 50', 'Realme Narzo 50A', 'Realme Narzo 50i', 'Realme Narzo 50i Prime',
      'Realme Narzo N53', 'Realme Narzo N55', 'Realme Narzo 60x', 'Realme Narzo 70'
    ]
  },
  {
    brand: 'Oppo',
    models: [
      // A Series (Budget & Popular)
      'Oppo A1k', 'Oppo A3s', 'Oppo A3', 'Oppo A3x', 'Oppo A5', 'Oppo A5s', 'Oppo A5 2020',
      'Oppo A7', 'Oppo A7n', 'Oppo A9 2020', 'Oppo A11k', 'Oppo A12', 'Oppo A12e', 'Oppo A12s',
      'Oppo A15', 'Oppo A15s', 'Oppo A16', 'Oppo A16k', 'Oppo A16e', 'Oppo A16s',
      'Oppo A17', 'Oppo A17k', 'Oppo A18', 'Oppo A31', 'Oppo A32', 'Oppo A33', 'Oppo A36', 'Oppo A38', 'Oppo A40',
      'Oppo A52', 'Oppo A53', 'Oppo A53s', 'Oppo A54', 'Oppo A54s', 'Oppo A55', 'Oppo A57', 'Oppo A57s', 'Oppo A58', 'Oppo A59',
      'Oppo A60', 'Oppo A71', 'Oppo A72', 'Oppo A73', 'Oppo A74', 'Oppo A76', 'Oppo A77', 'Oppo A77s', 'Oppo A78', 'Oppo A79',
      'Oppo A80', 'Oppo A83', 'Oppo A91', 'Oppo A92', 'Oppo A93', 'Oppo A94', 'Oppo A95', 'Oppo A96', 'Oppo A98',
      // F & Reno Series
      'Oppo F5', 'Oppo F7', 'Oppo F9', 'Oppo F11', 'Oppo F11 Pro', 'Oppo F15', 'Oppo F17', 'Oppo F19', 'Oppo F21 Pro',
      'Oppo Reno 2F', 'Oppo Reno 3', 'Oppo Reno 4', 'Oppo Reno 4 Lite', 'Oppo Reno 5', 'Oppo Reno 5 Lite',
      'Oppo Reno 6', 'Oppo Reno 6 Lite', 'Oppo Reno 7', 'Oppo Reno 8', 'Oppo Reno 8T',
      'Oppo Reno 10', 'Oppo Reno 11', 'Oppo Reno 11F', 'Oppo Reno 12', 'Oppo Reno 12F'
    ]
  },
  {
    brand: 'Huawei',
    models: [
      // Y Series (Budget)
      'Huawei Y5 2017', 'Huawei Y5 2018', 'Huawei Y5 2019', 'Huawei Y5 Lite', 'Huawei Y5p',
      'Huawei Y6 2017', 'Huawei Y6 2018', 'Huawei Y6 2019', 'Huawei Y6s', 'Huawei Y6p',
      'Huawei Y7 2017', 'Huawei Y7 2018', 'Huawei Y7 2019', 'Huawei Y7 Prime 2018', 'Huawei Y7 Prime 2019',
      'Huawei Y7p', 'Huawei Y7a', 'Huawei Y8p', 'Huawei Y8s',
      'Huawei Y9 2018', 'Huawei Y9 2019', 'Huawei Y9 Prime 2019', 'Huawei Y9s', 'Huawei Y9a',
      // Nova & P Series
      'Huawei Nova Y60', 'Huawei Nova Y61', 'Huawei Nova Y70', 'Huawei Nova Y71', 'Huawei Nova Y72',
      'Huawei Nova Y90', 'Huawei Nova Y91',
      'Huawei Nova 3i', 'Huawei Nova 5T', 'Huawei Nova 7i', 'Huawei Nova 8i', 'Huawei Nova 9', 'Huawei Nova 9 SE',
      'Huawei Nova 10', 'Huawei Nova 10 SE', 'Huawei Nova 11', 'Huawei Nova 11i', 'Huawei Nova 12i', 'Huawei Nova 12s',
      'Huawei P Smart 2018', 'Huawei P Smart 2019', 'Huawei P Smart Z', 'Huawei P Smart 2020', 'Huawei P Smart 2021',
      'Huawei P10 Lite', 'Huawei P20 Lite', 'Huawei P30', 'Huawei P30 Lite', 'Huawei P30 Pro',
      'Huawei P40 Lite', 'Huawei P40 Lite E', 'Huawei Mate 10 Lite', 'Huawei Mate 20 Lite'
    ]
  },
  {
    brand: 'Honor',
    models: [
      'Honor X5', 'Honor X5 Plus', 'Honor X5b', 'Honor X5b Plus',
      'Honor X6', 'Honor X6a', 'Honor X6b',
      'Honor X7', 'Honor X7a', 'Honor X7b', 'Honor X7c',
      'Honor X8', 'Honor X8a', 'Honor X8b', 'Honor X8c',
      'Honor X9', 'Honor X9a', 'Honor X9b', 'Honor X9c',
      'Honor 7A', 'Honor 7C', 'Honor 7S', 'Honor 8A', 'Honor 8C', 'Honor 8S', 'Honor 8X',
      'Honor 9A', 'Honor 9C', 'Honor 9S', 'Honor 9X', 'Honor 9X Lite',
      'Honor 10 Lite', 'Honor 20 Lite', 'Honor 20e',
      'Honor 50', 'Honor 50 Lite', 'Honor 70', 'Honor 90', 'Honor 90 Lite', 'Honor 200', 'Honor 200 Lite',
      'Honor Play 5T', 'Honor Play 6T', 'Honor Play 20', 'Honor Play 30'
    ]
  },
  {
    brand: 'Vivo',
    models: [
      'Vivo Y01', 'Vivo Y02', 'Vivo Y02s', 'Vivo Y02t', 'Vivo Y03', 'Vivo Y04',
      'Vivo Y11', 'Vivo Y12', 'Vivo Y12s', 'Vivo Y12a', 'Vivo Y12i',
      'Vivo Y15', 'Vivo Y15s', 'Vivo Y16', 'Vivo Y17', 'Vivo Y17s', 'Vivo Y18', 'Vivo Y19', 'Vivo Y19s',
      'Vivo Y20', 'Vivo Y20s', 'Vivo Y20G', 'Vivo Y21', 'Vivo Y21s', 'Vivo Y21T', 'Vivo Y22', 'Vivo Y22s',
      'Vivo Y27', 'Vivo Y27s', 'Vivo Y28', 'Vivo Y30', 'Vivo Y31', 'Vivo Y33s', 'Vivo Y35', 'Vivo Y36',
      'Vivo Y50', 'Vivo Y51', 'Vivo Y53s', 'Vivo Y55', 'Vivo Y56', 'Vivo Y70', 'Vivo Y72', 'Vivo Y76',
      'Vivo Y91', 'Vivo Y91C', 'Vivo Y93', 'Vivo Y95',
      'Vivo V20', 'Vivo V21', 'Vivo V23', 'Vivo V25', 'Vivo V27', 'Vivo V29', 'Vivo V30', 'Vivo V40 Lite'
    ]
  },
  {
    brand: 'iPhone',
    models: [
      'iPhone 6', 'iPhone 6 Plus', 'iPhone 6s', 'iPhone 6s Plus',
      'iPhone 7', 'iPhone 7 Plus', 'iPhone 8', 'iPhone 8 Plus',
      'iPhone SE 2016', 'iPhone SE 2020', 'iPhone SE 2022',
      'iPhone X', 'iPhone XR', 'iPhone XS', 'iPhone XS Max',
      'iPhone 11', 'iPhone 11 Pro', 'iPhone 11 Pro Max',
      'iPhone 12', 'iPhone 12 Mini', 'iPhone 12 Pro', 'iPhone 12 Pro Max',
      'iPhone 13', 'iPhone 13 Mini', 'iPhone 13 Pro', 'iPhone 13 Pro Max',
      'iPhone 14', 'iPhone 14 Plus', 'iPhone 14 Pro', 'iPhone 14 Pro Max',
      'iPhone 15', 'iPhone 15 Plus', 'iPhone 15 Pro', 'iPhone 15 Pro Max',
      'iPhone 16', 'iPhone 16 Plus', 'iPhone 16 Pro', 'iPhone 16 Pro Max', 'iPhone 16e'
    ]
  },
  {
    brand: 'Nokia',
    models: [
      'Nokia 1', 'Nokia 1 Plus', 'Nokia 1.3', 'Nokia 1.4',
      'Nokia 2.1', 'Nokia 2.2', 'Nokia 2.3', 'Nokia 2.4',
      'Nokia 3.1', 'Nokia 3.2', 'Nokia 3.4', 'Nokia 4.2',
      'Nokia 5.1', 'Nokia 5.3', 'Nokia 5.4', 'Nokia 6.1', 'Nokia 6.2', 'Nokia 7.2', 'Nokia 8.3',
      'Nokia C1', 'Nokia C1 Plus', 'Nokia C2', 'Nokia C01 Plus',
      'Nokia C10', 'Nokia C12', 'Nokia C20', 'Nokia C21', 'Nokia C21 Plus', 'Nokia C22',
      'Nokia C30', 'Nokia C31', 'Nokia C32',
      'Nokia G10', 'Nokia G11', 'Nokia G20', 'Nokia G21', 'Nokia G22', 'Nokia G42',
      'Nokia 105', 'Nokia 106', 'Nokia 110', 'Nokia 130', 'Nokia 150', 'Nokia 210', 'Nokia 215', 'Nokia 220', 'Nokia 225', 'Nokia 235', 'Nokia 3310'
    ]
  },
  {
    brand: 'ZTE',
    models: [
      'ZTE Blade A3', 'ZTE Blade A5 2019', 'ZTE Blade A5 2020', 'ZTE Blade A7 2019', 'ZTE Blade A7 2020',
      'ZTE Blade A31', 'ZTE Blade A31 Lite', 'ZTE Blade A33', 'ZTE Blade A34', 'ZTE Blade A35',
      'ZTE Blade A51', 'ZTE Blade A52', 'ZTE Blade A53', 'ZTE Blade A53 Pro', 'ZTE Blade A54', 'ZTE Blade A55',
      'ZTE Blade A71', 'ZTE Blade A72', 'ZTE Blade A72s', 'ZTE Blade A73', 'ZTE Blade A75',
      'ZTE Blade V20 Smart', 'ZTE Blade V30', 'ZTE Blade V40', 'ZTE Blade V50',
      'ZTE Nubia Music', 'ZTE Nubia Neo'
    ]
  },
  {
    brand: 'Motorola',
    models: [
      'Moto E6', 'Moto E6s', 'Moto E6 Play', 'Moto E7', 'Moto E7 Power', 'Moto E7i Power',
      'Moto E13', 'Moto E14', 'Moto E20', 'Moto E22', 'Moto E22i', 'Moto E32', 'Moto E40',
      'Moto G8 Power', 'Moto G9 Play', 'Moto G9 Power', 'Moto G10', 'Moto G13', 'Moto G14', 'Moto G15',
      'Moto G20', 'Moto G22', 'Moto G23', 'Moto G24', 'Moto G30', 'Moto G31', 'Moto G32', 'Moto G34',
      'Moto G42', 'Moto G52', 'Moto G53', 'Moto G54', 'Moto G60', 'Moto G72', 'Moto G84',
      'Motorola Edge 30', 'Motorola Edge 40', 'Motorola Edge 50'
    ]
  },
  {
    brand: 'Evertek',
    models: [
      'Evertek M20', 'Evertek M20 Nano', 'Evertek M30', 'Evertek M30 Lite',
      'Evertek P10', 'Evertek P11', 'Evertek S10', 'Evertek V5', 'Evertek V6',
      'Evertek EverMellow', 'Evertek EverFancy', 'Evertek EverMiracle', 'Evertek EverSlim'
    ]
  },
  {
    brand: 'Condor',
    models: [
      'Condor Plume P6 Pro', 'Condor Plume P8 Lite', 'Condor Plume L1', 'Condor Plume L2', 'Condor Plume L3',
      'Condor Plume L4', 'Condor Plume L5', 'Condor Plume L6', 'Condor Allure A8', 'Condor Allure M3',
      'Condor Griffe T5', 'Condor Griffe T6', 'Condor Griffe T7', 'Condor Griffe T8', 'Condor Griffe T9',
      'Condor Griffe G2', 'Condor Griffe G4', 'Condor Griffe G5'
    ]
  },
  {
    brand: 'Wiko',
    models: [
      'Wiko Y50', 'Wiko Y51', 'Wiko Y52', 'Wiko Y60', 'Wiko Y61', 'Wiko Y62', 'Wiko Y80', 'Wiko Y81', 'Wiko Y82',
      'Wiko Sunny 3', 'Wiko Sunny 4', 'Wiko Sunny 5',
      'Wiko Power U10', 'Wiko Power U20', 'Wiko Power U30',
      'Wiko T3', 'Wiko T10', 'Wiko T50', 'Wiko View 3', 'Wiko View 4', 'Wiko View 5'
    ]
  },
  {
    brand: 'Alcatel',
    models: [
      'Alcatel 1', 'Alcatel 1B', 'Alcatel 1C', 'Alcatel 1S', 'Alcatel 1SE', 'Alcatel 1V',
      'Alcatel 3', 'Alcatel 3L', 'Alcatel 3X', 'Alcatel 3V', 'Alcatel 5'
    ]
  },
  {
    brand: 'TCL',
    models: [
      'TCL 20E', 'TCL 20SE', 'TCL 20B', 'TCL 30E', 'TCL 30SE',
      'TCL 403', 'TCL 405', 'TCL 406', 'TCL 408', 'TCL 40SE',
      'TCL 501', 'TCL 505', 'TCL 50SE', 'TCL 50 5G'
    ]
  },
  {
    brand: 'Blackview',
    models: [
      'Blackview A50', 'Blackview A52', 'Blackview A53', 'Blackview A55', 'Blackview A60', 'Blackview A70',
      'Blackview A80', 'Blackview A80 Plus', 'Blackview A85', 'Blackview A90', 'Blackview A95', 'Blackview A96', 'Blackview A100',
      'Blackview BV4900', 'Blackview BV5200', 'Blackview BV5300', 'Blackview BV6200',
      'Oscal C20', 'Oscal C30', 'Oscal C60', 'Oscal C70', 'Oscal C80', 'Oscal Tiger 10', 'Oscal Tiger 12'
    ]
  },
  {
    brand: 'Doogee',
    models: [
      'Doogee X95', 'Doogee X96', 'Doogee X97', 'Doogee N20', 'Doogee N30', 'Doogee N40 Pro', 'Doogee N50',
      'Doogee S40', 'Doogee S58 Pro', 'Doogee S88 Pro'
    ]
  },
  {
    brand: 'Oukitel',
    models: [
      'Oukitel C17', 'Oukitel C19', 'Oukitel C21', 'Oukitel C22', 'Oukitel C25',
      'Oukitel C31', 'Oukitel C32', 'Oukitel C33', 'Oukitel C35', 'Oukitel C36',
      'Oukitel WP5', 'Oukitel WP12', 'Oukitel WP18', 'Oukitel WP23'
    ]
  },
  {
    brand: 'Umidigi',
    models: [
      'Umidigi A5 Pro', 'Umidigi A7 Pro', 'Umidigi A9', 'Umidigi A11', 'Umidigi A13', 'Umidigi A15',
      'Umidigi Bison', 'Umidigi G1', 'Umidigi G2', 'Umidigi G3', 'Umidigi G5', 'Umidigi G7', 'Umidigi G9'
    ]
  },
  {
    brand: 'Other',
    models: [
      'OnePlus Nord N10', 'OnePlus Nord N20', 'OnePlus Nord N30', 'OnePlus Nord CE 2', 'OnePlus Nord CE 3', 'OnePlus Nord CE 4',
      'OnePlus 8', 'OnePlus 9', 'OnePlus 10', 'OnePlus 11', 'OnePlus 12',
      'Google Pixel 5', 'Google Pixel 6', 'Google Pixel 6a', 'Google Pixel 7', 'Google Pixel 7a', 'Google Pixel 8', 'Google Pixel 8a', 'Google Pixel 9',
      'Lenovo A6 Note', 'Lenovo K10', 'Lenovo K12', 'Lenovo K13', 'Lenovo K14',
      'LG K22', 'LG K41S', 'LG K42', 'LG K51S', 'LG K52', 'LG K61',
      'Sony Xperia 10', 'Sony Xperia 5', 'Sony Xperia 1',
      'Cubot Note 20', 'Cubot Note 21', 'Cubot Note 40', 'Cubot P80',
      'Hotwav Note 12', 'Hotwav Note 13', 'Hotwav Cyber 7',
      'Meizu Mblu 21', 'Meizu Note 21'
    ]
  }
];

// Hardware model codes printed on back covers, Download Mode, Fastboot, or Recovery
const MODEL_CODES: Record<string, readonly string[]> = {
  // Samsung Galaxy A
  'Samsung A01': ['SM-A015'],
  'Samsung A01 Core': ['SM-A013'],
  'Samsung A02': ['SM-A022'],
  'Samsung A02s': ['SM-A025'],
  'Samsung A03': ['SM-A035'],
  'Samsung A03s': ['SM-A037'],
  'Samsung A03 Core': ['SM-A032'],
  'Samsung A04': ['SM-A045'],
  'Samsung A04e': ['SM-A042'],
  'Samsung A04s': ['SM-A047'],
  'Samsung A05': ['SM-A055'],
  'Samsung A05s': ['SM-A057'],
  'Samsung A06': ['SM-A065'],
  'Samsung A06 5G': ['SM-A066'],
  'Samsung A10': ['SM-A105'],
  'Samsung A10e': ['SM-A102'],
  'Samsung A10s': ['SM-A107'],
  'Samsung A11': ['SM-A115'],
  'Samsung A12': ['SM-A125'],
  'Samsung A12 Nacho': ['SM-A127'],
  'Samsung A13': ['SM-A135'],
  'Samsung A13 5G': ['SM-A136'],
  'Samsung A14': ['SM-A145'],
  'Samsung A14 5G': ['SM-A146'],
  'Samsung A15': ['SM-A155'],
  'Samsung A15 5G': ['SM-A156'],
  'Samsung A16': ['SM-A165'],
  'Samsung A16 5G': ['SM-A166'],
  'Samsung A2 Core': ['SM-A260'],
  'Samsung A20': ['SM-A205'],
  'Samsung A20e': ['SM-A202'],
  'Samsung A20s': ['SM-A207'],
  'Samsung A21': ['SM-A215'],
  'Samsung A21s': ['SM-A217'],
  'Samsung A22': ['SM-A225'],
  'Samsung A22 5G': ['SM-A226'],
  'Samsung A23': ['SM-A235'],
  'Samsung A23 5G': ['SM-A236'],
  'Samsung A24': ['SM-A245'],
  'Samsung A25': ['SM-A256'],
  'Samsung A25 5G': ['SM-A256'],
  'Samsung A26': ['SM-A266'],
  'Samsung A3 2015': ['SM-A300'],
  'Samsung A3 2016': ['SM-A310'],
  'Samsung A3 2017': ['SM-A320'],
  'Samsung A30': ['SM-A305'],
  'Samsung A30s': ['SM-A307'],
  'Samsung A31': ['SM-A315'],
  'Samsung A32': ['SM-A325'],
  'Samsung A32 5G': ['SM-A326'],
  'Samsung A33': ['SM-A336'],
  'Samsung A34': ['SM-A346'],
  'Samsung A35': ['SM-A356'],
  'Samsung A36': ['SM-A366'],
  'Samsung A40': ['SM-A405'],
  'Samsung A41': ['SM-A415'],
  'Samsung A42': ['SM-A426'],
  'Samsung A5 2015': ['SM-A500'],
  'Samsung A5 2016': ['SM-A510'],
  'Samsung A5 2017': ['SM-A520'],
  'Samsung A50': ['SM-A505'],
  'Samsung A50s': ['SM-A507'],
  'Samsung A51': ['SM-A515'],
  'Samsung A51 5G': ['SM-A516'],
  'Samsung A52': ['SM-A525'],
  'Samsung A52 5G': ['SM-A526'],
  'Samsung A52s': ['SM-A528'],
  'Samsung A53': ['SM-A536'],
  'Samsung A54': ['SM-A546'],
  'Samsung A55': ['SM-A556'],
  'Samsung A56': ['SM-A566'],
  'Samsung A6': ['SM-A600'],
  'Samsung A6+': ['SM-A605'],
  'Samsung A7 2015': ['SM-A700'],
  'Samsung A7 2016': ['SM-A710'],
  'Samsung A7 2017': ['SM-A720'],
  'Samsung A7 2018': ['SM-A750'],
  'Samsung A70': ['SM-A705'],
  'Samsung A70s': ['SM-A707'],
  'Samsung A71': ['SM-A715'],
  'Samsung A72': ['SM-A725'],
  'Samsung A73': ['SM-A736'],
  'Samsung A8 2018': ['SM-A530'],
  'Samsung A8+ 2018': ['SM-A730'],
  'Samsung A80': ['SM-A805'],
  'Samsung A9 2018': ['SM-A920'],
  // Samsung Galaxy J, Grand, Core & Classic
  'Samsung J1': ['SM-J100'],
  'Samsung J1 2016': ['SM-J120'],
  'Samsung J1 Ace': ['SM-J110', 'SM-J111'],
  'Samsung J1 Mini': ['SM-J105'],
  'Samsung J1 Mini Prime': ['SM-J106'],
  'Samsung J2': ['SM-J200'],
  'Samsung J2 Core': ['SM-J260'],
  'Samsung J2 Prime': ['SM-G532'],
  'Samsung J2 Pro 2018': ['SM-J250'],
  'Samsung J3 2016': ['SM-J320'],
  'Samsung J3 2017': ['SM-J330'],
  'Samsung J4': ['SM-J400'],
  'Samsung J4+': ['SM-J415'],
  'Samsung J4 Core': ['SM-J410'],
  'Samsung J5 2015': ['SM-J500'],
  'Samsung J5 2016': ['SM-J510'],
  'Samsung J5 2017': ['SM-J530'],
  'Samsung J5 Prime': ['SM-G570'],
  'Samsung J6': ['SM-J600'],
  'Samsung J6+': ['SM-J610'],
  'Samsung J7 2015': ['SM-J700'],
  'Samsung J7 2016': ['SM-J710'],
  'Samsung J7 2017': ['SM-J730'],
  'Samsung J7 Core': ['SM-J701'],
  'Samsung J7 Prime': ['SM-G610'],
  'Samsung J7 Prime 2': ['SM-G611'],
  'Samsung J7 Pro': ['SM-J730'],
  'Samsung J8': ['SM-J810'],
  'Samsung Grand Prime': ['SM-G530'],
  'Samsung Grand Prime VE': ['SM-G531'],
  'Samsung Grand Prime+': ['SM-G532'],
  'Samsung Grand Neo': ['GT-I9060'],
  'Samsung Grand Neo Plus': ['GT-I9060I'],
  'Samsung Grand 2': ['SM-G710'],
  'Samsung Core 2': ['SM-G355'],
  'Samsung Core Prime': ['SM-G360', 'SM-G361'],
  'Samsung S3': ['GT-I9300'],
  'Samsung S4': ['GT-I9500', 'GT-I9505'],
  'Samsung S5': ['SM-G900'],
  'Samsung S6': ['SM-G920'],
  'Samsung S6 Edge': ['SM-G925'],
  'Samsung S7': ['SM-G930'],
  'Samsung S7 Edge': ['SM-G935'],
  'Samsung S8': ['SM-G950'],
  'Samsung S8+': ['SM-G955'],
  'Samsung S9': ['SM-G960'],
  'Samsung S9+': ['SM-G965'],
  'Samsung S10e': ['SM-G970'],
  'Samsung S10': ['SM-G973'],
  'Samsung S10+': ['SM-G975'],
  'Samsung S10 Lite': ['SM-G770'],
  'Samsung S20': ['SM-G980', 'SM-G981'],
  'Samsung S20+': ['SM-G985', 'SM-G986'],
  'Samsung S20 Ultra': ['SM-G988'],
  'Samsung S20 FE': ['SM-G780', 'SM-G781'],
  'Samsung S21': ['SM-G991'],
  'Samsung S21+': ['SM-G996'],
  'Samsung S21 Ultra': ['SM-G998'],
  'Samsung S21 FE': ['SM-G990'],
  'Samsung S22': ['SM-S901'],
  'Samsung S22+': ['SM-S906'],
  'Samsung S22 Ultra': ['SM-S908'],
  'Samsung S23': ['SM-S911'],
  'Samsung S23+': ['SM-S916'],
  'Samsung S23 Ultra': ['SM-S918'],
  'Samsung S23 FE': ['SM-S711'],
  'Samsung S24': ['SM-S921'],
  'Samsung S24+': ['SM-S926'],
  'Samsung S24 Ultra': ['SM-S928'],
  'Samsung S24 FE': ['SM-S721'],
  'Samsung S25': ['SM-S931'],
  'Samsung S25+': ['SM-S936'],
  'Samsung S25 Ultra': ['SM-S938'],
  'Samsung Note 8': ['SM-N950'],
  'Samsung Note 9': ['SM-N960'],
  'Samsung Note 10': ['SM-N970', 'SM-N971'],
  'Samsung Note 10+': ['SM-N975', 'SM-N976'],
  'Samsung Note 10 Lite': ['SM-N770'],
  'Samsung Note 20': ['SM-N980', 'SM-N981'],
  'Samsung Note 20 Ultra': ['SM-N985', 'SM-N986'],
  // Samsung Galaxy M & F
  'Samsung M01': ['SM-M015'],
  'Samsung M01 Core': ['SM-M013'],
  'Samsung M02': ['SM-M022'],
  'Samsung M02s': ['SM-M025'],
  'Samsung M10': ['SM-M105'],
  'Samsung M11': ['SM-M115'],
  'Samsung M12': ['SM-M127'],
  'Samsung M13': ['SM-M135'],
  'Samsung M14 5G': ['SM-M146'],
  'Samsung M15': ['SM-M156'],
  'Samsung M20': ['SM-M205'],
  'Samsung M21': ['SM-M215'],
  'Samsung M22': ['SM-M225'],
  'Samsung M30': ['SM-M305'],
  'Samsung M30s': ['SM-M307'],
  'Samsung M31': ['SM-M315'],
  'Samsung M32': ['SM-M325'],
  'Samsung M33': ['SM-M336'],
  'Samsung M34': ['SM-M346'],
  'Samsung M51': ['SM-M515'],
  'Samsung M52': ['SM-M526'],
  'Samsung M53': ['SM-M536'],
  'Samsung M54': ['SM-M546'],
  'Samsung Tab A7': ['SM-T500', 'SM-T505'],
  'Samsung Tab A7 Lite': ['SM-T220', 'SM-T225'],
  'Samsung Tab A8': ['SM-X200', 'SM-X205'],
  'Samsung Tab A9': ['SM-X110', 'SM-X115'],
  'Samsung Tab A9+': ['SM-X210', 'SM-X216'],
  // Infinix X-series hardware codes
  'Infinix Smart 2': ['X5515'],
  'Infinix Smart 3': ['X5516'],
  'Infinix Smart 3 Plus': ['X626'],
  'Infinix Smart 4': ['X653'],
  'Infinix Smart 4c': ['X653C'],
  'Infinix Smart 5': ['X657'],
  'Infinix Smart 6': ['X6511'],
  'Infinix Smart 6 HD': ['X6512'],
  'Infinix Smart 7': ['X6515'],
  'Infinix Smart 7 HD': ['X6516'],
  'Infinix Smart 8': ['X6525'],
  'Infinix Smart 8 Pro': ['X6525B'],
  'Infinix Smart 9': ['X6532'],
  'Infinix Hot 6': ['X606'],
  'Infinix Hot 6X': ['X623'],
  'Infinix Hot 7': ['X624'],
  'Infinix Hot 8': ['X650', 'X650B', 'X650C', 'X650D'],
  'Infinix Hot 9': ['X655'],
  'Infinix Hot 9 Play': ['X680'],
  'Infinix Hot 10': ['X682'],
  'Infinix Hot 10 Lite': ['X657C'],
  'Infinix Hot 10 Play': ['X688'],
  'Infinix Hot 10S': ['X682B', 'X682C'],
  'Infinix Hot 10i': ['X658'],
  'Infinix Hot 11': ['X662'],
  'Infinix Hot 11 Play': ['X688B'],
  'Infinix Hot 11S': ['X6812'],
  'Infinix Hot 11 2022': ['X675'],
  'Infinix Hot 12': ['X6817'],
  'Infinix Hot 12 Play': ['X6816'],
  'Infinix Hot 12i': ['X665'],
  'Infinix Hot 12 Pro': ['X668'],
  'Infinix Hot 20': ['X6826'],
  'Infinix Hot 20 Play': ['X6825'],
  'Infinix Hot 20i': ['X665C', 'X665E'],
  'Infinix Hot 20S': ['X6827'],
  'Infinix Hot 30': ['X6831'],
  'Infinix Hot 30 Play': ['X6835'],
  'Infinix Hot 30i': ['X669'],
  'Infinix Hot 40': ['X6836'],
  'Infinix Hot 40i': ['X6528'],
  'Infinix Hot 40 Pro': ['X6837'],
  'Infinix Hot 50': ['X6882'],
  'Infinix Hot 50i': ['X6531'],
  'Infinix Hot 50 Pro': ['X6881'],
  'Infinix Hot 50 Pro+': ['X6880'],
  'Infinix Note 7': ['X690'],
  'Infinix Note 8': ['X692'],
  'Infinix Note 8i': ['X683'],
  'Infinix Note 10': ['X693'],
  'Infinix Note 10 Pro': ['X695'],
  'Infinix Note 11': ['X663'],
  'Infinix Note 11 Pro': ['X698'],
  'Infinix Note 12 G96': ['X670'],
  'Infinix Note 12i': ['X666'],
  'Infinix Note 12 Pro': ['X671'],
  'Infinix Note 30': ['X6833'],
  'Infinix Note 30i': ['X6716'],
  'Infinix Note 30 Pro': ['X678'],
  'Infinix Note 40': ['X6853'],
  'Infinix Note 40 Pro': ['X6850'],
  'Infinix Zero 30': ['X6731'],
  // Redmi / Xiaomi model codes
  'Redmi A1': ['220733S'],
  'Redmi A2': ['23028R'],
  'Redmi A3': ['23129RN51'],
  'Redmi 9': ['M2004J19'],
  'Redmi 9A': ['M2006C3LG', 'M2006C3'],
  'Redmi 9C': ['M2006C3MG'],
  'Redmi 9T': ['M2010J19'],
  'Redmi 10': ['21061119'],
  'Redmi 10A': ['220233L2'],
  'Redmi 10C': ['220333Q'],
  'Redmi 12': ['23053RN02'],
  'Redmi 12C': ['22120RN86'],
  'Redmi 13C': ['23100RN82'],
  'Redmi 14C': ['2409BRN2'],
  'Redmi Note 7': ['M1901F7'],
  'Redmi Note 8': ['M1908C3'],
  'Redmi Note 8 Pro': ['M1906G7'],
  'Redmi Note 9': ['M2003J15'],
  'Redmi Note 9S': ['M2003J6A1'],
  'Redmi Note 9 Pro': ['M2003J6B2'],
  'Redmi Note 10': ['M2101K7'],
  'Redmi Note 10 Pro': ['M2101K6'],
  'Redmi Note 11': ['2201117'],
  'Redmi Note 11 Pro': ['2201116'],
  'Redmi Note 12': ['23021RAA'],
  'Redmi Note 13': ['23129RAA'],
  'Redmi Note 14': ['24117RN76'],
  // Tecno model codes
  'Tecno Pop 4': ['BC2', 'BC3'],
  'Tecno Pop 5': ['BD2'],
  'Tecno Pop 6': ['BE6'],
  'Tecno Pop 7': ['BF6'],
  'Tecno Pop 7 Pro': ['BF7'],
  'Tecno Pop 8': ['BG6'],
  'Tecno Spark 6 Go': ['KE5'],
  'Tecno Spark 7': ['KF6'],
  'Tecno Spark 8': ['KG6'],
  'Tecno Spark 8C': ['KG5'],
  'Tecno Spark 9': ['KH6', 'KH7'],
  'Tecno Spark 10C': ['KI5'],
  'Tecno Spark 10 Pro': ['KI7'],
  'Tecno Spark 20': ['KJ5'],
  'Tecno Spark Go 2024': ['BG7'],
  'Tecno Spark Go 1': ['KL4'],
  'Tecno Spark 30C': ['KL5'],
  'Tecno Spark 30': ['KL6'],
  'Tecno Pouvoir 4': ['LC7'],
  'Tecno Pova': ['LD7'],
  'Tecno Pova 2': ['LE6'],
  'Tecno Pova 3': ['LF7'],
  'Tecno Pova 4': ['LG7'],
  'Tecno Pova 5': ['LH7'],
  'Tecno Pova 6': ['LI7'],
  'Tecno Camon 19': ['CI6', 'CI7'],
  'Tecno Camon 20': ['CK6', 'CK7'],
  'Tecno Camon 30': ['CL6', 'CL7'],
  // Itel model codes
  'Itel A25': ['A551L'],
  'Itel A33 Plus': ['W6004'],
  'Itel A35': ['W6004P'],
  'Itel A36': ['A509W'],
  'Itel A58': ['A661L'],
  'Itel A60': ['A662L'],
  'Itel A70': ['A665L'],
  'Itel A80': ['A667L'],
  'Itel P36': ['P651W'],
  'Itel P36 Pro': ['P661W'],
  'Itel P37': ['P661N'],
  'Itel P40': ['P662L'],
  'Itel P55': ['A666L'],
  'Itel S16': ['S661L'],
  'Itel S23': ['S665L'],
  'Itel S24': ['S666L'],
  'Itel Vision 1': ['L6005'],
  'Itel Vision 1 Plus': ['L6501'],
  'Itel Vision 2': ['L6006'],
  'Itel Vision 3': ['S661LP'],
  'Itel Vision 3 Plus': ['P682LP'],
  // Realme & Oppo model codes
  'Realme C2': ['RMX1941'],
  'Realme C3': ['RMX2020'],
  'Realme C11': ['RMX2185'],
  'Realme C11 2021': ['RMX3231'],
  'Realme C21Y': ['RMX3261'],
  'Realme C25Y': ['RMX3265'],
  'Realme C31': ['RMX3501'],
  'Realme C33': ['RMX3624'],
  'Realme C53': ['RMX3760'],
  'Realme C55': ['RMX3710'],
  'Realme C67': ['RMX3890'],
  'Oppo A5s': ['CPH1909'],
  'Oppo A5 2020': ['CPH1931'],
  'Oppo A12': ['CPH2083'],
  'Oppo A15': ['CPH2185'],
  'Oppo A16': ['CPH2269'],
  'Oppo A17': ['CPH2387'],
  'Oppo A17k': ['CPH2477'],
  'Oppo A18': ['CPH2591'],
  'Oppo A38': ['CPH2471'],
  'Oppo A54': ['CPH2239'],
  'Oppo A57': ['CPH2385'],
  'Oppo A58': ['CPH2577'],
  'Oppo A60': ['CPH2631']
};

function compactKey(str: string): string {
  return str.toLowerCase().replace(/[^a-z0-9]/g, '');
}

// Pre-build flat, deduplicated index once at module load for sub-millisecond search
const PHONE_MODELS_INDEX: readonly PhoneModelEntry[] = (() => {
  const seen = new Set<string>();
  const out: PhoneModelEntry[] = [];
  for (const group of RAW_CATALOG) {
    for (const label of group.models) {
      const lower = label.toLowerCase();
      if (seen.has(lower)) continue;
      seen.add(lower);
      const codes = MODEL_CODES[label];
      out.push({
        label,
        brand: group.brand,
        searchText: lower,
        compact: compactKey(label),
        codes,
        codesCompact: codes ? codes.map(compactKey) : undefined
      });
    }
  }
  return out;
})();

const POPULAR_DEFAULTS: readonly string[] = [
  'Samsung A02',
  'Samsung A12',
  'Samsung A15',
  'Redmi A2',
  'Redmi 13C',
  'Redmi Note 12',
  'Infinix Hot 8',
  'Infinix Smart 8',
  'Tecno Spark 10',
  'Oppo A18',
  'Itel A70',
  'iPhone 11'
];

const DEFAULT_ENTRIES: readonly PhoneModelEntry[] = POPULAR_DEFAULTS
  .map(name => PHONE_MODELS_INDEX.find(e => e.label === name))
  .filter((e): e is PhoneModelEntry => Boolean(e));

// Common short aliases typed fast in repair shops
const BRAND_ALIASES: Record<string, string> = {
  sam: 'samsung',
  sams: 'samsung',
  sm: 'samsung',
  galaxy: 'samsung',
  gal: 'samsung',
  inf: 'infinix',
  infi: 'infinix',
  infinx: 'infinix',
  red: 'redmi',
  rdm: 'redmi',
  rd: 'redmi',
  mi: 'xiaomi',
  xio: 'xiaomi',
  xi: 'xiaomi',
  iph: 'iphone',
  ip: 'iphone',
  apple: 'iphone',
  tec: 'tecno',
  tcn: 'tecno',
  tekno: 'tecno',
  itl: 'itel',
  opp: 'oppo',
  rlm: 'realme',
  real: 'realme',
  huw: 'huawei',
  hw: 'huawei',
  hon: 'honor',
  viv: 'vivo',
  nok: 'nokia',
  mot: 'motorola',
  alc: 'alcatel',
  evt: 'evertek',
  ev: 'evertek',
  cnd: 'condor',
  bv: 'blackview',
  blk: 'blackview'
};

export const PHONE_MODELS_COUNT = PHONE_MODELS_INDEX.length;

const CUSTOM_MODELS_STORAGE_KEY = 'yosri_custom_phone_models_v1';
const MAX_CUSTOM_MODELS = 300;

interface StoredCustomModel {
  label: string;
  count: number;
  lastUsed: number;
}

interface CustomModelEntry extends PhoneModelEntry {
  count: number;
  lastUsed: number;
}

function inferBrand(label: string): string {
  const lower = label.toLowerCase();
  if (/^(samsung|sm[- ]|galaxy)/.test(lower)) return 'Samsung';
  if (lower.startsWith('redmi')) return 'Redmi';
  if (/^(xiaomi|mi\s)/.test(lower)) return 'Xiaomi';
  if (lower.startsWith('poco')) return 'Poco';
  if (lower.startsWith('infinix')) return 'Infinix';
  if (lower.startsWith('tecno')) return 'Tecno';
  if (lower.startsWith('itel')) return 'itel';
  if (lower.startsWith('realme')) return 'Realme';
  if (lower.startsWith('oppo')) return 'Oppo';
  if (lower.startsWith('huawei')) return 'Huawei';
  if (lower.startsWith('honor')) return 'Honor';
  if (lower.startsWith('vivo')) return 'Vivo';
  if (lower.startsWith('iphone')) return 'iPhone';
  if (lower.startsWith('nokia')) return 'Nokia';
  if (lower.startsWith('zte')) return 'ZTE';
  if (/^(moto|motorola)/.test(lower)) return 'Motorola';
  if (lower.startsWith('evertek')) return 'Evertek';
  if (lower.startsWith('condor')) return 'Condor';
  if (lower.startsWith('wiko')) return 'Wiko';
  if (lower.startsWith('alcatel')) return 'Alcatel';
  if (lower.startsWith('tcl')) return 'TCL';
  if (/^(blackview|oscal)/.test(lower)) return 'Blackview';
  return '';
}

const BUILTIN_COMPACT_SET: ReadonlySet<string> = new Set(
  PHONE_MODELS_INDEX.map(e => e.compact)
);

function buildCustomEntry(rec: StoredCustomModel): CustomModelEntry {
  return {
    label: rec.label,
    brand: inferBrand(rec.label),
    searchText: rec.label.toLowerCase(),
    compact: compactKey(rec.label),
    count: rec.count,
    lastUsed: rec.lastUsed
  };
}

let customEntries: CustomModelEntry[] = (() => {
  try {
    const raw = localStorage.getItem(CUSTOM_MODELS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: CustomModelEntry[] = [];
    const seen = new Set<string>();
    for (const item of parsed) {
      if (!item || typeof item.label !== 'string') continue;
      const clean = item.label.trim().replace(/\s+/g, ' ');
      const ck = compactKey(clean);
      if (clean.length < 3 || !ck || BUILTIN_COMPACT_SET.has(ck) || seen.has(ck)) continue;
      seen.add(ck);
      out.push(
        buildCustomEntry({
          label: clean,
          count: typeof item.count === 'number' && item.count > 0 ? item.count : 1,
          lastUsed: typeof item.lastUsed === 'number' && item.lastUsed > 0 ? item.lastUsed : Date.now()
        })
      );
    }
    return out.slice(0, MAX_CUSTOM_MODELS);
  } catch {
    return [];
  }
})();

function persistCustomEntries(): void {
  try {
    const payload: StoredCustomModel[] = customEntries.map(e => ({
      label: e.label,
      count: e.count,
      lastUsed: e.lastUsed
    }));
    localStorage.setItem(CUSTOM_MODELS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Silent: never disrupt the user if storage is full or unavailable
  }
}

/**
 * Silently remembers a phone model typed and saved on a repair ticket.
 * Skips models already in the built-in catalog and keeps storage bounded.
 */
export function rememberPhoneModel(rawLabel: string): void {
  const clean = rawLabel.trim().replace(/\s+/g, ' ');
  if (clean.length < 3 || /^\d+$/.test(clean)) return;

  const ck = compactKey(clean);
  if (!ck || BUILTIN_COMPACT_SET.has(ck)) return;

  const existing = customEntries.find(e => e.compact === ck);
  if (existing) {
    existing.count += 1;
    existing.lastUsed = Date.now();
  } else {
    customEntries.push(
      buildCustomEntry({
        label: clean,
        count: 1,
        lastUsed: Date.now()
      })
    );
    if (customEntries.length > MAX_CUSTOM_MODELS) {
      customEntries.sort((a, b) => b.count - a.count || b.lastUsed - a.lastUsed);
      customEntries = customEntries.slice(0, MAX_CUSTOM_MODELS);
    }
  }
  persistCustomEntries();
}

export function getPhoneModelsCount(): number {
  return PHONE_MODELS_INDEX.length + customEntries.length;
}

/**
 * Ultra-fast synchronous local search across built-in AND silently learned phone models,
 * including hardware model codes. Returns at most `limit` ranked results (zero DB/network overhead).
 */
export function searchPhoneModels(query: string, limit = 12): PhoneModelSearchResult[] {
  // Strip optional Samsung dual-sim suffix like "/DS" or "/DSN"
  const trimmed = query.trim().toLowerCase().replace(/\/(ds|dsn|ss|dsf)$/i, '');
  if (!trimmed) {
    const topCustom = customEntries.length > 0
      ? [...customEntries].sort((a, b) => b.count - a.count || b.lastUsed - a.lastUsed).slice(0, 3)
      : [];
    const combined: PhoneModelEntry[] = [...topCustom, ...DEFAULT_ENTRIES];
    return combined.slice(0, limit).map(entry => ({ entry }));
  }

  const rawTokens = trimmed.split(/[\s\-_]+/).filter(Boolean);
  const tokens = rawTokens.map(t => BRAND_ALIASES[t] ?? t);
  const queryCompact = compactKey(trimmed);

  // Allow shorthand like "sma04s" (no dash/space) to behave like "samsung a04s"
  const smStrippedCompact =
    /^sm[ajmfgns]\d/.test(queryCompact) ? `samsung${queryCompact.slice(2)}` : '';

  const scored: { entry: PhoneModelEntry; score: number; matchedCode?: string }[] = [];

  const evaluateEntry = (entry: PhoneModelEntry, customBonus = 0) => {
    // 1. Check hardware model codes (e.g. "SM-A047F", "X650B", "A665L", "RMX3231")
    let matchedCode: string | undefined;
    let codeScore = 0;
    if (entry.codes && entry.codesCompact && queryCompact.length >= 2) {
      for (let c = 0; c < entry.codesCompact.length; c++) {
        const cc = entry.codesCompact[c];
        if (queryCompact === cc) {
          matchedCode = entry.codes[c];
          codeScore = 1100;
          break;
        }
        // User typed regional suffix too, e.g. "sma047f" matches "sma047"
        if (queryCompact.startsWith(cc) && cc.length >= 5) {
          matchedCode = entry.codes[c];
          codeScore = Math.max(codeScore, 950);
          continue;
        }
        // User typed prefix of code, e.g. "sma047" or "a047" or "x650"
        if (cc.startsWith(queryCompact) || (queryCompact.length >= 3 && cc.includes(queryCompact))) {
          matchedCode = entry.codes[c];
          codeScore = Math.max(codeScore, cc.startsWith(queryCompact) ? 750 : 600);
        }
      }
    }

    // 2. Check normal name / alias tokens
    let allTokensMatch = true;
    for (let j = 0; j < tokens.length; j++) {
      const tok = tokens[j];
      const rawTok = rawTokens[j];
      if (!entry.searchText.includes(tok) && !entry.compact.includes(tok) && !entry.searchText.includes(rawTok)) {
        allTokensMatch = false;
        break;
      }
    }

    const compactMatches =
      queryCompact.length >= 2 &&
      (entry.compact.includes(queryCompact) ||
        (smStrippedCompact.length > 0 && entry.compact.includes(smStrippedCompact)));

    if (!matchedCode && !allTokensMatch && !compactMatches) return;

    let score = codeScore;
    if (entry.searchText === trimmed || entry.compact === queryCompact || entry.compact === smStrippedCompact) {
      score = Math.max(score, 1000);
    } else if (entry.searchText.startsWith(trimmed)) {
      score = Math.max(score, 500);
    } else if (
      compactMatches &&
      (entry.compact.startsWith(queryCompact) ||
        (smStrippedCompact.length > 0 && entry.compact.startsWith(smStrippedCompact)))
    ) {
      score = Math.max(score, 400);
    } else if (allTokensMatch) {
      const lastToken = rawTokens[rawTokens.length - 1];
      const parts = entry.searchText.split(' ');
      if (parts.some(p => p === lastToken)) {
        score = Math.max(score, 320);
      } else if (parts.some(p => p.startsWith(lastToken))) {
        score = Math.max(score, 220);
      } else {
        score = Math.max(score, 120);
      }
    }

    // Small frequency bonus for learned shop models + prefer shorter names on ties
    score += customBonus - entry.label.length * 0.5;

    scored.push({ entry, score, matchedCode });
  };

  for (let i = 0; i < customEntries.length; i++) {
    const e = customEntries[i];
    evaluateEntry(e, Math.min(e.count * 10, 60));
  }
  for (let i = 0; i < PHONE_MODELS_INDEX.length; i++) {
    evaluateEntry(PHONE_MODELS_INDEX[i]);
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map(({ entry, matchedCode }) => ({ entry, matchedCode }));
}
